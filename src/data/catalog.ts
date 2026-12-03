import {
  CartItem,
  NotificationItem,
  OntarioCombo,
  Product,
} from '../types/duality';
import {
  EXTRACTED_DIOR,
  EXTRACTED_ECONOMICOS,
  EXTRACTED_PRADA,
} from './extractedItems';

const ROPA_COMPLEMENTO: Product[] = [
  {
    id: 'sudadera-oversize-420',
    title: 'Sudadera Oversize Algodón 420g',
    brand: 'Importaciones Ontario',
    subtitle: 'Prenda Pesada',
    category: 'Ropa',
    universe: 'floor',
    price: 549,
    originalPrice: 1190,
    discountPercent: 54,
    badgeText: '-54%',
    stockTag: 'Más Vendida',
    soldPercent: 88,
    shippingTag: 'Envío 24h',
    rating: 4.9,
    reviewCount: 412,
    image: '/src/assets/images/ontario_hoodie_heavy_1796249094999.jpg',
    imageAlt:
      'Sudadera negra carbón de corte amplio confeccionada en algodón grueso con capucha',
    fallbackIcon: 'apparel',
    description:
      'Sudadera de corte holgado en felpa de algodón peinado de 420 gramos, capucha doble estructurada y puños acanalados de gran durabilidad.',
    variants: ['Chica (S)', 'Mediana (M)', 'Grande (L)', 'Extra Grande (XL)'],
    placement: ['combo'],
  },
  {
    id: 'chamarra-bomber-olivo',
    title: 'Chamarra Bomber Técnica Olivo',
    brand: 'Importaciones Ontario',
    subtitle: 'Abrigo Urbano',
    category: 'Ropa',
    universe: 'floor',
    price: 949,
    originalPrice: 1950,
    discountPercent: 51,
    badgeText: '-51% FLASH',
    shippingTag: 'Envío 24h',
    rating: 4.9,
    reviewCount: 198,
    image: '/src/assets/images/ontario_bomber_jacket_1796249096294.jpg',
    imageAlt:
      'Chamarra bomber técnica en negro mate y verde olivo con cierres metálicos',
    fallbackIcon: 'checkroom',
    description:
      'Chamarra rompevientos corte bomber con paneles en verde olivo, bolsillos frontales con cierre metálico cepillado y forro ligero.',
    variants: ['Chica (S)', 'Mediana (M)', 'Grande (L)', 'Extra Grande (XL)'],
    placement: [],
  },
  {
    id: 'pantalon-cargo-arena',
    title: 'Pantalón Cargo Arena Corte Amplio',
    brand: 'Importaciones Ontario',
    subtitle: 'Gabardina Algodón',
    category: 'Ropa',
    universe: 'floor',
    price: 629,
    originalPrice: 1290,
    discountPercent: 51,
    badgeText: 'OFERTA',
    shippingTag: 'Envío 24h',
    rating: 4.8,
    reviewCount: 263,
    image: '/src/assets/images/ontario_cargo_pants_1796249097780.jpg',
    imageAlt:
      'Pantalón cargo color arena de corte relajado con bolsillos laterales estructurados',
    fallbackIcon: 'styler',
    description:
      'Pantalón cargo de importación en gabardina de algodón 100% tono arena con bolsillos laterales de fuelle y corte recto relajado.',
    variants: ['Talla 28', 'Talla 30', 'Talla 32', 'Talla 34'],
    placement: [],
  },
];

export const CATALOG: Product[] = [
  // =========================================================================
  // SECCIÓN ECONÓMICA EXTRAÍDA — 54 TENIS REALES ($250 MXN · SKU 001 – 054)
  // =========================================================================
  ...EXTRACTED_ECONOMICOS,
  ...ROPA_COMPLEMENTO,

  // =========================================================================
  // EL VAULT (SOLO WHATSAPP 4651151163) — 72 PIEZAS REALES DIOR & PRADA
  // =========================================================================
  ...EXTRACTED_DIOR,
  ...EXTRACTED_PRADA,
];

export const ONTARIO_COMBOS: OntarioCombo[] = [
  {
    id: 'duo-tenis-economicos',
    title: '"Dúo Tenis Económicos"',
    subtitle: 'Tenis SKU 001 + Tenis SKU 004 · $250 MXN c/u',
    tag: 'Catálogo 2026',
    primaryProductId: 'sku-001',
    secondaryProductId: 'sku-004',
    totalPrice: 500,
    savingsLabel: 'Todos los tenis a $250 MXN',
    requiresVault: false,
  },
  {
    id: 'conjunto-tenis-sudadera',
    title: '"Conjunto Urbano Completo"',
    subtitle: 'Tenis SKU 010 + Sudadera Oversize 420g',
    tag: 'Más Pedido',
    primaryProductId: 'sku-010',
    secondaryProductId: 'sudadera-oversize-420',
    totalPrice: 799,
    savingsLabel: 'Ropa + Calzado',
    requiresVault: false,
  },
  {
    id: 'duo-lujo-dior-prada',
    title: '"Dúo Sección de Lujo"',
    subtitle: 'Christian Dior SKU CD001 + Prada SKU PD001',
    tag: 'Exclusivo Vault',
    primaryProductId: 'sku-cd001',
    secondaryProductId: 'sku-pd001',
    totalPrice: 5180,
    savingsLabel: 'Mín. 2 piezas de lujo',
    requiresVault: true,
  },
];

// Bolsa inicial con artículos reales extraídos del catálogo de Importaciones Ontario
export const INITIAL_CART: CartItem[] = [
  {
    productId: 'sku-001',
    quantity: 1,
    selectedVariant: 'Talla 7 (27 MX)',
  },
  {
    productId: 'sku-004',
    quantity: 1,
    selectedVariant: 'Talla 8 (28 MX)',
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'n1',
    title: 'Catálogo 2026 Actualizado · 54 Modelos de Tenis',
    detail:
      'Todos los tenis económicos (SKU 001 a SKU 054) a $250 MXN en tallas 6 al 10.',
    time: 'Hace 2 min',
    universe: 'floor',
    read: false,
  },
  {
    id: 'n2',
    title: 'Pedidos con Nota PDF por WhatsApp',
    detail:
      'Genera tu pedido en PDF desde la bolsa y envíalo al 465 115 1163 para cotizar y apartar.',
    time: 'Hace 15 min',
    universe: 'floor',
    read: false,
  },
  {
    id: 'n3',
    title: 'El Vault Desbloqueado · Dior & Prada',
    detail:
      '72 piezas reales de Christian Dior (CD001–CD036) y Prada (PD001–PD036) disponibles por debajo de $3,000 MXN.',
    time: 'Ahora',
    universe: 'vault',
    read: false,
  },
];
