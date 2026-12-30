import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppOrderMessage,
  calculateCartTotals,
  filterCatalog,
  findCoupon,
  formatCountdown,
  formatMXN,
  validateCheckoutForm,
} from './commerce';
import { Product } from '../types/duality';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'tenis-1',
    title: 'Tenis Runner Sculpt',
    brand: 'Ontario Calzado',
    category: 'Calzado',
    universe: 'floor',
    price: 700,
    originalPrice: 1400,
    discountPercent: 50,
    rating: 4.9,
    reviewCount: 140,
    image: '',
    imageAlt: 'Tenis',
    fallbackIcon: 'steps',
    description: 'Tenis urbanos',
    placement: ['flash-grid'],
  },
  {
    id: 'vault-1',
    title: 'Mocasines Horsebit 1953',
    brand: 'Gucci',
    category: 'Calzado de Lujo',
    universe: 'vault',
    price: 19500,
    rating: 5.0,
    reviewCount: 18,
    image: '',
    imageAlt: 'Mocasines Gucci',
    fallbackIcon: 'diamond',
    description: 'Calzado italiano de lujo',
    placement: ['boutique'],
  },
];

test('formatMXN renders Mexican pesos with MXN suffix cleanly', () => {
  assert.equal(formatMXN(899), '$899 MXN');
  assert.equal(formatMXN(19500), '$19,500 MXN');
  assert.equal(formatMXN(1290.5), '$1,290.50 MXN');
});

test('filterCatalog strictly hides Vault luxury items when hasVaultAccess is false', () => {
  const publicList = filterCatalog(SAMPLE_PRODUCTS, {
    hasVaultAccess: false,
    universeFilter: 'all',
    category: 'Todas',
    searchQuery: '',
    sortBy: 'featured',
  });
  assert.equal(publicList.length, 1);
  assert.equal(publicList[0].id, 'tenis-1');

  const vipList = filterCatalog(SAMPLE_PRODUCTS, {
    hasVaultAccess: true,
    universeFilter: 'vault',
    category: 'Todas',
    brand: 'Gucci',
    searchQuery: '',
    sortBy: 'featured',
  });
  assert.equal(vipList.length, 1);
  assert.equal(vipList[0].brand, 'Gucci');
});

test('calculateCartTotals applies ONTARIO10 coupon without adding shipping fee', () => {
  const { coupon } = findCoupon('ontario10', false);
  assert.ok(coupon);

  const totals = calculateCartTotals(
    [{ productId: 'tenis-1', quantity: 2 }],
    SAMPLE_PRODUCTS,
    coupon
  );
  assert.equal(totals.subtotal, 1400);
  assert.equal(totals.discount, 140);
  assert.equal(totals.shipping, 0);
  assert.equal(totals.total, 1260);
  assert.equal(totals.freeShippingRemaining, 0);
});

test('LUJOVIP coupon is rejected without Vault access and accepted with Vault access', () => {
  const denied = findCoupon('LUJOVIP', false);
  assert.equal(denied.coupon, null);
  assert.ok(denied.error);

  const allowed = findCoupon('LUJOVIP', true);
  assert.ok(allowed.coupon);
  assert.equal(allowed.error, null);
});

test('validateCheckoutForm catches empty or malformed name and address without requiring phone', () => {
  const errs = validateCheckoutForm({
    customerName: 'Al',
    shippingAddress: 'Calle 1',
  });
  assert.ok(errs.customerName);
  assert.equal(errs.phone, undefined);
  assert.ok(errs.shippingAddress);

  const ok = validateCheckoutForm({
    customerName: 'Camila Mendoza',
    shippingAddress: 'Av. Universidad 412, Aguascalientes',
  });
  assert.deepEqual(ok, {});
});

test('formatCountdown and buildWhatsAppOrderMessage include MXN prices and PDF note', () => {
  assert.deepEqual(formatCountdown(3 * 3600 + 5 * 60 + 9), {
    hours: '03',
    minutes: '05',
    seconds: '09',
  });

  const totals = calculateCartTotals(
    [{ productId: 'tenis-1', quantity: 1 }],
    SAMPLE_PRODUCTS,
    null
  );
  const msg = buildWhatsAppOrderMessage(
    [{ product: SAMPLE_PRODUCTS[0], quantity: 1, selectedVariant: '27 MX' }],
    totals,
    { orderId: 'ONT-2026-1001', customerName: 'Sofía' }
  );
  assert.ok(msg.includes('Importaciones Ontario'));
  assert.ok(msg.includes('MXN'));
  assert.ok(msg.includes('PDF'));
  assert.ok(msg.includes('ONT-2026-1001'));
});

test('calculateCartTotals computes per-product tiered pricing and free gift units across variants', () => {
  const promoProducts: Product[] = [
    {
      ...SAMPLE_PRODUCTS[0],
      id: 'tier-shoe',
      price: 250,
      quantityPromo: {
        mode: 'tiered',
        tiers: [
          { minQty: 3, unitPrice: 230 },
          { minQty: 6, unitPrice: 200 },
        ],
      },
    },
    {
      ...SAMPLE_PRODUCTS[0],
      id: 'gift-shoe',
      price: 250,
      quantityPromo: {
        mode: 'gift',
        buyQty: 5,
        freeQty: 1,
      },
    },
  ];

  // 3 of size 26 + 3 of size 27 = 6 total -> unlocks 6+ tier ($200 c/u)
  const tieredTotals = calculateCartTotals(
    [
      { productId: 'tier-shoe', quantity: 3, selectedVariant: '26 MX' },
      { productId: 'tier-shoe', quantity: 3, selectedVariant: '27 MX' },
    ],
    promoProducts,
    null
  );
  assert.equal(tieredTotals.baseSubtotal, 1500);
  assert.equal(tieredTotals.subtotal, 1200);
  assert.equal(tieredTotals.tierSavings, 300);
  assert.equal(tieredTotals.total, 1200);

  // 6 pairs of gift-shoe (buy 5 get 1 free) -> 1 free gift unit
  const giftTotals = calculateCartTotals(
    [{ productId: 'gift-shoe', quantity: 6 }],
    promoProducts,
    null
  );
  assert.equal(giftTotals.subtotal, 1500);
  assert.equal(giftTotals.productGiftCount, 1);
  assert.equal(giftTotals.totalGiftCount, 1);
});

test('calculateCartTotals applies global mixed-bag tiered discount and global gift units', () => {
  const tieredGlobal = calculateCartTotals(
    [{ productId: 'tenis-1', quantity: 6 }],
    SAMPLE_PRODUCTS,
    null,
    {
      enabled: true,
      mode: 'tiered',
      tiers: [
        { minQty: 6, discountPercent: 10 },
        { minQty: 12, discountPercent: 15 },
      ],
    }
  );
  assert.equal(tieredGlobal.subtotal, 4200);
  assert.equal(tieredGlobal.quantityDiscount, 420);
  assert.equal(tieredGlobal.total, 3780);

  const giftGlobal = calculateCartTotals(
    [{ productId: 'tenis-1', quantity: 12 }],
    SAMPLE_PRODUCTS,
    null,
    {
      enabled: true,
      mode: 'gift',
      buyQty: 6,
      freeQty: 1,
    }
  );
  assert.equal(giftGlobal.globalGiftCount, 2);
  assert.equal(giftGlobal.totalGiftCount, 2);
  assert.equal(giftGlobal.total, 8400);
});
