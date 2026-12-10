import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PdfPageLayout,
  PdfParserDefaults,
  extractCatalogFromPdfPages,
  extractPricesFromText,
  extractSkuFromText,
  extractVariantsFromText,
} from './pdfCatalogParser';

const DEFAULTS: PdfParserDefaults = {
  defaultUniverse: 'floor',
  defaultCategory: 'Calzado ($250)',
  defaultFootwearCategory: 'Calzado ($250)',
  defaultBrand: 'Importaciones Ontario',
  defaultVariants: ['Talla 6 (26 MX)', 'Talla 7 (27 MX)'],
};

test('extractSkuFromText detects labeled SKUs, Ontario luxury codes, and #codes', () => {
  assert.deepEqual(extractSkuFromText('Tenis Runner SKU: 055'), {
    rawCode: '055',
    id: 'sku-055',
    badgeText: 'SKU 055',
  });
  assert.deepEqual(extractSkuFromText('Bolso Christian Dior · CD042'), {
    rawCode: 'CD042',
    id: 'sku-cd042',
    badgeText: 'SKU CD042',
  });
  assert.deepEqual(extractSkuFromText('Código: AB-901 Precio $350'), {
    rawCode: 'AB-901',
    id: 'sku-ab-901',
    badgeText: 'SKU AB-901',
  });
});

test('extractPricesFromText extracts single price, before/after discount, and MXN amounts', () => {
  assert.deepEqual(extractPricesFromText('Precio: $250 MXN'), { price: 250 });
  assert.deepEqual(extractPricesFromText('Antes $590 Ahora $250'), {
    price: 250,
    originalPrice: 590,
  });
  assert.deepEqual(extractPricesFromText('Bolso lujo $2,690.00 MXN'), {
    price: 2690,
  });
});

test('extractVariantsFromText expands numeric size ranges and letter lists', () => {
  assert.deepEqual(extractVariantsFromText('Tallas: 25-28 MX'), [
    'Talla 25 MX',
    'Talla 26 MX',
    'Talla 27 MX',
    'Talla 28 MX',
  ]);
  assert.deepEqual(extractVariantsFromText('Disponible S / M / L / XL'), [
    'S',
    'M',
    'L',
    'XL',
  ]);
});

test('extractCatalogFromPdfPages pairs multi-photo grid pages with nearest text and filters repeated logos', () => {
  const pages: PdfPageLayout[] = [
    {
      pageNumber: 1,
      width: 600,
      height: 800,
      images: [
        // Repeated small logo top-left across all 3 pages
        { id: 'logo-1', x: 20, y: 15, width: 60, height: 40, pixelWidth: 120, pixelHeight: 80 },
      ],
      textTokens: [
        { str: 'CATÁLOGO MAYOREO TODO EL CALZADO $250 MXN', x: 80, y: 300, width: 400, height: 24, fontSize: 22 },
      ],
    },
    {
      pageNumber: 2,
      width: 600,
      height: 800,
      images: [
        { id: 'logo-2', x: 20, y: 15, width: 60, height: 40, pixelWidth: 120, pixelHeight: 80 },
        { id: 'img-p2-a', x: 40, y: 100, width: 220, height: 220, pixelWidth: 600, pixelHeight: 600 },
        { id: 'img-p2-b', x: 320, y: 100, width: 220, height: 220, pixelWidth: 600, pixelHeight: 600 },
      ],
      textTokens: [
        { str: 'Tenis Urbano Blanco', x: 45, y: 335, width: 180, height: 16, fontSize: 15 },
        { str: 'SKU 091 · Tallas 25-27', x: 45, y: 356, width: 160, height: 12, fontSize: 11 },
        { str: 'Antes $590 Ahora $250', x: 45, y: 374, width: 160, height: 13, fontSize: 12 },
        { str: 'Bolso Prada Galleria Negro', x: 325, y: 335, width: 200, height: 16, fontSize: 15 },
        { str: 'SKU PD099 · $2,490 MXN', x: 325, y: 356, width: 180, height: 12, fontSize: 11 },
      ],
    },
    {
      pageNumber: 3,
      width: 600,
      height: 800,
      images: [
        { id: 'logo-3', x: 20, y: 15, width: 60, height: 40, pixelWidth: 120, pixelHeight: 80 },
      ],
      textTokens: [
        { str: 'Sudadera Heavyweight Negra', x: 40, y: 120, width: 220, height: 15, fontSize: 14 },
        { str: 'SKU R101 · $490 MXN · S, M, L', x: 40, y: 140, width: 220, height: 12, fontSize: 11 },
        { str: 'Pantalón Cargo Arena', x: 40, y: 210, width: 220, height: 15, fontSize: 14 },
        { str: 'SKU R102 · $540 MXN · CH, M, G', x: 40, y: 230, width: 220, height: 12, fontSize: 11 },
      ],
    },
  ];

  const { drafts, detectedGlobalPrice } = extractCatalogFromPdfPages(pages, DEFAULTS);

  assert.equal(detectedGlobalPrice, 250);
  assert.equal(drafts.length, 4);

  // Page 2 Left -> Floor footwear with photo & discount
  assert.equal(drafts[0].id, 'sku-091');
  assert.equal(drafts[0].imageId, 'img-p2-a');
  assert.equal(drafts[0].price, 250);
  assert.equal(drafts[0].originalPrice, 590);
  assert.equal(drafts[0].universe, 'floor');
  assert.deepEqual(drafts[0].variants, ['Talla 25 MX', 'Talla 26 MX', 'Talla 27 MX']);

  // Page 2 Right -> Auto-detected Prada -> El Vault
  assert.equal(drafts[1].id, 'sku-pd099');
  assert.equal(drafts[1].imageId, 'img-p2-b');
  assert.equal(drafts[1].brand, 'Prada');
  assert.equal(drafts[1].universe, 'vault');
  assert.equal(drafts[1].price, 2490);

  // Page 3 -> Text-only list split into 2 apparel items (repeated logo filtered!)
  assert.equal(drafts[2].id, 'sku-r101');
  assert.equal(drafts[2].category, 'Ropa');
  assert.equal(drafts[2].price, 490);
  assert.equal(drafts[2].imageId, undefined);

  assert.equal(drafts[3].id, 'sku-r102');
  assert.equal(drafts[3].category, 'Ropa');
  assert.equal(drafts[3].price, 540);
});

test('extractCatalogFromPdfPages parses horizontal tabular price lists cleanly', () => {
  const pages: PdfPageLayout[] = [
    {
      pageNumber: 1,
      width: 600,
      height: 800,
      images: [],
      textTokens: [
        { str: 'Tenis Runner Gris', x: 40, y: 120, width: 120, height: 12, fontSize: 11 },
        { str: 'SKU 201', x: 240, y: 120, width: 60, height: 12, fontSize: 11 },
        { str: '$290 MXN', x: 380, y: 120, width: 60, height: 12, fontSize: 11 },
        { str: 'Gorra Negra Bordada', x: 40, y: 155, width: 130, height: 12, fontSize: 11 },
        { str: 'SKU 202', x: 240, y: 155, width: 60, height: 12, fontSize: 11 },
        { str: '$180 MXN', x: 380, y: 155, width: 60, height: 12, fontSize: 11 },
      ],
    },
  ];

  const { drafts } = extractCatalogFromPdfPages(pages, DEFAULTS);
  assert.equal(drafts.length, 2);
  assert.equal(drafts[0].id, 'sku-201');
  assert.equal(drafts[0].title, 'Tenis Runner Gris');
  assert.equal(drafts[0].price, 290);
  assert.equal(drafts[1].id, 'sku-202');
  assert.equal(drafts[1].title, 'Gorra Negra Bordada');
  assert.equal(drafts[1].category, 'Accesorios');
  assert.equal(drafts[1].price, 180);
});
