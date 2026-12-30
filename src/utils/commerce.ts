import {
  CartItem,
  CouponDefinition,
  GlobalDiscountTier,
  GlobalQuantityPromo,
  PriceTier,
  Product,
  Universe,
} from '../types/duality';

export const COUPONS: CouponDefinition[] = [
  {
    code: 'ONTARIO10',
    description: '10% de descuento en ropa y calzado de Ofertas',
    type: 'percent-floor',
    value: 10,
  },
  {
    code: 'ENVIOGRATIS',
    description: 'Envío estándar gratis a todo México',
    type: 'free-shipping',
    value: 0,
  },
  {
    code: 'LUJOVIP',
    description: '5% de cortesía en marcas de lujo de El Vault',
    type: 'percent-vault',
    value: 5,
    requiresVault: true,
  },
];

export const FREE_SHIPPING_THRESHOLD = 1500;
export const STANDARD_SHIPPING_COST = 149;

/**
 * Formats a numeric price in Mexican Pesos (MXN), e.g. "$1,290 MXN".
 */
export function formatMXN(amount: number): string {
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005;
  const formatted = amount.toLocaleString('es-MX', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  });
  return `$${formatted} MXN`;
}

export interface ProductQuantityBenefit {
  effectiveUnitPrice: number;
  regularUnitPrice: number;
  activeTier?: PriceTier;
  nextTier?: PriceTier;
  giftQty: number;
  buyQty?: number;
  freeQty?: number;
  remainingForNextGift?: number;
}

/**
 * Resolves active tiered price or earned gift units for a single product
 * based on the total quantity of that product in the bag (across all sizes/variants).
 */
export function resolveProductQuantityBenefit(
  product: Product,
  totalProductQty: number
): ProductQuantityBenefit {
  const promo = product.quantityPromo;
  const qty = Math.max(0, Math.floor(totalProductQty));

  if (promo?.mode === 'tiered' && promo.tiers && promo.tiers.length > 0) {
    const sorted = [...promo.tiers]
      .filter((t) => t.minQty >= 2 && t.unitPrice > 0)
      .sort((a, b) => a.minQty - b.minQty);
    let activeTier: PriceTier | undefined;
    let nextTier: PriceTier | undefined;
    for (const tier of sorted) {
      if (qty >= tier.minQty) {
        activeTier = tier;
      } else if (!nextTier) {
        nextTier = tier;
      }
    }
    return {
      effectiveUnitPrice: activeTier ? activeTier.unitPrice : product.price,
      regularUnitPrice: product.price,
      activeTier,
      nextTier,
      giftQty: 0,
    };
  }

  if (
    promo?.mode === 'gift' &&
    promo.buyQty &&
    promo.buyQty >= 1 &&
    promo.freeQty &&
    promo.freeQty >= 1
  ) {
    const giftQty = Math.floor(qty / promo.buyQty) * promo.freeQty;
    const mod = qty % promo.buyQty;
    const remainingForNextGift = mod === 0 && qty > 0 ? promo.buyQty : promo.buyQty - mod;
    return {
      effectiveUnitPrice: product.price,
      regularUnitPrice: product.price,
      giftQty,
      buyQty: promo.buyQty,
      freeQty: promo.freeQty,
      remainingForNextGift,
    };
  }

  return {
    effectiveUnitPrice: product.price,
    regularUnitPrice: product.price,
    giftQty: 0,
  };
}

/**
 * Returns a short, shopper-friendly summary label for a product's quantity promo
 * (e.g. "Desde $210 c/u (6+)" or "Compra 5, +1 gratis").
 */
export function getProductPromoChipLabel(product: Product): string | null {
  const promo = product.quantityPromo;
  if (!promo || promo.mode === 'none') return null;

  if (promo.mode === 'tiered' && promo.tiers && promo.tiers.length > 0) {
    const sorted = [...promo.tiers]
      .filter((t) => t.minQty >= 2 && t.unitPrice > 0)
      .sort((a, b) => a.unitPrice - b.unitPrice);
    if (sorted.length === 0) return null;
    const best = sorted[0];
    return `Desde ${formatMXN(best.unitPrice)} (${best.minQty}+ pzas)`;
  }

  if (
    promo.mode === 'gift' &&
    promo.buyQty &&
    promo.buyQty >= 1 &&
    promo.freeQty &&
    promo.freeQty >= 1
  ) {
    return `Compra ${promo.buyQty}, +${promo.freeQty} de regalo`;
  }

  return null;
}

export interface CartTotals {
  subtotal: number;
  baseSubtotal: number;
  tierSavings: number;
  quantityDiscount: number;
  floorSubtotal: number;
  vaultSubtotal: number;
  discount: number;
  shipping: number;
  total: number;
  itemCount: number;
  productGiftCount: number;
  globalGiftCount: number;
  totalGiftCount: number;
  hasVaultItems: boolean;
  freeShippingRemaining: number;
  activeGlobalTier?: GlobalDiscountTier;
  nextGlobalTier?: GlobalDiscountTier;
  remainingForGlobalGift?: number;
  productBenefits: Record<string, ProductQuantityBenefit>;
}

export function findCoupon(
  rawCode: string,
  hasVaultAccess: boolean,
  availableCoupons: CouponDefinition[] = COUPONS
): { coupon: CouponDefinition | null; error: string | null } {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { coupon: null, error: 'Ingresa un código de cupón.' };
  }
  const activeList = availableCoupons.filter((c) => c.active !== false);
  const match = activeList.find((c) => c.code.toUpperCase() === normalized);
  if (!match) {
    const publicCodes = activeList
      .filter((c) => !c.requiresVault)
      .map((c) => c.code)
      .join(' o ');
    return {
      coupon: null,
      error: publicCodes
        ? `El cupón "${normalized}" no es válido. Prueba ${publicCodes}.`
        : `El cupón "${normalized}" no es válido.`,
    };
  }
  if (match.requiresVault && !hasVaultAccess) {
    return {
      coupon: null,
      error: 'Este cupón es exclusivo para invitados de WhatsApp.',
    };
  }
  return { coupon: match, error: null };
}

export function calculateCartTotals(
  cart: CartItem[],
  products: Product[],
  appliedCoupon: CouponDefinition | null,
  globalPromo?: GlobalQuantityPromo | null
): CartTotals {
  // Aggregate quantities per productId (across all sizes/variants)
  const qtyByProduct = new Map<string, number>();
  for (const item of cart) {
    if (item.quantity <= 0) continue;
    qtyByProduct.set(
      item.productId,
      (qtyByProduct.get(item.productId) ?? 0) + item.quantity
    );
  }

  const productBenefits: Record<string, ProductQuantityBenefit> = {};
  let productGiftCount = 0;

  for (const [productId, totalQty] of qtyByProduct.entries()) {
    const product = products.find((p) => p.id === productId);
    if (!product) continue;
    const benefit = resolveProductQuantityBenefit(product, totalQty);
    productBenefits[productId] = benefit;
    productGiftCount += benefit.giftQty;
  }

  let baseSubtotal = 0;
  let floorSubtotal = 0;
  let vaultSubtotal = 0;
  let itemCount = 0;

  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || item.quantity <= 0) continue;
    const benefit = productBenefits[product.id];
    const effectiveUnit = benefit ? benefit.effectiveUnitPrice : product.price;
    baseSubtotal += product.price * item.quantity;
    const lineTotal = effectiveUnit * item.quantity;
    if (product.universe === 'vault') {
      vaultSubtotal += lineTotal;
    } else {
      floorSubtotal += lineTotal;
    }
    itemCount += item.quantity;
  }

  const subtotal = Number((floorSubtotal + vaultSubtotal).toFixed(2));
  const roundedBase = Number(baseSubtotal.toFixed(2));
  const tierSavings = Math.max(0, Number((roundedBase - subtotal).toFixed(2)));
  const hasVaultItems = vaultSubtotal > 0;

  // Global mixed-bag quantity promotion (tiered % discount OR bonus assorted gift pieces)
  let quantityDiscount = 0;
  let globalGiftCount = 0;
  let activeGlobalTier: GlobalDiscountTier | undefined;
  let nextGlobalTier: GlobalDiscountTier | undefined;
  let remainingForGlobalGift: number | undefined;

  if (globalPromo?.enabled && itemCount > 0) {
    if (globalPromo.mode === 'tiered' && globalPromo.tiers?.length) {
      const sorted = [...globalPromo.tiers]
        .filter((t) => t.minQty >= 2 && t.discountPercent > 0)
        .sort((a, b) => a.minQty - b.minQty);
      for (const t of sorted) {
        if (itemCount >= t.minQty) {
          activeGlobalTier = t;
        } else if (!nextGlobalTier) {
          nextGlobalTier = t;
        }
      }
      if (activeGlobalTier) {
        quantityDiscount = Math.round(
          (subtotal * activeGlobalTier.discountPercent) / 100
        );
      }
    } else if (
      globalPromo.mode === 'gift' &&
      globalPromo.buyQty &&
      globalPromo.buyQty >= 1 &&
      globalPromo.freeQty &&
      globalPromo.freeQty >= 1
    ) {
      globalGiftCount =
        Math.floor(itemCount / globalPromo.buyQty) * globalPromo.freeQty;
      const mod = itemCount % globalPromo.buyQty;
      remainingForGlobalGift =
        mod === 0 ? globalPromo.buyQty : globalPromo.buyQty - mod;
    }
  }

  let discount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.type === 'percent-floor') {
      discount = Math.round((floorSubtotal * appliedCoupon.value) / 100);
    } else if (appliedCoupon.type === 'percent-vault') {
      discount = Math.round((vaultSubtotal * appliedCoupon.value) / 100);
    }
  }

  const afterDiscount = Math.max(
    0,
    Number((subtotal - quantityDiscount - discount).toFixed(2))
  );
  const shipping = 0;
  const total = afterDiscount;
  const freeShippingRemaining = 0;

  return {
    subtotal,
    baseSubtotal: roundedBase,
    tierSavings,
    quantityDiscount,
    floorSubtotal: Number(floorSubtotal.toFixed(2)),
    vaultSubtotal: Number(vaultSubtotal.toFixed(2)),
    discount,
    shipping,
    total,
    itemCount,
    productGiftCount,
    globalGiftCount,
    totalGiftCount: productGiftCount + globalGiftCount,
    hasVaultItems,
    freeShippingRemaining,
    activeGlobalTier,
    nextGlobalTier,
    remainingForGlobalGift,
    productBenefits,
  };
}

export type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'discount';

export interface CatalogFilterOptions {
  hasVaultAccess: boolean;
  universeFilter: 'all' | Universe;
  category: string;
  brand?: string;
  searchQuery: string;
  sortBy: SortOption;
}

/**
 * Filters and sorts catalog products, strictly hiding Vault luxury products
 * whenever hasVaultAccess is false.
 */
export function filterCatalog(
  products: Product[],
  options: CatalogFilterOptions
): Product[] {
  const q = options.searchQuery.trim().toLowerCase();

  const visible = products.filter((p) => {
    if (p.universe === 'vault' && !options.hasVaultAccess) {
      return false;
    }
    if (
      options.universeFilter !== 'all' &&
      p.universe !== options.universeFilter
    ) {
      return false;
    }
    if (
      options.category &&
      options.category !== 'Todas' &&
      p.category !== options.category
    ) {
      return false;
    }
    if (options.brand && options.brand !== 'Todas' && p.brand !== options.brand) {
      return false;
    }
    if (q) {
      const haystack =
        `${p.id} ${p.title} ${p.brand} ${p.subtitle ?? ''} ${p.category} ${p.description} ${p.passport?.serial ?? ''} ${p.passport?.tokenId ?? ''}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (options.sortBy === 'price-asc') {
    return [...visible].sort((a, b) => a.price - b.price);
  }
  if (options.sortBy === 'price-desc') {
    return [...visible].sort((a, b) => b.price - a.price);
  }
  if (options.sortBy === 'discount') {
    return [...visible].sort(
      (a, b) => (b.discountPercent ?? 0) - (a.discountPercent ?? 0)
    );
  }
  return visible;
}

export function formatCountdown(totalSeconds: number): {
  hours: string;
  minutes: string;
  seconds: string;
} {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = String(Math.floor(safe / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const seconds = String(safe % 60).padStart(2, '0');
  return { hours, minutes, seconds };
}

export function validateCheckoutForm(fields: {
  customerName: string;
  phone?: string;
  shippingAddress: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (fields.customerName.trim().length < 3) {
    errors.customerName = 'Escribe tu nombre completo (mínimo 3 caracteres).';
  }
  if (fields.shippingAddress.trim().length < 8) {
    errors.shippingAddress = 'Indica calle, colonia y ciudad para tu entrega.';
  }
  return errors;
}

export function buildWhatsAppOrderMessage(
  items: { product: Product; quantity: number; selectedVariant?: string }[],
  totals: CartTotals,
  details: {
    orderId?: string;
    customerName?: string;
    customerPhone?: string;
    shippingAddress?: string;
    couponCode?: string;
  }
): string {
  const reportedProductGift = new Set<string>();
  const lines = [
    `Hola Importaciones Ontario, te envío mi pedido${details.orderId ? ` (Folio #${details.orderId})` : ''}:`,
    '',
    ...items.map((item) => {
      const benefit = totals.productBenefits?.[item.product.id];
      const unitPrice = benefit?.effectiveUnitPrice ?? item.product.price;
      const variantText = item.selectedVariant
        ? ` · ${item.selectedVariant}`
        : '';
      const tierText =
        benefit?.activeTier
          ? ` (precio mayoreo ${formatMXN(unitPrice)} c/u)`
          : '';
      let giftText = '';
      if (
        benefit &&
        benefit.giftQty > 0 &&
        !reportedProductGift.has(item.product.id)
      ) {
        reportedProductGift.add(item.product.id);
        giftText = ` [+${benefit.giftQty} DE REGALO]`;
      }
      return `• ${item.quantity}x ${item.product.brand} — ${item.product.title}${variantText}${tierText}${giftText}: ${formatMXN(unitPrice * item.quantity)}`;
    }),
    '',
    `Subtotal: ${formatMXN(totals.subtotal)}`,
    ...(totals.tierSavings > 0
      ? [`Ahorro por precio escalonado: -${formatMXN(totals.tierSavings)}`]
      : []),
    ...(totals.quantityDiscount > 0
      ? [
          `Descuento por volumen${totals.activeGlobalTier ? ` (${totals.activeGlobalTier.discountPercent}%)` : ''}: -${formatMXN(totals.quantityDiscount)}`,
        ]
      : []),
    ...(totals.discount > 0
      ? [
          `Descuento${details.couponCode ? ` (${details.couponCode})` : ''}: -${formatMXN(totals.discount)}`,
        ]
      : []),
    ...(totals.globalGiftCount > 0
      ? [
          `Bonificación por cantidad: +${totals.globalGiftCount} pieza${totals.globalGiftCount === 1 ? '' : 's'} surtida${totals.globalGiftCount === 1 ? '' : 's'} DE REGALO`,
        ]
      : []),
    `TOTAL A PAGAR: ${formatMXN(totals.total)}`,
    '',
    ...(details.customerName?.trim()
      ? [`Nombre: ${details.customerName.trim()}`]
      : []),
    ...(details.customerPhone?.trim()
      ? [`Teléfono: ${details.customerPhone.trim()}`]
      : []),
    ...(details.shippingAddress?.trim()
      ? [`Dirección: ${details.shippingAddress.trim()}`]
      : []),
    '',
    'Adjunto el archivo PDF generado con el detalle completo de mi pedido.',
  ];
  return lines.join('\n');
}
