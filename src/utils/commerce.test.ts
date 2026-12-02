import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppOrderMessage,
  calculateCartTotals,
  filterCatalog,
  findCoupon,
  formatCountdown,
  validateCheckoutForm,
} from './commerce';
import { Product } from '../types/duality';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'floor-1',
    title: 'Mini Buds Pro',
    brand: 'Ontario Tech',
    category: 'Tecnología',
    universe: 'floor',
    price: 10,
    originalPrice: 40,
    discountPercent: 75,
    rating: 4.8,
    reviewCount: 120,
    image: '',
    imageAlt: 'Mini Buds',
    fallbackIcon: 'headphones',
    description: 'Auriculares compactos',
    placement: ['flash-grid'],
  },
  {
    id: 'vault-1',
    title: 'Royal Oak Esqueleto',
    brand: 'Audemars Piguet',
    category: 'Relojería',
    universe: 'vault',
    price: 18900,
    rating: 5.0,
    reviewCount: 14,
    image: '',
    imageAlt: 'Audemars',
    fallbackIcon: 'watch',
    description: 'Alta relojería suiza',
    placement: ['boutique'],
  },
];

test('filterCatalog strictly hides Vault items when hasVaultAccess is false', () => {
  const publicList = filterCatalog(SAMPLE_PRODUCTS, {
    hasVaultAccess: false,
    universeFilter: 'all',
    category: 'Todas',
    searchQuery: '',
    sortBy: 'featured',
  });
  assert.equal(publicList.length, 1);
  assert.equal(publicList[0].id, 'floor-1');

  const vipList = filterCatalog(SAMPLE_PRODUCTS, {
    hasVaultAccess: true,
    universeFilter: 'vault',
    category: 'Todas',
    brand: 'Audemars Piguet',
    searchQuery: '',
    sortBy: 'featured',
  });
  assert.equal(vipList.length, 1);
  assert.equal(vipList[0].brand, 'Audemars Piguet');
});

test('calculateCartTotals applies ONTARIO10 coupon and shipping threshold properly', () => {
  const { coupon } = findCoupon('ontario10', false);
  assert.ok(coupon);

  const totals = calculateCartTotals(
    [{ productId: 'floor-1', quantity: 2 }],
    SAMPLE_PRODUCTS,
    coupon
  );
  assert.equal(totals.subtotal, 20);
  assert.equal(totals.discount, 2);
  assert.equal(totals.shipping, 3.5);
  assert.equal(totals.total, 21.5);
  assert.equal(totals.freeShippingRemaining, 30);
});

test('LUJOVIP coupon is rejected without Vault access and accepted with Vault access', () => {
  const denied = findCoupon('LUJOVIP', false);
  assert.equal(denied.coupon, null);
  assert.ok(denied.error);

  const allowed = findCoupon('LUJOVIP', true);
  assert.ok(allowed.coupon);
  assert.equal(allowed.error, null);
});

test('validateCheckoutForm catches empty or malformed fields', () => {
  const errs = validateCheckoutForm({
    customerName: 'Al',
    phone: '12345',
    shippingAddress: 'Calle 1',
  });
  assert.ok(errs.customerName);
  assert.ok(errs.phone);
  assert.ok(errs.shippingAddress);

  const ok = validateCheckoutForm({
    customerName: 'Camila Mendoza',
    phone: '4651151163',
    shippingAddress: 'Av. Universidad 412, Aguascalientes',
  });
  assert.deepEqual(ok, {});
});

test('formatCountdown and buildWhatsAppOrderMessage format output cleanly', () => {
  assert.deepEqual(formatCountdown(3 * 3600 + 5 * 60 + 9), {
    hours: '03',
    minutes: '05',
    seconds: '09',
  });

  const totals = calculateCartTotals(
    [{ productId: 'floor-1', quantity: 1 }],
    SAMPLE_PRODUCTS,
    null
  );
  const msg = buildWhatsAppOrderMessage(
    [{ product: SAMPLE_PRODUCTS[0], quantity: 1 }],
    totals,
    'Sofía'
  );
  assert.ok(msg.includes('Importaciones Ontario'));
  assert.ok(msg.includes('Mini Buds Pro'));
  assert.ok(msg.includes('Sofía'));
});
