import {
  detectImageMagicBytes,
  hashPassword,
  signOwnerJWT,
  simulatePasswordWork,
  verifyOwnerJWT,
  verifyPassword,
} from './crypto';

const SESSION_COOKIE_NAME = 'ontario_owner_session';
const OWNER_WHATSAPP_NUMBER = '4651151163';
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
const MAX_LOGIN_ATTEMPTS = 8;
const LOGIN_WINDOW_SECONDS = 15 * 60;

interface OwnerRow {
  id: number;
  email: string;
  name: string;
  role: 'owner';
  password_hash: string;
  created_at: string;
}

interface ProductRow {
  id: string;
  title: string;
  brand: string;
  subtitle: string;
  category: string;
  universe: 'floor' | 'vault';
  price: number;
  original_price: number | null;
  discount_percent: number | null;
  badge_text: string;
  is_popular?: number;
  quantity_promo?: string | null;
  stock_tag: string;
  sold_percent: number | null;
  shipping_tag: string;
  rating: number;
  review_count: number;
  image_url: string;
  image_key: string;
  image_alt: string;
  fallback_icon: string;
  description: string;
  variants: string;
  placement: string;
  passport: string | null;
  active: number;
  created_at: string;
  updated_at: string;
}

interface ProductInput {
  id?: string;
  title?: string;
  brand?: string;
  subtitle?: string;
  category?: string;
  universe?: string;
  price?: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  badgeText?: string;
  isPopular?: boolean;
  quantityPromo?: {
    mode?: 'none' | 'tiered' | 'gift';
    tiers?: { minQty: number; unitPrice: number }[];
    buyQty?: number;
    freeQty?: number;
  } | null;
  stockTag?: string;
  soldPercent?: number | null;
  shippingTag?: string;
  rating?: number;
  reviewCount?: number;
  image?: string;
  imageKey?: string;
  imageAlt?: string;
  fallbackIcon?: string;
  description?: string;
  variants?: string[];
  placement?: string[];
  passport?: Record<string, unknown> | null;
  active?: boolean;
}

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function jsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SECURITY_HEADERS,
      ...(extraHeaders ?? {}),
    },
  });
}

function errorResponse(status: number, message: string): Response {
  return jsonResponse({ error: message }, status);
}

function parseCookies(header: string | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    out[key] = decodeURIComponent(val);
  }
  return out;
}

function buildSessionCookie(
  value: string,
  maxAgeSeconds: number,
  isHttps: boolean
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

function getClientIP(request: Request): string {
  return (
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'local'
  );
}

function isValidOwnerWAParam(
  raw: string | null,
  expectedNumber: string = OWNER_WHATSAPP_NUMBER
): boolean {
  if (!raw) return false;
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('52')) {
    digits = digits.slice(2);
  } else if (digits.length === 13 && digits.startsWith('521')) {
    digits = digits.slice(3);
  }
  const cleanExpected = expectedNumber.replace(/\D/g, '').slice(-10);
  return digits.length === 10 && digits === cleanExpected;
}

function computeDiscountPercent(
  price: number,
  originalPrice: number | null
): number | null {
  if (originalPrice == null || originalPrice <= price || originalPrice <= 0) {
    return null;
  }
  const pct = Math.round(((originalPrice - price) / originalPrice) * 100);
  if (pct <= 0 || pct > 99) return null;
  return pct;
}

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildProductId(title: string): string {
  const base = sanitizeSlug(title).slice(0, 36).replace(/-+$/g, '');
  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 6);
  return base ? `${base}-${suffix}` : `ont-${suffix}`;
}

function sanitizeQuantityPromo(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    mode?: string;
    tiers?: unknown[];
    buyQty?: unknown;
    freeQty?: unknown;
  };
  if (obj.mode === 'tiered') {
    const tiers = Array.isArray(obj.tiers)
      ? obj.tiers
          .map((t) => {
            const item = t as { minQty?: unknown; unitPrice?: unknown };
            const minQty = Math.round(Number(item?.minQty));
            const unitPrice = Number(item?.unitPrice);
            if (
              !Number.isFinite(minQty) ||
              minQty < 2 ||
              !Number.isFinite(unitPrice) ||
              unitPrice <= 0
            ) {
              return null;
            }
            return { minQty, unitPrice: Math.round(unitPrice * 100) / 100 };
          })
          .filter((t): t is { minQty: number; unitPrice: number } => t !== null)
      : [];
    // Deduplicate by minQty keeping the last/lowest and sort ascending
    const map = new Map<number, number>();
    for (const t of tiers) map.set(t.minQty, t.unitPrice);
    const cleaned = Array.from(map.entries())
      .map(([minQty, unitPrice]) => ({ minQty, unitPrice }))
      .sort((a, b) => a.minQty - b.minQty);
    if (cleaned.length === 0) return null;
    return { mode: 'tiered' as const, tiers: cleaned };
  }
  if (obj.mode === 'gift') {
    const buyQty = Math.round(Number(obj.buyQty));
    const freeQty = Math.round(Number(obj.freeQty));
    if (
      !Number.isFinite(buyQty) ||
      buyQty < 1 ||
      !Number.isFinite(freeQty) ||
      freeQty < 1
    ) {
      return null;
    }
    return {
      mode: 'gift' as const,
      buyQty: Math.min(500, buyQty),
      freeQty: Math.min(100, freeQty),
    };
  }
  return null;
}

function sanitizeGlobalQuantityPromo(raw: unknown) {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as {
    enabled?: unknown;
    mode?: string;
    tiers?: unknown[];
    buyQty?: unknown;
    freeQty?: unknown;
  };
  const enabled = obj.enabled === true;
  const mode: 'tiered' | 'gift' = obj.mode === 'gift' ? 'gift' : 'tiered';

  const tiers = Array.isArray(obj.tiers)
    ? obj.tiers
        .map((t) => {
          const item = t as { minQty?: unknown; discountPercent?: unknown };
          const minQty = Math.round(Number(item?.minQty));
          const discountPercent = Number(item?.discountPercent);
          if (
            !Number.isFinite(minQty) ||
            minQty < 2 ||
            !Number.isFinite(discountPercent) ||
            discountPercent <= 0 ||
            discountPercent > 90
          ) {
            return null;
          }
          return {
            minQty,
            discountPercent: Math.round(discountPercent * 10) / 10,
          };
        })
        .filter(
          (t): t is { minQty: number; discountPercent: number } => t !== null
        )
    : [];
  const tierMap = new Map<number, number>();
  for (const t of tiers) tierMap.set(t.minQty, t.discountPercent);
  const cleanedTiers = Array.from(tierMap.entries())
    .map(([minQty, discountPercent]) => ({ minQty, discountPercent }))
    .sort((a, b) => a.minQty - b.minQty);

  const buyQtyRaw = Math.round(Number(obj.buyQty));
  const freeQtyRaw = Math.round(Number(obj.freeQty));
  const buyQty =
    Number.isFinite(buyQtyRaw) && buyQtyRaw >= 1
      ? Math.min(500, buyQtyRaw)
      : 6;
  const freeQty =
    Number.isFinite(freeQtyRaw) && freeQtyRaw >= 1
      ? Math.min(100, freeQtyRaw)
      : 1;

  return {
    enabled,
    mode,
    tiers:
      cleanedTiers.length > 0
        ? cleanedTiers
        : [
            { minQty: 6, discountPercent: 5 },
            { minQty: 12, discountPercent: 10 },
          ],
    buyQty,
    freeQty,
  };
}

function parseJsonSafe<T>(raw?: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function mapProductRow(row: ProductRow) {
  let variants: string[] = [];
  let placement: string[] = [];
  let passport: Record<string, unknown> | undefined;

  try {
    const parsed = JSON.parse(row.variants || '[]');
    if (Array.isArray(parsed)) variants = parsed;
  } catch {
    variants = [];
  }

  try {
    const parsed = JSON.parse(row.placement || '[]');
    if (Array.isArray(parsed)) placement = parsed;
  } catch {
    placement = [];
  }

  if (row.passport) {
    try {
      const parsed = JSON.parse(row.passport) as Record<string, unknown>;
      if (parsed && parsed.tokenId) passport = parsed;
    } catch {
      passport = undefined;
    }
  }

  const quantityPromo = sanitizeQuantityPromo(
    parseJsonSafe(row.quantity_promo)
  );

  return {
    id: row.id,
    title: row.title,
    brand: row.brand,
    ...(row.subtitle ? { subtitle: row.subtitle } : {}),
    category: row.category,
    universe: row.universe,
    price: Number(row.price),
    ...(row.original_price != null ? { originalPrice: Number(row.original_price) } : {}),
    ...(row.discount_percent != null ? { discountPercent: Number(row.discount_percent) } : {}),
    ...(row.badge_text ? { badgeText: row.badge_text } : {}),
    isPopular: row.is_popular === 1,
    ...(quantityPromo ? { quantityPromo } : {}),
    ...(row.stock_tag ? { stockTag: row.stock_tag } : {}),
    ...(row.sold_percent != null ? { soldPercent: Number(row.sold_percent) } : {}),
    ...(row.shipping_tag ? { shippingTag: row.shipping_tag } : {}),
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    image: row.image_url,
    ...(row.image_key ? { imageKey: row.image_key } : {}),
    imageAlt: row.image_alt,
    fallbackIcon: row.fallback_icon,
    description: row.description,
    variants,
    placement,
    ...(passport ? { passport } : {}),
    active: row.active === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureSchemaAndSingleOwner(env: Env): Promise<void> {
  // Ensures tables exist (safe idempotent bootstrap for local wrangler dev + fresh D1)
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS admin_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        singleton INTEGER NOT NULL DEFAULT 1 UNIQUE CHECK (singleton = 1),
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL DEFAULT 'Dueño Ontario',
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'owner' CHECK (role = 'owner'),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        brand TEXT NOT NULL DEFAULT 'Importaciones Ontario',
        subtitle TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL,
        universe TEXT NOT NULL DEFAULT 'floor' CHECK (universe IN ('floor', 'vault')),
        price REAL NOT NULL CHECK (price >= 0),
        original_price REAL CHECK (original_price IS NULL OR original_price >= 0),
        discount_percent INTEGER CHECK (discount_percent IS NULL OR (discount_percent >= 0 AND discount_percent <= 99)),
        badge_text TEXT NOT NULL DEFAULT '',
        is_popular INTEGER NOT NULL DEFAULT 0 CHECK (is_popular IN (0, 1)),
        quantity_promo TEXT,
        stock_tag TEXT NOT NULL DEFAULT '',
        sold_percent INTEGER CHECK (sold_percent IS NULL OR (sold_percent >= 0 AND sold_percent <= 100)),
        shipping_tag TEXT NOT NULL DEFAULT '',
        rating REAL NOT NULL DEFAULT 4.9,
        review_count INTEGER NOT NULL DEFAULT 12,
        image_url TEXT NOT NULL,
        image_key TEXT NOT NULL DEFAULT '',
        image_alt TEXT NOT NULL DEFAULT '',
        fallback_icon TEXT NOT NULL DEFAULT 'inventory_2',
        description TEXT NOT NULL DEFAULT '',
        variants TEXT NOT NULL DEFAULT '[]',
        placement TEXT NOT NULL DEFAULT '[]',
        passport TEXT,
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS login_attempts (
        ip TEXT NOT NULL,
        attempted_at INTEGER NOT NULL
      )`
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS store_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        whatsapp_number TEXT NOT NULL DEFAULT '4651151163',
        whatsapp_display TEXT NOT NULL DEFAULT '465 115 1163',
        whatsapp_e164 TEXT NOT NULL DEFAULT '524651151163',
        min_wholesale_pairs INTEGER NOT NULL DEFAULT 12 CHECK (min_wholesale_pairs >= 1),
        min_luxury_pieces INTEGER NOT NULL DEFAULT 2 CHECK (min_luxury_pieces >= 1),
        flash_sale_ends_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+12 hours')),
        global_quantity_promo TEXT,
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS coupons (
        code TEXT PRIMARY KEY,
        description TEXT NOT NULL,
        type TEXT NOT NULL CHECK (type IN ('percent-floor', 'percent-vault', 'free-shipping')),
        value REAL NOT NULL DEFAULT 0 CHECK (value >= 0 AND value <= 99),
        requires_vault INTEGER NOT NULL DEFAULT 0 CHECK (requires_vault IN (0, 1)),
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )`
    ),
    env.DB.prepare(`INSERT OR IGNORE INTO store_settings (id) VALUES (1)`),
    env.DB.prepare(
      `INSERT OR IGNORE INTO coupons (code, description, type, value, requires_vault, active) VALUES
        ('ONTARIO10', 'Descuento promocional en ropa y calzado de Ofertas', 'percent-floor', 10, 0, 1),
        ('ENVIOGRATIS', 'Envío estándar promocional a todo México', 'free-shipping', 0, 0, 1),
        ('LUJOVIP', 'Cortesía exclusiva en marcas de lujo de El Vault', 'percent-vault', 5, 1, 1)`
    ),
  ]);

  // Idempotently ensure newer columns exist on older D1 databases
  const [prodCols, settingsCols] = await Promise.all([
    env.DB.prepare(`PRAGMA table_info(products)`).all<{ name: string }>(),
    env.DB.prepare(`PRAGMA table_info(store_settings)`).all<{ name: string }>(),
  ]);
  const prodColNames = new Set((prodCols.results ?? []).map((c) => c.name));
  const settingsColNames = new Set((settingsCols.results ?? []).map((c) => c.name));

  if (!prodColNames.has('is_popular')) {
    await env.DB.prepare(
      `ALTER TABLE products ADD COLUMN is_popular INTEGER NOT NULL DEFAULT 0 CHECK (is_popular IN (0, 1))`
    ).run();
  }
  if (!prodColNames.has('quantity_promo')) {
    await env.DB.prepare(`ALTER TABLE products ADD COLUMN quantity_promo TEXT`).run();
  }
  if (!settingsColNames.has('global_quantity_promo')) {
    await env.DB.prepare(
      `ALTER TABLE store_settings ADD COLUMN global_quantity_promo TEXT`
    ).run();
  }

  const existing = await env.DB.prepare(
    `SELECT id FROM admin_users LIMIT 1`
  ).first<{ id: number }>();
  if (existing) return;

  const ownerEmail = (env.OWNER_EMAIL || '').trim().toLowerCase();
  const ownerName = (env.OWNER_NAME || 'Dueño Importaciones Ontario').trim();
  const precomputedHash = (env.OWNER_PASSWORD_HASH || '').trim();
  const plainPassword = env.OWNER_PASSWORD || '';

  if (!ownerEmail) {
    throw new Error('OWNER_EMAIL no configurada en Cloudflare Workers.');
  }

  let passwordHash = precomputedHash;
  if (!passwordHash) {
    if (plainPassword.length < 10) {
      throw new Error(
        'Configura OWNER_PASSWORD (mín. 10 caracteres) o OWNER_PASSWORD_HASH en secrets de Wrangler.'
      );
    }
    passwordHash = await hashPassword(plainPassword);
  }

  await env.DB.prepare(
    `INSERT OR IGNORE INTO admin_users (singleton, email, name, password_hash, role)
     VALUES (1, ?, ?, ?, 'owner')`
  )
    .bind(ownerEmail, ownerName, passwordHash)
    .run();
}

async function authenticateOwner(
  request: Request,
  env: Env
): Promise<OwnerRow | null> {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 24) {
    return null;
  }
  const cookies = parseCookies(request.headers.get('Cookie'));
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return null;

  const claims = await verifyOwnerJWT(token, env.JWT_SECRET);
  if (!claims) return null;

  const ownerId = Number(claims.sub);
  if (!Number.isInteger(ownerId) || ownerId <= 0) return null;

  const owner = await env.DB.prepare(
    `SELECT id, email, name, role, password_hash, created_at
     FROM admin_users
     WHERE id = ? AND role = 'owner'
     LIMIT 1`
  )
    .bind(ownerId)
    .first<OwnerRow>();

  return owner ?? null;
}

async function isRateLimited(env: Env, ip: string): Promise<boolean> {
  const cutoff = Math.floor(Date.now() / 1000) - LOGIN_WINDOW_SECONDS;
  await env.DB.prepare(`DELETE FROM login_attempts WHERE attempted_at < ?`)
    .bind(cutoff)
    .run();
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM login_attempts WHERE ip = ? AND attempted_at >= ?`
  )
    .bind(ip, cutoff)
    .first<{ cnt: number }>();
  return Number(row?.cnt ?? 0) >= MAX_LOGIN_ATTEMPTS;
}

async function recordLoginFailure(env: Env, ip: string): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare(
    `INSERT INTO login_attempts (ip, attempted_at) VALUES (?, ?)`
  )
    .bind(ip, now)
    .run();
}

async function resetLoginFailures(env: Env, ip: string): Promise<void> {
  await env.DB.prepare(`DELETE FROM login_attempts WHERE ip = ?`)
    .bind(ip)
    .run();
}

function normalizeProductInput(
  input: ProductInput,
  generateIdIfEmpty: boolean,
  allowEmptyImage = false
) {
  const title = (input.title ?? '').trim();
  const category = (input.category ?? '').trim();
  const price = Number(input.price);
  const image = (input.image ?? '').trim();

  if (!title) return { error: 'El título del artículo es obligatorio.' };
  if (!category) return { error: 'La categoría es obligatoria.' };
  if (!Number.isFinite(price) || price <= 0) {
    return { error: 'El precio debe ser mayor a $0 MXN.' };
  }
  if (!image && !allowEmptyImage) {
    return { error: 'Debes subir o indicar una imagen para el artículo.' };
  }

  const originalPrice =
    input.originalPrice != null &&
    Number.isFinite(Number(input.originalPrice)) &&
    Number(input.originalPrice) > 0
      ? Number(input.originalPrice)
      : null;

  const universe: 'floor' | 'vault' =
    input.universe === 'vault' ? 'vault' : 'floor';

  const id = input.id?.trim()
    ? sanitizeSlug(input.id)
    : generateIdIfEmpty
    ? buildProductId(title)
    : '';
  if (!id) return { error: 'ID de producto inválido.' };

  const variants = Array.isArray(input.variants)
    ? input.variants.map((v) => String(v).trim()).filter(Boolean)
    : [];
  const placement = Array.isArray(input.placement)
    ? input.placement.map((v) => String(v).trim()).filter(Boolean)
    : [];

  return {
    product: {
      id,
      title,
      brand: (input.brand ?? '').trim() || 'Importaciones Ontario',
      subtitle: (input.subtitle ?? '').trim(),
      category,
      universe,
      price,
      originalPrice,
      discountPercent: computeDiscountPercent(price, originalPrice),
      badgeText: (input.badgeText ?? '').trim(),
      isPopular: input.isPopular === true ? 1 : 0,
      quantityPromo: sanitizeQuantityPromo(input.quantityPromo),
      stockTag: (input.stockTag ?? '').trim(),
      soldPercent:
        input.soldPercent != null && Number.isFinite(Number(input.soldPercent))
          ? Number(input.soldPercent)
          : null,
      shippingTag: (input.shippingTag ?? '').trim(),
      rating:
        input.rating != null && Number(input.rating) > 0
          ? Number(input.rating)
          : 4.9,
      reviewCount:
        input.reviewCount != null && Number(input.reviewCount) > 0
          ? Number(input.reviewCount)
          : 12,
      image,
      imageKey: (input.imageKey ?? '').trim(),
      imageAlt: (input.imageAlt ?? '').trim() || title,
      fallbackIcon:
        (input.fallbackIcon ?? '').trim() ||
        (universe === 'vault' ? 'diamond' : 'steps'),
      description: (input.description ?? '').trim(),
      variants,
      placement,
      passport: input.passport ?? null,
      active: input.active === false ? 0 : 1,
    },
  };
}

function serializeForInlineScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

async function buildStorefrontPayload(
  request: Request,
  env: Env,
  waParam: string | null
) {
  const [owner, settingsRow] = await Promise.all([
    authenticateOwner(request, env),
    env.DB.prepare(
      `SELECT whatsapp_number, whatsapp_display, whatsapp_e164,
              min_wholesale_pairs, min_luxury_pieces, flash_sale_ends_at,
              global_quantity_promo
       FROM store_settings WHERE id = 1 LIMIT 1`
    ).first<{
      whatsapp_number: string;
      whatsapp_display: string;
      whatsapp_e164: string;
      min_wholesale_pairs: number;
      min_luxury_pieces: number;
      flash_sale_ends_at: string;
      global_quantity_promo?: string | null;
    }>(),
  ]);

  const activeWaNumber = settingsRow?.whatsapp_number ?? OWNER_WHATSAPP_NUMBER;
  const includeVault =
    Boolean(owner) || isValidOwnerWAParam(waParam, activeWaNumber);

  const [productsRes, couponsRes] = await Promise.all([
    env.DB.prepare(
      `SELECT * FROM products
       WHERE (? = 1 OR universe = 'floor') AND active = 1
       ORDER BY created_at DESC, id ASC`
    )
      .bind(includeVault ? 1 : 0)
      .all<ProductRow>(),
    env.DB.prepare(
      `SELECT code, description, type, value, requires_vault, active
       FROM coupons
       WHERE active = 1 AND (? = 1 OR requires_vault = 0)
       ORDER BY requires_vault ASC, code ASC`
    )
      .bind(includeVault ? 1 : 0)
      .all<{
        code: string;
        description: string;
        type: 'percent-floor' | 'percent-vault' | 'free-shipping';
        value: number;
        requires_vault: number;
        active: number;
      }>(),
  ]);

  const products = (productsRes.results ?? []).map(mapProductRow);
  const floorProducts = products.filter((p) => p.universe === 'floor');
  const footwearProducts = floorProducts.filter((p) =>
    p.category.toLowerCase().includes('calzado')
  );
  const apparelProducts = floorProducts.filter(
    (p) => !p.category.toLowerCase().includes('calzado')
  );
  const apparelCategory =
    apparelProducts.find((p) => p.category.toLowerCase() === 'ropa')
      ?.category ??
    apparelProducts[0]?.category ??
    'Ropa';

  const floorPrices = floorProducts.map((p) => p.price);
  const footwearPrices = footwearProducts.map((p) => p.price);
  const discounts = floorProducts
    .map((p) => p.discountPercent ?? 0)
    .filter((n) => n > 0);
  const soldValues = floorProducts
    .map((p) => p.soldPercent)
    .filter((n): n is number => typeof n === 'number' && n > 0);

  const stats: Record<string, unknown> = {
    totalFloorCount: floorProducts.length,
    footwearCategory: footwearProducts[0]?.category ?? 'Calzado',
    footwearCount: footwearProducts.length,
    footwearMinPrice:
      footwearPrices.length > 0 ? Math.min(...footwearPrices) : 0,
    apparelCategory,
    apparelCount: apparelProducts.length,
    minFloorPrice: floorPrices.length > 0 ? Math.min(...floorPrices) : 0,
    maxFloorPrice: floorPrices.length > 0 ? Math.max(...floorPrices) : 0,
    maxDiscountPercent: discounts.length > 0 ? Math.max(...discounts) : 0,
    avgSoldPercent:
      soldValues.length > 0
        ? Math.round(
            soldValues.reduce((sum, n) => sum + n, 0) / soldValues.length
          )
        : 0,
  };

  if (includeVault) {
    const vaultProducts = products.filter((p) => p.universe === 'vault');
    const vaultPrices = vaultProducts.map((p) => p.price);
    const brandMap = new Map<string, number>();
    for (const vp of vaultProducts) {
      brandMap.set(vp.brand, (brandMap.get(vp.brand) ?? 0) + 1);
    }
    stats.vaultCount = vaultProducts.length;
    stats.vaultMaxPrice =
      vaultPrices.length > 0 ? Math.max(...vaultPrices) : 0;
    stats.vaultBrandCounts = Array.from(brandMap.entries()).map(
      ([brand, count]) => ({ brand, count })
    );
  }

  const globalQuantityPromo = sanitizeGlobalQuantityPromo(
    parseJsonSafe(settingsRow?.global_quantity_promo)
  );

  const settings = {
    whatsappNumber: settingsRow?.whatsapp_number ?? OWNER_WHATSAPP_NUMBER,
    whatsappDisplay: settingsRow?.whatsapp_display ?? '465 115 1163',
    whatsappE164: settingsRow?.whatsapp_e164 ?? `52${OWNER_WHATSAPP_NUMBER}`,
    minWholesalePairs: Number(settingsRow?.min_wholesale_pairs ?? 12),
    minLuxuryPieces: Number(settingsRow?.min_luxury_pieces ?? 2),
    flashSaleEndsAt:
      settingsRow?.flash_sale_ends_at ??
      new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
    globalQuantityPromo,
  };

  const coupons = (couponsRes.results ?? []).map((c) => ({
    code: c.code,
    description: c.description,
    type: c.type,
    value: Number(c.value),
    requiresVault: c.requires_vault === 1,
    active: c.active === 1,
  }));

  return { products, settings, coupons, stats };
}

async function handleApiRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  const isHttps = url.protocol === 'https:';

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: SECURITY_HEADERS });
  }

  // Health check
  if (method === 'GET' && path === '/api/health') {
    return jsonResponse({
      status: 'ok',
      runtime: 'cloudflare-workers',
      dbDriver: 'cloudflare-d1',
      r2Enabled: Boolean(env.MEDIA_BUCKET),
      singleUser: true,
    });
  }

  // Ensure D1 tables & sole owner exist before handling DB routes
  await ensureSchemaAndSingleOwner(env);

  // =========================================================================
  // AUTHENTICATION (Single Owner Only)
  // =========================================================================
  if (method === 'POST' && path === '/api/auth/login') {
    if (!env.JWT_SECRET || env.JWT_SECRET.length < 24) {
      return errorResponse(500, 'JWT_SECRET no está configurado en Workers.');
    }

    const ip = getClientIP(request);
    if (await isRateLimited(env, ip)) {
      return errorResponse(
        429,
        'Demasiados intentos. Espera 15 minutos antes de volver a intentar.'
      );
    }

    let body: { email?: string; password?: string };
    try {
      body = (await request.json()) as { email?: string; password?: string };
    } catch {
      return errorResponse(400, 'Solicitud inválida.');
    }

    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';
    if (!email || !password) {
      return errorResponse(400, 'Ingresa correo y contraseña.');
    }

    const owner = await env.DB.prepare(
      `SELECT id, email, name, role, password_hash, created_at
       FROM admin_users
       WHERE LOWER(email) = LOWER(?) AND role = 'owner'
       LIMIT 1`
    )
      .bind(email)
      .first<OwnerRow>();

    if (!owner) {
      await simulatePasswordWork(password);
      await recordLoginFailure(env, ip);
      return errorResponse(401, 'Credenciales inválidas.');
    }

    const valid = await verifyPassword(password, owner.password_hash);
    if (!valid) {
      await recordLoginFailure(env, ip);
      return errorResponse(401, 'Credenciales inválidas.');
    }

    const ttlHours = Math.min(
      168,
      Math.max(1, Number(env.SESSION_TTL_HOURS || 24))
    );
    const ttlSeconds = ttlHours * 3600;
    const token = await signOwnerJWT(
      { id: owner.id, email: owner.email, name: owner.name },
      env.JWT_SECRET,
      ttlSeconds
    );

    await resetLoginFailures(env, ip);

    return jsonResponse(
      {
        user: {
          id: owner.id,
          email: owner.email,
          name: owner.name,
          role: owner.role,
        },
      },
      200,
      {
        'Set-Cookie': buildSessionCookie(token, ttlSeconds, isHttps),
      }
    );
  }

  if (method === 'POST' && path === '/api/auth/logout') {
    return jsonResponse({ ok: true }, 200, {
      'Set-Cookie': buildSessionCookie('', 0, isHttps),
    });
  }

  if (method === 'GET' && path === '/api/auth/me') {
    const owner = await authenticateOwner(request, env);
    if (!owner) {
      return errorResponse(401, 'Acceso restringido al dueño.');
    }
    return jsonResponse({
      user: {
        id: owner.id,
        email: owner.email,
        name: owner.name,
        role: owner.role,
      },
    });
  }

  // =========================================================================
  // PUBLIC STOREFRONT & CATALOG (100% from D1; Vault hidden unless authorized)
  // =========================================================================
  if (method === 'GET' && (path === '/api/storefront' || path === '/api/products')) {
    const payload = await buildStorefrontPayload(
      request,
      env,
      url.searchParams.get('wa')
    );
    return jsonResponse(payload);
  }

  // =========================================================================
  // ADMIN ROUTES (Strictly Owner-Only)
  // =========================================================================
  if (path.startsWith('/api/admin/')) {
    const owner = await authenticateOwner(request, env);
    if (!owner) {
      return errorResponse(401, 'Acceso restringido al dueño.');
    }

    // Get & update dynamic store settings and coupons in D1
    if (method === 'GET' && path === '/api/admin/settings') {
      const [settingsRow, couponsRes] = await Promise.all([
        env.DB.prepare(
          `SELECT whatsapp_number, whatsapp_display, whatsapp_e164,
                  min_wholesale_pairs, min_luxury_pieces, flash_sale_ends_at,
                  global_quantity_promo
           FROM store_settings WHERE id = 1 LIMIT 1`
        ).first<{
          whatsapp_number: string;
          whatsapp_display: string;
          whatsapp_e164: string;
          min_wholesale_pairs: number;
          min_luxury_pieces: number;
          flash_sale_ends_at: string;
          global_quantity_promo?: string | null;
        }>(),
        env.DB.prepare(
          `SELECT code, description, type, value, requires_vault, active
           FROM coupons ORDER BY requires_vault ASC, code ASC`
        ).all<{
          code: string;
          description: string;
          type: 'percent-floor' | 'percent-vault' | 'free-shipping';
          value: number;
          requires_vault: number;
          active: number;
        }>(),
      ]);

      return jsonResponse({
        settings: {
          whatsappNumber: settingsRow?.whatsapp_number ?? OWNER_WHATSAPP_NUMBER,
          whatsappDisplay: settingsRow?.whatsapp_display ?? '465 115 1163',
          whatsappE164:
            settingsRow?.whatsapp_e164 ?? `52${OWNER_WHATSAPP_NUMBER}`,
          minWholesalePairs: Number(settingsRow?.min_wholesale_pairs ?? 12),
          minLuxuryPieces: Number(settingsRow?.min_luxury_pieces ?? 2),
          flashSaleEndsAt:
            settingsRow?.flash_sale_ends_at ??
            new Date(Date.now() + 12 * 3600 * 1000).toISOString(),
          globalQuantityPromo: sanitizeGlobalQuantityPromo(
            parseJsonSafe(settingsRow?.global_quantity_promo)
          ),
        },
        coupons: (couponsRes.results ?? []).map((c) => ({
          code: c.code,
          description: c.description,
          type: c.type,
          value: Number(c.value),
          requiresVault: c.requires_vault === 1,
          active: c.active === 1,
        })),
      });
    }

    if (method === 'PUT' && path === '/api/admin/settings') {
      let body: {
        whatsappNumber?: string;
        whatsappDisplay?: string;
        whatsappE164?: string;
        minWholesalePairs?: number;
        minLuxuryPieces?: number;
        flashSaleEndsAt?: string;
        globalQuantityPromo?: unknown;
      };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return errorResponse(400, 'Configuración inválida.');
      }

      const rawDigits = (body.whatsappNumber ?? OWNER_WHATSAPP_NUMBER).replace(
        /\D/g,
        ''
      );
      if (rawDigits.length < 10) {
        return errorResponse(400, 'El número de WhatsApp debe tener 10 dígitos.');
      }
      const whatsappNumber = rawDigits.slice(-10);
      const whatsappDisplay =
        (body.whatsappDisplay ?? '').trim() ||
        `${whatsappNumber.slice(0, 3)} ${whatsappNumber.slice(3, 6)} ${whatsappNumber.slice(6)}`;
      const whatsappE164 =
        (body.whatsappE164 ?? '').replace(/\D/g, '') || `52${whatsappNumber}`;
      const minWholesalePairs = Math.max(
        1,
        Math.round(Number(body.minWholesalePairs ?? 12))
      );
      const minLuxuryPieces = Math.max(
        1,
        Math.round(Number(body.minLuxuryPieces ?? 2))
      );
      const parsedEnd = body.flashSaleEndsAt
        ? new Date(body.flashSaleEndsAt)
        : new Date(Date.now() + 12 * 3600 * 1000);
      const flashSaleEndsAt = Number.isNaN(parsedEnd.getTime())
        ? new Date(Date.now() + 12 * 3600 * 1000).toISOString()
        : parsedEnd.toISOString();
      const globalQuantityPromo = sanitizeGlobalQuantityPromo(
        body.globalQuantityPromo
      );

      await env.DB.prepare(
        `UPDATE store_settings SET
          whatsapp_number = ?,
          whatsapp_display = ?,
          whatsapp_e164 = ?,
          min_wholesale_pairs = ?,
          min_luxury_pieces = ?,
          flash_sale_ends_at = ?,
          global_quantity_promo = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = 1`
      )
        .bind(
          whatsappNumber,
          whatsappDisplay,
          whatsappE164,
          minWholesalePairs,
          minLuxuryPieces,
          flashSaleEndsAt,
          globalQuantityPromo ? JSON.stringify(globalQuantityPromo) : null
        )
        .run();

      return jsonResponse({
        settings: {
          whatsappNumber,
          whatsappDisplay,
          whatsappE164,
          minWholesalePairs,
          minLuxuryPieces,
          flashSaleEndsAt,
          globalQuantityPromo,
        },
      });
    }

    const couponMatch = path.match(/^\/api\/admin\/coupons\/([^/]+)$/);
    if (method === 'PUT' && couponMatch) {
      const code = decodeURIComponent(couponMatch[1]).trim().toUpperCase();
      let body: { description?: string; value?: number; active?: boolean };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return errorResponse(400, 'Datos de cupón inválidos.');
      }

      const existing = await env.DB.prepare(
        `SELECT code, description, type, value, requires_vault, active FROM coupons WHERE code = ? LIMIT 1`
      )
        .bind(code)
        .first<{
          code: string;
          description: string;
          type: 'percent-floor' | 'percent-vault' | 'free-shipping';
          value: number;
          requires_vault: number;
          active: number;
        }>();
      if (!existing) {
        return errorResponse(404, 'Cupón no encontrado.');
      }

      const nextDesc = (body.description ?? existing.description).trim();
      const nextVal =
        body.value != null && Number.isFinite(Number(body.value))
          ? Math.max(0, Math.min(99, Number(body.value)))
          : existing.value;
      const nextActive =
        typeof body.active === 'boolean'
          ? body.active
            ? 1
            : 0
          : existing.active;

      await env.DB.prepare(
        `UPDATE coupons SET
          description = ?,
          value = ?,
          active = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE code = ?`
      )
        .bind(nextDesc, nextVal, nextActive, code)
        .run();

      return jsonResponse({
        coupon: {
          code: existing.code,
          description: nextDesc,
          type: existing.type,
          value: nextVal,
          requiresVault: existing.requires_vault === 1,
          active: nextActive === 1,
        },
      });
    }

    // List all products (including Vault & inactive)
    if (method === 'GET' && path === '/api/admin/products') {
      const result = await env.DB.prepare(
        `SELECT * FROM products ORDER BY created_at DESC, id ASC`
      ).all<ProductRow>();
      return jsonResponse({
        products: (result.results ?? []).map(mapProductRow),
      });
    }

    // Create product
    if (method === 'POST' && path === '/api/admin/products') {
      let body: ProductInput;
      try {
        body = (await request.json()) as ProductInput;
      } catch {
        return errorResponse(400, 'Datos del producto inválidos.');
      }

      const normalized = normalizeProductInput(body, true);
      if ('error' in normalized) {
        return errorResponse(400, normalized.error ?? 'Datos inválidos.');
      }
      const p = normalized.product;

      try {
        await env.DB.prepare(
          `INSERT INTO products (
            id, title, brand, subtitle, category, universe,
            price, original_price, discount_percent,
            badge_text, is_popular, quantity_promo, stock_tag, sold_percent, shipping_tag,
            rating, review_count, image_url, image_key, image_alt,
            fallback_icon, description, variants, placement, passport, active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            p.id,
            p.title,
            p.brand,
            p.subtitle,
            p.category,
            p.universe,
            p.price,
            p.originalPrice,
            p.discountPercent,
            p.badgeText,
            p.isPopular,
            p.quantityPromo ? JSON.stringify(p.quantityPromo) : null,
            p.stockTag,
            p.soldPercent,
            p.shippingTag,
            p.rating,
            p.reviewCount,
            p.image,
            p.imageKey,
            p.imageAlt,
            p.fallbackIcon,
            p.description,
            JSON.stringify(p.variants),
            JSON.stringify(p.placement),
            p.passport ? JSON.stringify(p.passport) : null,
            p.active
          )
          .run();
      } catch {
        return errorResponse(
          409,
          'No se pudo guardar el producto (verifica que el ID/SKU no esté duplicado).'
        );
      }

      const created = await env.DB.prepare(
        `SELECT * FROM products WHERE id = ? LIMIT 1`
      )
        .bind(p.id)
        .first<ProductRow>();

      return jsonResponse(
        { product: created ? mapProductRow(created) : p },
        201
      );
    }

    // Quick price update: PATCH /api/admin/products/:id/price
    const priceMatch = path.match(/^\/api\/admin\/products\/([^/]+)\/price$/);
    if (method === 'PATCH' && priceMatch) {
      const id = decodeURIComponent(priceMatch[1]);
      let body: { price?: number; originalPrice?: number | null };
      try {
        body = (await request.json()) as {
          price?: number;
          originalPrice?: number | null;
        };
      } catch {
        return errorResponse(400, 'Formato de precio inválido.');
      }

      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return errorResponse(400, 'El precio debe ser mayor a $0 MXN.');
      }
      const originalPrice =
        body.originalPrice != null &&
        Number.isFinite(Number(body.originalPrice)) &&
        Number(body.originalPrice) > 0
          ? Number(body.originalPrice)
          : null;
      const discount = computeDiscountPercent(price, originalPrice);

      const res = await env.DB.prepare(
        `UPDATE products SET
          price = ?,
          original_price = ?,
          discount_percent = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      )
        .bind(price, originalPrice, discount, id)
        .run();

      if (!res.meta.changes) {
        return errorResponse(404, 'Producto no encontrado.');
      }

      const updated = await env.DB.prepare(
        `SELECT * FROM products WHERE id = ? LIMIT 1`
      )
        .bind(id)
        .first<ProductRow>();

      return jsonResponse({ product: updated ? mapProductRow(updated) : null });
    }

    // Quick popular badge toggle: PATCH /api/admin/products/:id/popular
    const popularMatch = path.match(/^\/api\/admin\/products\/([^/]+)\/popular$/);
    if (method === 'PATCH' && popularMatch) {
      const id = decodeURIComponent(popularMatch[1]);
      let body: { isPopular?: boolean };
      try {
        body = (await request.json()) as { isPopular?: boolean };
      } catch {
        return errorResponse(400, 'Datos inválidos.');
      }

      const nextPopular = body.isPopular === true ? 1 : 0;
      const res = await env.DB.prepare(
        `UPDATE products SET
          is_popular = ?,
          updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?`
      )
        .bind(nextPopular, id)
        .run();

      if (!res.meta.changes) {
        return errorResponse(404, 'Producto no encontrado.');
      }

      const updated = await env.DB.prepare(
        `SELECT * FROM products WHERE id = ? LIMIT 1`
      )
        .bind(id)
        .first<ProductRow>();

      return jsonResponse({ product: updated ? mapProductRow(updated) : null });
    }

    // Full update / Delete: /api/admin/products/:id
    const itemMatch = path.match(/^\/api\/admin\/products\/([^/]+)$/);
    if (itemMatch) {
      const id = decodeURIComponent(itemMatch[1]);

      if (method === 'PUT') {
        let body: ProductInput;
        try {
          body = (await request.json()) as ProductInput;
        } catch {
          return errorResponse(400, 'Datos del producto inválidos.');
        }

        const normalized = normalizeProductInput({ ...body, id }, false);
        if ('error' in normalized) {
          return errorResponse(400, normalized.error ?? 'Datos inválidos.');
        }
        const p = normalized.product;

        const res = await env.DB.prepare(
          `UPDATE products SET
            title = ?, brand = ?, subtitle = ?, category = ?, universe = ?,
            price = ?, original_price = ?, discount_percent = ?,
            badge_text = ?, is_popular = ?, quantity_promo = ?, stock_tag = ?, sold_percent = ?, shipping_tag = ?,
            image_url = ?, image_key = ?, image_alt = ?, fallback_icon = ?,
            description = ?, variants = ?, placement = ?, passport = ?, active = ?,
            updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = ?`
        )
          .bind(
            p.title,
            p.brand,
            p.subtitle,
            p.category,
            p.universe,
            p.price,
            p.originalPrice,
            p.discountPercent,
            p.badgeText,
            p.isPopular,
            p.quantityPromo ? JSON.stringify(p.quantityPromo) : null,
            p.stockTag,
            p.soldPercent,
            p.shippingTag,
            p.image,
            p.imageKey,
            p.imageAlt,
            p.fallbackIcon,
            p.description,
            JSON.stringify(p.variants),
            JSON.stringify(p.placement),
            p.passport ? JSON.stringify(p.passport) : null,
            p.active,
            id
          )
          .run();

        if (!res.meta.changes) {
          return errorResponse(404, 'Producto no encontrado.');
        }

        const updated = await env.DB.prepare(
          `SELECT * FROM products WHERE id = ? LIMIT 1`
        )
          .bind(id)
          .first<ProductRow>();

        return jsonResponse({
          product: updated ? mapProductRow(updated) : null,
        });
      }

      if (method === 'DELETE') {
        const existing = await env.DB.prepare(
          `SELECT image_key FROM products WHERE id = ? LIMIT 1`
        )
          .bind(id)
          .first<{ image_key: string }>();

        if (!existing) {
          return errorResponse(404, 'Producto no encontrado.');
        }

        await env.DB.prepare(`DELETE FROM products WHERE id = ?`).bind(id).run();

        // Clean up R2 object asynchronously without blocking response
        if (existing.image_key && env.MEDIA_BUCKET) {
          ctx.waitUntil(
            env.MEDIA_BUCKET.delete(existing.image_key).catch(() => {})
          );
        }

        return jsonResponse({ deleted: true });
      }
    }

    // Bulk import products from PDF / batch into Cloudflare D1 (skip or upsert duplicates)
    if (method === 'POST' && path === '/api/admin/products/bulk') {
      let body: { mode?: 'skip' | 'update'; products?: ProductInput[] };
      try {
        body = (await request.json()) as typeof body;
      } catch {
        return errorResponse(400, 'Carga masiva inválida.');
      }

      const mode: 'skip' | 'update' =
        body.mode === 'update' ? 'update' : 'skip';
      const list = Array.isArray(body.products) ? body.products : [];
      if (list.length === 0) {
        return errorResponse(400, 'Envía al menos un artículo para importar.');
      }
      if (list.length > 250) {
        return errorResponse(
          400,
          'El lote máximo por solicitud es de 250 artículos.'
        );
      }

      const validItems: {
        index: number;
        product: NonNullable<
          Exclude<ReturnType<typeof normalizeProductInput>, { error: string }>['product']
        >;
      }[] = [];
      const errors: { index: number; id?: string; error: string }[] = [];

      for (let i = 0; i < list.length; i++) {
        const raw = list[i];
        const normalized = normalizeProductInput(raw, true, true);
        if ('error' in normalized) {
          errors.push({
            index: i,
            id: raw?.id,
            error: normalized.error ?? 'Datos inválidos.',
          });
          continue;
        }
        validItems.push({ index: i, product: normalized.product });
      }

      if (validItems.length === 0) {
        return jsonResponse(
          {
            inserted: 0,
            updated: 0,
            skipped: 0,
            failed: errors.length,
            total: list.length,
            errors,
          },
          400
        );
      }

      // Fetch existing IDs in chunks to report exact inserted / updated / skipped counts
      const existingIds = new Set<string>();
      const allIds = Array.from(new Set(validItems.map((v) => v.product.id)));
      const idChunkSize = 50;
      for (let i = 0; i < allIds.length; i += idChunkSize) {
        const slice = allIds.slice(i, i + idChunkSize);
        const placeholders = slice.map(() => '?').join(', ');
        const rows = await env.DB.prepare(
          `SELECT id FROM products WHERE id IN (${placeholders})`
        )
          .bind(...slice)
          .all<{ id: string }>();
        for (const r of rows.results ?? []) {
          existingIds.add(r.id);
        }
      }

      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      const statements: D1PreparedStatement[] = [];
      const seenInBatch = new Set<string>();

      for (const { product: p } of validItems) {
        const existedInDb = existingIds.has(p.id);
        const duplicatedInBatch = seenInBatch.has(p.id);
        seenInBatch.add(p.id);

        if (mode === 'skip') {
          if (existedInDb || duplicatedInBatch) {
            skipped += 1;
            continue;
          }
          inserted += 1;
          statements.push(
            env.DB.prepare(
              `INSERT OR IGNORE INTO products (
                id, title, brand, subtitle, category, universe,
                price, original_price, discount_percent,
                badge_text, is_popular, quantity_promo, stock_tag, sold_percent, shipping_tag,
                rating, review_count, image_url, image_key, image_alt,
                fallback_icon, description, variants, placement, passport, active
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).bind(
              p.id,
              p.title,
              p.brand,
              p.subtitle,
              p.category,
              p.universe,
              p.price,
              p.originalPrice,
              p.discountPercent,
              p.badgeText,
              p.isPopular,
              p.quantityPromo ? JSON.stringify(p.quantityPromo) : null,
              p.stockTag,
              p.soldPercent,
              p.shippingTag,
              p.rating,
              p.reviewCount,
              p.image,
              p.imageKey,
              p.imageAlt,
              p.fallbackIcon,
              p.description,
              JSON.stringify(p.variants),
              JSON.stringify(p.placement),
              p.passport ? JSON.stringify(p.passport) : null,
              p.active
            )
          );
        } else {
          if (existedInDb || duplicatedInBatch) {
            updated += 1;
          } else {
            inserted += 1;
          }
          statements.push(
            env.DB.prepare(
              `INSERT INTO products (
                id, title, brand, subtitle, category, universe,
                price, original_price, discount_percent,
                badge_text, is_popular, quantity_promo, stock_tag, sold_percent, shipping_tag,
                rating, review_count, image_url, image_key, image_alt,
                fallback_icon, description, variants, placement, passport, active
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                brand = excluded.brand,
                subtitle = excluded.subtitle,
                category = excluded.category,
                universe = excluded.universe,
                price = excluded.price,
                original_price = excluded.original_price,
                discount_percent = excluded.discount_percent,
                badge_text = CASE WHEN excluded.badge_text != '' THEN excluded.badge_text ELSE products.badge_text END,
                is_popular = excluded.is_popular,
                quantity_promo = COALESCE(excluded.quantity_promo, products.quantity_promo),
                stock_tag = CASE WHEN excluded.stock_tag != '' THEN excluded.stock_tag ELSE products.stock_tag END,
                shipping_tag = excluded.shipping_tag,
                image_url = CASE WHEN excluded.image_url != '' THEN excluded.image_url ELSE products.image_url END,
                image_key = CASE WHEN excluded.image_key != '' THEN excluded.image_key ELSE products.image_key END,
                image_alt = excluded.image_alt,
                fallback_icon = excluded.fallback_icon,
                description = CASE WHEN excluded.description != '' THEN excluded.description ELSE products.description END,
                variants = CASE WHEN excluded.variants != '[]' THEN excluded.variants ELSE products.variants END,
                placement = CASE WHEN excluded.placement != '[]' THEN excluded.placement ELSE products.placement END,
                active = excluded.active,
                updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`
            ).bind(
              p.id,
              p.title,
              p.brand,
              p.subtitle,
              p.category,
              p.universe,
              p.price,
              p.originalPrice,
              p.discountPercent,
              p.badgeText,
              p.isPopular,
              p.quantityPromo ? JSON.stringify(p.quantityPromo) : null,
              p.stockTag,
              p.soldPercent,
              p.shippingTag,
              p.rating,
              p.reviewCount,
              p.image,
              p.imageKey,
              p.imageAlt,
              p.fallbackIcon,
              p.description,
              JSON.stringify(p.variants),
              JSON.stringify(p.placement),
              p.passport ? JSON.stringify(p.passport) : null,
              p.active
            )
          );
        }
      }

      const stmtChunkSize = 35;
      for (let i = 0; i < statements.length; i += stmtChunkSize) {
        await env.DB.batch(statements.slice(i, i + stmtChunkSize));
      }

      return jsonResponse({
        inserted,
        updated,
        skipped,
        failed: errors.length,
        total: list.length,
        errors,
      });
    }

    // Seed initial catalog into Cloudflare D1 in batched chunks
    if (method === 'POST' && path === '/api/admin/seed') {
      let body: { products?: ProductInput[] };
      try {
        body = (await request.json()) as { products?: ProductInput[] };
      } catch {
        return errorResponse(400, 'Lista de productos inválida.');
      }

      const list = Array.isArray(body.products) ? body.products : [];
      if (list.length === 0) {
        return errorResponse(400, 'Envía una lista válida de productos.');
      }

      const statements: D1PreparedStatement[] = [];
      for (const raw of list) {
        const normalized = normalizeProductInput(raw, false);
        if ('error' in normalized) continue;
        const p = normalized.product;
        statements.push(
          env.DB.prepare(
            `INSERT OR IGNORE INTO products (
              id, title, brand, subtitle, category, universe,
              price, original_price, discount_percent,
              badge_text, stock_tag, sold_percent, shipping_tag,
              rating, review_count, image_url, image_key, image_alt,
              fallback_icon, description, variants, placement, passport, active
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
          ).bind(
            p.id,
            p.title,
            p.brand,
            p.subtitle,
            p.category,
            p.universe,
            p.price,
            p.originalPrice,
            p.discountPercent,
            p.badgeText,
            p.stockTag,
            p.soldPercent,
            p.shippingTag,
            p.rating,
            p.reviewCount,
            p.image,
            p.imageKey,
            p.imageAlt,
            p.fallbackIcon,
            p.description,
            JSON.stringify(p.variants),
            JSON.stringify(p.placement),
            p.passport ? JSON.stringify(p.passport) : null
          )
        );
      }

      let inserted = 0;
      const chunkSize = 40;
      for (let i = 0; i < statements.length; i += chunkSize) {
        const results = await env.DB.batch(statements.slice(i, i + chunkSize));
        for (const r of results) {
          inserted += r.meta.changes ?? 0;
        }
      }

      return jsonResponse({ inserted, total: list.length });
    }

    // Native Cloudflare R2 upload (ZERO S3 keys needed!)
    if (method === 'POST' && path === '/api/admin/uploads') {
      if (!env.MEDIA_BUCKET) {
        return errorResponse(
          503,
          'El binding MEDIA_BUCKET de Cloudflare R2 no está conectado.'
        );
      }

      let formData: FormData;
      try {
        formData = await request.formData();
      } catch {
        return errorResponse(400, 'Formulario de archivo inválido.');
      }

      const file = formData.get('file');
      if (!file || typeof file === 'string') {
        return errorResponse(400, "Adjunta una imagen en el campo 'file'.");
      }

      if (file.size === 0) {
        return errorResponse(400, 'El archivo está vacío.');
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return errorResponse(400, 'La imagen supera el límite máximo de 8 MB.');
      }

      const bytes = new Uint8Array(await file.arrayBuffer());
      const detected = detectImageMagicBytes(bytes);
      if (!detected) {
        return errorResponse(
          400,
          'Formato no permitido: solo se aceptan imágenes JPG, PNG o WebP válidas.'
        );
      }

      const key = `products/${crypto.randomUUID()}${detected.ext}`;
      await env.MEDIA_BUCKET.put(key, bytes, {
        httpMetadata: {
          contentType: detected.mime,
          cacheControl: 'public, max-age=31536000, immutable',
        },
      });

      const baseUrl = (env.R2_PUBLIC_BASE_URL || '').replace(/\/+$/, '');
      const publicUrl = baseUrl ? `${baseUrl}/${key}` : `/api/media/${key}`;

      return jsonResponse(
        {
          key,
          url: publicUrl,
          contentType: detected.mime,
          size: bytes.byteLength,
        },
        201
      );
    }
  }

  // Fallback media proxy route (serves R2 images directly if R2_PUBLIC_BASE_URL isn't set or in local dev)
  if (method === 'GET' && path.startsWith('/api/media/')) {
    const key = path.slice('/api/media/'.length);
    if (!key || !env.MEDIA_BUCKET) {
      return errorResponse(404, 'Archivo no encontrado.');
    }
    const obj = await env.MEDIA_BUCKET.get(key);
    if (!obj) {
      return errorResponse(404, 'Archivo no encontrado.');
    }
    const headers = new Headers(SECURITY_HEADERS);
    obj.writeHttpMetadata(headers);
    headers.set('etag', obj.httpEtag);
    if (!headers.has('Cache-Control')) {
      headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    }
    return new Response(obj.body, { headers });
  }

  return errorResponse(404, 'Ruta API no encontrada.');
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext
  ): Promise<Response> {
    const url = new URL(request.url);

    // Canonical redirect: www.importacionesontario.com -> https://importacionesontario.com
    if (url.hostname === 'www.importacionesontario.com') {
      const target = new URL(request.url);
      target.protocol = 'https:';
      target.hostname = 'importacionesontario.com';
      return Response.redirect(target.toString(), 301);
    }

    if (url.pathname.startsWith('/api/')) {
      try {
        return await handleApiRequest(request, env, ctx);
      } catch (err) {
        console.error(
          JSON.stringify({
            level: 'error',
            path: url.pathname,
            message: err instanceof Error ? err.message : String(err),
          })
        );
        return errorResponse(500, 'Error interno del servidor.');
      }
    }

    // Inject live D1 storefront bootstrap into root HTML for zero-flash instant first paint
    if (request.method === 'GET' && url.pathname === '/') {
      const assetRes = await env.ASSETS.fetch(request);
      const contentType = assetRes.headers.get('content-type') || '';
      if (assetRes.ok && contentType.includes('text/html')) {
        try {
          await ensureSchemaAndSingleOwner(env);
          const payload = await buildStorefrontPayload(
            request,
            env,
            url.searchParams.get('wa')
          );
          const html = await assetRes.text();
          const inlineScript = `<script>window.__ONTARIO_BOOTSTRAP__=${serializeForInlineScript(payload)};</script>`;
          const injected = html.includes('</head>')
            ? html.replace('</head>', `${inlineScript}</head>`)
            : `${inlineScript}${html}`;
          const headers = new Headers(assetRes.headers);
          headers.set('Cache-Control', 'no-store');
          headers.delete('content-length');
          return new Response(injected, {
            status: assetRes.status,
            headers,
          });
        } catch {
          // Fall back cleanly to static shell if D1 bootstrap fails
          return assetRes;
        }
      }
      return assetRes;
    }

    // Serve Vite SPA Static Assets (includes /login, /admin, /favicon.png, /assets/*)
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
