import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOGO_PATH,
  SEO_IMAGE_PATH,
  buildSeoMetadata,
  buildStructuredData,
  resolveAbsoluteUrl,
} from './seo';
import { Product } from '../types/duality';

test('resolveAbsoluteUrl builds clean absolute and relative URLs', () => {
  assert.equal(
    resolveAbsoluteUrl('/src/assets/images/card.jpg', 'https://ontario.mx/'),
    'https://ontario.mx/src/assets/images/card.jpg'
  );
  assert.equal(
    resolveAbsoluteUrl('assets/logo.jpeg', 'https://ontario.mx'),
    'https://ontario.mx/assets/logo.jpeg'
  );
  assert.equal(
    resolveAbsoluteUrl('/assets/logo.jpeg'),
    '/assets/logo.jpeg'
  );
});

test('buildSeoMetadata respects title (30-60) and description (120-160) SEO lengths and uses dedicated SEO image', () => {
  const tabs = ['inicio', 'explorar', 'boutique'] as const;
  for (const tab of tabs) {
    const meta = buildSeoMetadata(tab, 'https://importacionesontario.mx', '/');
    assert.ok(
      meta.title.length >= 30 && meta.title.length <= 60,
      `Title length out of range for ${tab}: ${meta.title.length}`
    );
    assert.ok(
      meta.description.length >= 120 && meta.description.length <= 160,
      `Description length out of range for ${tab}: ${meta.description.length}`
    );
    assert.equal(
      meta.ogImageUrl,
      `https://importacionesontario.mx${SEO_IMAGE_PATH}`
    );
    assert.equal(
      meta.logoUrl,
      `https://importacionesontario.mx${LOGO_PATH}`
    );
    assert.notEqual(
      meta.ogImageUrl,
      meta.logoUrl,
      'SEO share card image must be distinct from site logo'
    );
  }
});

test('buildStructuredData emits valid ClothingStore, WebSite, and public MXN Product ItemList', () => {
  const sampleProducts: Product[] = [
    {
      id: 'sku-001',
      title: 'Tenis Económicos · SKU 001',
      brand: 'Importaciones Ontario',
      category: 'Calzado ($250)',
      universe: 'floor',
      price: 250,
      originalPrice: 590,
      rating: 4.9,
      reviewCount: 42,
      image: '/src/assets/images/ontario/001.jpg',
      imageAlt: 'Tenis SKU 001',
      fallbackIcon: 'hiking',
      description: 'Tenis urbanos de importación.',
      placement: ['flash-grid'],
      passport: {
        tokenId: 'ONT-001',
        origin: 'Catálogo 2026',
        year: '2026',
        serial: '001',
        edition: 'Lote Estándar',
        verifier: 'Control Ontario',
        notes: 'Envío México',
      },
    },
    {
      id: 'sku-cd001',
      title: 'Christian Dior · SKU CD001',
      brand: 'Christian Dior',
      category: 'Bolsos y Lujo',
      universe: 'vault',
      price: 2690,
      rating: 5,
      reviewCount: 18,
      image: '/src/assets/images/ontario/cd001.jpg',
      imageAlt: 'Dior CD001',
      fallbackIcon: 'diamond',
      description: 'Pieza privada de El Vault.',
      placement: ['boutique'],
    },
  ];

  const jsonLd = buildStructuredData(
    sampleProducts,
    'https://importacionesontario.mx'
  );
  const serialized = JSON.stringify(jsonLd);
  assert.ok(serialized.includes('ClothingStore'));
  assert.ok(serialized.includes('WebSite'));
  assert.ok(serialized.includes('ItemList'));
  assert.ok(serialized.includes('MXN'));
  assert.ok(serialized.includes(SEO_IMAGE_PATH));
  assert.ok(serialized.includes(LOGO_PATH));
  assert.ok(serialized.includes('Tenis Económicos'));
  assert.ok(
    !serialized.includes('CD001'),
    'Private Vault items should not leak into public JSON-LD catalog'
  );
});
