import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderPdfDoc,
  extractOrderItemSku,
  formatOrderItemDescription,
  formatOrderItemTitle,
  formatOrderItemVariant,
} from './pdfReceipt';
import { OrderRecord } from '../types/duality';

// Minimal valid 1x1 white JPEG base64 for embedding verification in Node tests
const TINY_JPEG_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

test('extractOrderItemSku resolves explicit SKU, title SKU, and id SKU cleanly', () => {
  assert.equal(
    extractOrderItemSku({ sku: 'cd001', productId: 'sku-cd001', title: 'Dior' }),
    'CD001'
  );
  assert.equal(
    extractOrderItemSku({
      productId: 'sku-004',
      title: 'Tenis Económicos · SKU 004',
    }),
    '004'
  );
  assert.equal(
    extractOrderItemSku({
      productId: 'sku-pd012',
      title: 'Bolso Prada',
    }),
    'PD012'
  );
});

test('formatOrderItemTitle, formatOrderItemVariant, and formatOrderItemDescription format cleanly', () => {
  assert.equal(
    formatOrderItemTitle({
      brand: 'Christian Dior',
      title: 'Christian Dior · SKU CD001',
    }),
    'Christian Dior'
  );
  assert.equal(
    formatOrderItemTitle({
      brand: 'Importaciones Ontario',
      title: 'Tenis Económicos · SKU 001',
    }),
    'Tenis Económicos'
  );
  assert.equal(
    formatOrderItemTitle({
      brand: 'Prada',
      title: 'Bolso Milano · SKU PD001',
    }),
    'Prada — Bolso Milano'
  );
  assert.equal(
    formatOrderItemVariant('Empaque Original · Caja'),
    'Empaque Original · Caja'
  );
  assert.equal(
    formatOrderItemVariant('Empaque Original · Certificado de autenticidad'),
    'Empaque Original'
  );
  assert.equal(
    formatOrderItemDescription({
      description: '  Tenis nuevos de importación directa.  ',
    }),
    'Tenis nuevos de importación directa.'
  );
  const longDesc =
    'Artículo exclusivo Christian Dior (SKU CD001) a precio de fábrica. Incluye empaque y etiquetas originales. Sin mínimo al pedir 12 pares de tenis; de lo contrario, orden mínima de 2 piezas de lujo.';
  const trimmed = formatOrderItemDescription({ description: longDesc });
  assert.ok(trimmed.length <= 166);
  assert.ok(trimmed.endsWith('.') || trimmed.endsWith('…'));
  assert.ok(!trimmed.includes('(12…'));
});

test('buildOrderPdfDoc includes product descriptions, embedded images, SKU column, and Agente de ventas', () => {
  const sampleOrder: OrderRecord = {
    id: 'ONT-2026-9999',
    date: '02 dic 2026',
    customerName: 'Sofía Hernández',
    customerPhone: '4651998877',
    shippingAddress: 'Av. López Mateos 100, Aguascalientes',
    items: [
      {
        productId: 'sku-001',
        sku: '001',
        title: 'Tenis Económicos · SKU 001',
        brand: 'Importaciones Ontario',
        description:
          'Calzado nuevo de importación directa (SKU 001). Todos los tenis de la Sección Económica a $250 MXN el par.',
        image: '/src/assets/images/ontario/sku_001.png',
        universe: 'floor',
        price: 250,
        quantity: 2,
        variant: 'Talla 7 (27 MX)',
      },
      {
        productId: 'sku-cd001',
        sku: 'CD001',
        title: 'Christian Dior · SKU CD001',
        brand: 'Christian Dior',
        description:
          'Artículo exclusivo Christian Dior con empaque y etiquetas originales.',
        image: '/src/assets/images/ontario/sku_cd001.jpg',
        universe: 'vault',
        price: 2690,
        quantity: 1,
        variant: 'Empaque Original · Caja',
      },
    ],
    subtotal: 3190,
    discount: 0,
    shipping: 0,
    total: 3190,
    pdfFilename: 'Pedido-Importaciones-Ontario-ONT-2026-9999.pdf',
  };

  const doc = buildOrderPdfDoc(sampleOrder, {
    logoDataUrl: TINY_JPEG_DATA_URL,
    itemImages: {
      '/src/assets/images/ontario/sku_001.png': TINY_JPEG_DATA_URL,
      '/src/assets/images/ontario/sku_cd001.jpg': TINY_JPEG_DATA_URL,
    },
  });
  const rawPdf = doc.output('datauristring');
  const decoded = Buffer.from(rawPdf.split(',')[1], 'base64').toString('latin1');

  assert.ok(decoded.includes('SKU'), 'PDF should include SKU column header');
  assert.ok(decoded.includes('CD001'), 'PDF should include luxury item SKU');
  assert.ok(decoded.includes('001'), 'PDF should include sneaker SKU');
  assert.ok(
    decoded.includes('Calzado nuevo de'),
    'PDF should include sneaker product description'
  );
  assert.ok(
    decoded.includes('empaque') && decoded.includes('etiquetas'),
    'PDF should include luxury product description'
  );
  assert.ok(
    decoded.includes('/Subtype /Image'),
    'PDF should embed product and logo image XObjects'
  );
  assert.ok(
    decoded.includes('Agente de ventas'),
    'PDF footer should say Agente de ventas'
  );
  assert.ok(
    !decoded.toLowerCase().includes('due'),
    'PDF should not contain dueño'
  );
  assert.ok(
    !decoded.includes('Christian Dior — Christian Dior'),
    'PDF should not duplicate brand name'
  );
});
