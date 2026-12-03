import {
  CartItem,
  CouponDefinition,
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

export interface CartTotals {
  subtotal: number;
  floorSubtotal: number;
  vaultSubtotal: number;
  discount: number;
  shipping: number;
  total: number;
  itemCount: number;
  hasVaultItems: boolean;
  freeShippingRemaining: number;
}

export function findCoupon(
  rawCode: string,
  hasVaultAccess: boolean
): { coupon: CouponDefinition | null; error: string | null } {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { coupon: null, error: 'Ingresa un código de cupón.' };
  }
  const match = COUPONS.find((c) => c.code === normalized);
  if (!match) {
    return {
      coupon: null,
      error: `El cupón "${normalized}" no es válido. Prueba ONTARIO10 o ENVIOGRATIS.`,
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
  appliedCoupon: CouponDefinition | null
): CartTotals {
  let floorSubtotal = 0;
  let vaultSubtotal = 0;
  let itemCount = 0;

  for (const item of cart) {
    const product = products.find((p) => p.id === item.productId);
    if (!product || item.quantity <= 0) continue;
    const lineTotal = product.price * item.quantity;
    if (product.universe === 'vault') {
      vaultSubtotal += lineTotal;
    } else {
      floorSubtotal += lineTotal;
    }
    itemCount += item.quantity;
  }

  const subtotal = Number((floorSubtotal + vaultSubtotal).toFixed(2));
  const hasVaultItems = vaultSubtotal > 0;

  let discount = 0;
  if (appliedCoupon) {
    if (appliedCoupon.type === 'percent-floor') {
      discount = Math.round((floorSubtotal * appliedCoupon.value) / 100);
    } else if (appliedCoupon.type === 'percent-vault') {
      discount = Math.round((vaultSubtotal * appliedCoupon.value) / 100);
    }
  }

  const afterDiscount = Math.max(0, Number((subtotal - discount).toFixed(2)));
  const qualifiesFreeShipping =
    itemCount === 0 ||
    hasVaultItems ||
    subtotal >= FREE_SHIPPING_THRESHOLD ||
    appliedCoupon?.type === 'free-shipping';

  const shipping = qualifiesFreeShipping ? 0 : STANDARD_SHIPPING_COST;
  const total = Number((afterDiscount + shipping).toFixed(2));
  const freeShippingRemaining = qualifiesFreeShipping
    ? 0
    : Number(Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal).toFixed(2));

  return {
    subtotal,
    floorSubtotal: Number(floorSubtotal.toFixed(2)),
    vaultSubtotal: Number(vaultSubtotal.toFixed(2)),
    discount,
    shipping,
    total,
    itemCount,
    hasVaultItems,
    freeShippingRemaining,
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
        `${p.title} ${p.brand} ${p.category} ${p.description}`.toLowerCase();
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
  phone: string;
  shippingAddress: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};
  if (fields.customerName.trim().length < 3) {
    errors.customerName = 'Escribe tu nombre completo (mínimo 3 caracteres).';
  }
  const phoneDigits = fields.phone.replace(/\D/g, '');
  if (phoneDigits.length < 10) {
    errors.phone = 'Ingresa tu teléfono o WhatsApp a 10 dígitos.';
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
  const lines = [
    `Hola Importaciones Ontario, te envío mi pedido${details.orderId ? ` (Folio #${details.orderId})` : ''}:`,
    '',
    ...items.map((item) => {
      const variantText = item.selectedVariant
        ? ` · ${item.selectedVariant}`
        : '';
      return `• ${item.quantity}x ${item.product.brand} — ${item.product.title}${variantText}: ${formatMXN(item.product.price * item.quantity)}`;
    }),
    '',
    `Subtotal: ${formatMXN(totals.subtotal)}`,
    ...(totals.discount > 0
      ? [
          `Descuento${details.couponCode ? ` (${details.couponCode})` : ''}: -${formatMXN(totals.discount)}`,
        ]
      : []),
    `Envío: ${totals.shipping === 0 ? 'Gratis' : formatMXN(totals.shipping)}`,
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
