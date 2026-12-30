export type Universe = 'floor' | 'vault';

export type NavTab = 'inicio' | 'explorar' | 'boutique';

export interface VaultPassport {
  tokenId: string;
  origin: string;
  year: string;
  serial: string;
  edition: string;
  verifier: string;
  notes: string;
}

export interface PriceTier {
  minQty: number;
  unitPrice: number;
}

export interface QuantityPromo {
  mode: 'none' | 'tiered' | 'gift';
  tiers?: PriceTier[];
  buyQty?: number;
  freeQty?: number;
}

export interface GlobalDiscountTier {
  minQty: number;
  discountPercent: number;
}

export interface GlobalQuantityPromo {
  enabled: boolean;
  mode: 'tiered' | 'gift';
  tiers?: GlobalDiscountTier[];
  buyQty?: number;
  freeQty?: number;
}

export interface Product {
  id: string;
  title: string;
  brand: string;
  subtitle?: string;
  category: string;
  universe: Universe;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  badgeText?: string;
  isPopular?: boolean;
  quantityPromo?: QuantityPromo;
  stockTag?: string;
  soldPercent?: number;
  shippingTag?: string;
  rating: number;
  reviewCount: number;
  image: string;
  imageAlt: string;
  fallbackIcon: string;
  description: string;
  variants?: string[];
  placement: ('flash-grid' | 'discovery' | 'combo' | 'boutique')[];
  passport?: VaultPassport;
}

export interface OntarioCombo {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  primaryProductId: string;
  secondaryProductId: string;
  totalPrice: number;
  savingsLabel: string;
  requiresVault: boolean;
}

export interface CartItem {
  productId: string;
  quantity: number;
  selectedVariant?: string;
}

export interface OrderRecord {
  id: string;
  date: string;
  customerName: string;
  customerPhone?: string;
  shippingAddress: string;
  items: {
    productId: string;
    sku?: string;
    title: string;
    brand: string;
    description?: string;
    image?: string;
    universe: Universe;
    price: number;
    regularPrice?: number;
    quantity: number;
    giftQty?: number;
    variant?: string;
  }[];
  subtotal: number;
  quantityDiscount?: number;
  discount: number;
  shipping: number;
  total: number;
  globalGiftQty?: number;
  couponCode?: string;
  pdfFilename: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  universe: Universe;
  read: boolean;
}

export interface CouponDefinition {
  code: string;
  description: string;
  type: 'percent-floor' | 'percent-vault' | 'free-shipping';
  value: number;
  requiresVault?: boolean;
  active?: boolean;
}

export interface StoreSettings {
  whatsappNumber: string;
  whatsappDisplay: string;
  whatsappE164: string;
  minWholesalePairs: number;
  minLuxuryPieces: number;
  flashSaleEndsAt: string;
  globalQuantityPromo?: GlobalQuantityPromo | null;
}

export interface StorefrontStats {
  totalFloorCount: number;
  footwearCategory: string;
  footwearCount: number;
  footwearMinPrice: number;
  apparelCategory?: string;
  apparelCount: number;
  minFloorPrice: number;
  maxFloorPrice: number;
  maxDiscountPercent: number;
  avgSoldPercent: number;
  vaultCount?: number;
  vaultMaxPrice?: number;
  vaultBrandCounts?: { brand: string; count: number }[];
}
