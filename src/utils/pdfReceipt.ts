import { jsPDF } from 'jspdf';
import { OrderRecord } from '../types/duality';
import { formatMXN } from './commerce';
import { LOGO_PATH } from './seo';
import { OWNER_WHATSAPP_DISPLAY } from './vaultAccess';

export interface PdfAssetsMap {
  logoDataUrl?: string;
  itemImages: Record<string, string>;
}

/**
 * Extracts a clean display SKU for any order line item.
 */
export function extractOrderItemSku(item: {
  sku?: string;
  productId: string;
  title: string;
}): string {
  if (item.sku && item.sku.trim()) {
    return item.sku.trim().toUpperCase();
  }
  const fromTitle = item.title.match(/SKU\s*[:#-]?\s*([A-Z0-9-]+)/i);
  if (fromTitle) {
    return fromTitle[1].toUpperCase();
  }
  const fromId = item.productId.match(/^sku-([a-z0-9-]+)$/i);
  if (fromId) {
    return fromId[1].toUpperCase();
  }
  return item.productId
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 8)
    .toUpperCase();
}

/**
 * Formats an item title without redundant SKU suffix or duplicated brand prefix.
 */
export function formatOrderItemTitle(item: {
  brand: string;
  title: string;
}): string {
  const cleanTitle = item.title
    .replace(/\s*·\s*SKU\s*[A-Z0-9-]+/i, '')
    .trim();
  const cleanBrand = item.brand.trim();

  if (
    !cleanBrand ||
    cleanBrand === 'Importaciones Ontario' ||
    cleanTitle.toLowerCase().startsWith(cleanBrand.toLowerCase())
  ) {
    return cleanTitle;
  }
  return `${cleanBrand} — ${cleanTitle}`;
}

/**
 * Formats variant / size label to fit the PDF column cleanly without mid-word cuts.
 */
export function formatOrderItemVariant(variant?: string): string {
  const raw = (variant || 'Estándar').trim();
  if (raw.length <= 24) {
    return raw;
  }
  const primarySegment = raw.split('·')[0].trim();
  if (primarySegment.length >= 6 && primarySegment.length <= 24) {
    return primarySegment;
  }
  const sliced = raw.slice(0, 24);
  const lastSpace = sliced.lastIndexOf(' ');
  const clean = (lastSpace >= 10 ? sliced.slice(0, lastSpace) : sliced)
    .replace(/[\s·\-–—,/]+$/g, '')
    .trim();
  return clean || 'Estándar';
}

/**
 * Formats a concise, customer-friendly product description for the PDF row.
 */
export function formatOrderItemDescription(item: {
  description?: string;
  universe?: 'floor' | 'vault';
  brand?: string;
}): string {
  const cleaned = (item.description || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) {
    return item.universe === 'vault'
      ? `Pieza exclusiva ${item.brand ?? 'de lujo'} con empaque y etiquetas originales.`
      : 'Artículo de importación directa Importaciones Ontario · Catálogo 2026.';
  }
  const maxLen = 165;
  if (cleaned.length <= maxLen) {
    return cleaned;
  }
  const sliced = cleaned.slice(0, maxLen);
  const lastPeriod = sliced.lastIndexOf('.');
  if (lastPeriod >= 70) {
    return sliced.slice(0, lastPeriod + 1).trim();
  }
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = (lastSpace >= 80 ? sliced.slice(0, lastSpace) : sliced)
    .replace(/\([^)]*$/, '')
    .replace(/[\s.,;:\-·]+$/g, '');
  return `${cut}…`;
}

/**
 * Loads an image URL in the browser and converts it to a square-cropped JPEG data URL
 * so PNG, JPG, and WebP assets embed reliably and crisply in jsPDF.
 */
async function loadSquareImageDataUrl(
  url: string,
  sizePx = 220
): Promise<string | undefined> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return undefined;
  }
  try {
    const response = await fetch(url);
    if (!response.ok) return undefined;
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);

    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image decode failed'));
        el.src = objectUrl;
      });

      const canvas = document.createElement('canvas');
      canvas.width = sizePx;
      canvas.height = sizePx;
      const ctx = canvas.getContext('2d');
      if (!ctx) return undefined;

      // Crisp white background so PNG transparency renders cleanly in JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, sizePx, sizePx);

      // Center square cover crop to prevent distortion
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      const side = Math.min(srcW, srcH);
      const sx = (srcW - side) / 2;
      const sy = (srcH - side) / 2;

      ctx.drawImage(img, sx, sy, side, side, 0, 0, sizePx, sizePx);
      return canvas.toDataURL('image/jpeg', 0.88);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    return undefined;
  }
}

/**
 * Preloads the store logo and all unique product photos for an order in parallel.
 */
export async function preloadOrderPdfAssets(
  order: OrderRecord
): Promise<PdfAssetsMap> {
  const uniqueUrls = Array.from(
    new Set(
      order.items
        .map((i) => i.image)
        .filter((u): u is string => Boolean(u && u.trim()))
    )
  );

  const [logoDataUrl, ...loadedItems] = await Promise.all([
    loadSquareImageDataUrl(LOGO_PATH, 200),
    ...uniqueUrls.map(async (url) => ({
      url,
      dataUrl: await loadSquareImageDataUrl(url, 220),
    })),
  ]);

  const itemImages: Record<string, string> = {};
  for (const entry of loadedItems) {
    if (entry.dataUrl) {
      itemImages[entry.url] = entry.dataUrl;
    }
  }

  return { logoDataUrl, itemImages };
}

function drawTableHeader(
  doc: jsPDF,
  margin: number,
  pageWidth: number,
  y: number
): void {
  const colArticleX = margin + 2;
  const colSkuX = margin + 84;
  const colVariantX = margin + 104;
  const colQtyX = margin + 143;
  const colAmountX = pageWidth - margin - 2;

  doc.setFillColor(49, 48, 48);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 9.5, 1.5, 1.5, 'F');

  doc.setTextColor(255, 224, 136);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('ARTÍCULO Y DESCRIPCIÓN', colArticleX, y + 6.2);
  doc.text('SKU', colSkuX, y + 6.2);
  doc.text('TALLA / OPCIÓN', colVariantX, y + 6.2);
  doc.text('CANT.', colQtyX, y + 6.2, { align: 'center' });
  doc.text('IMPORTE (MXN)', colAmountX, y + 6.2, { align: 'right' });
}

function drawFooter(
  doc: jsPDF,
  margin: number,
  pageWidth: number,
  whatsappDisplay: string
): void {
  const footerY = 272;
  doc.setFillColor(49, 48, 48);
  doc.roundedRect(margin, footerY, pageWidth - margin * 2, 16, 3, 3, 'F');
  doc.setTextColor(255, 224, 136);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `Enviar este PDF por WhatsApp al Agente de ventas: ${whatsappDisplay}`,
    pageWidth / 2,
    footerY + 6.8,
    { align: 'center' }
  );
  doc.setTextColor(243, 240, 239);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    'Importaciones Ontario · Confirmación de existencias, tallas y envío por WhatsApp oficial.',
    pageWidth / 2,
    footerY + 12.2,
    { align: 'center' }
  );
}

/**
 * Builds the jsPDF document for an Importaciones Ontario order note in MXN,
 * including product thumbnails, clear product descriptions, SKU pills, and branding.
 */
export function buildOrderPdfDoc(
  order: OrderRecord,
  assets?: PdfAssetsMap,
  whatsappDisplay: string = OWNER_WHATSAPP_DISPLAY
): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const totalPieces = order.items.reduce((sum, i) => sum + i.quantity, 0);

  // Brand Header Band
  doc.setFillColor(188, 0, 10);
  doc.rect(0, 0, pageWidth, 36, 'F');

  let brandTextX = margin;
  if (assets?.logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(margin, 8.5, 19, 19, 3, 3, 'F');
    doc.addImage(assets.logoDataUrl, 'JPEG', margin + 0.8, 9.3, 17.4, 17.4);
    brandTextX = margin + 23;
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('IMPORTACIONES ONTARIO', brandTextX, 16.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    'Nota de Pedido · Ropa, Calzado y Catálogo de Importación',
    brandTextX,
    24
  );

  doc.setTextColor(255, 224, 136);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`FOLIO: #${order.id}`, pageWidth - margin, 14.5, { align: 'right' });

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Fecha: ${order.date}`, pageWidth - margin, 21.5, {
    align: 'right',
  });
  doc.setFontSize(8.5);
  doc.text(
    `Artículos: ${totalPieces} ${totalPieces === 1 ? 'pieza' : 'piezas'}`,
    pageWidth - margin,
    27.5,
    { align: 'right' }
  );

  let y = 44;

  // Customer Info Box with left crimson accent bar
  doc.setFillColor(246, 243, 242);
  doc.roundedRect(margin, y, contentWidth, 27, 3, 3, 'F');
  doc.setFillColor(188, 0, 10);
  doc.roundedRect(margin, y, 2.2, 27, 1, 1, 'F');

  doc.setTextColor(188, 0, 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('DATOS DEL CLIENTE Y ENTREGA', margin + 6, y + 6.8);

  doc.setTextColor(28, 27, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(`Cliente: `, margin + 6, y + 13.5);
  doc.setFont('helvetica', 'normal');
  doc.text(order.customerName.slice(0, 40), margin + 21, y + 13.5);

  doc.setFont('helvetica', 'bold');
  doc.text(`Entrega: `, margin + 6, y + 19.8);
  doc.setFont('helvetica', 'normal');
  const addressLines = doc.splitTextToSize(order.shippingAddress, 92) as string[];
  doc.text(addressLines.slice(0, 2), margin + 21, y + 19.8);

  const rightInfoX = margin + 114;
  if (order.customerPhone?.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.text('WhatsApp Cliente:', rightInfoX, y + 13.5);
    doc.setFont('helvetica', 'normal');
    doc.text(order.customerPhone.slice(0, 20), rightInfoX + 33, y + 13.5);

    doc.setFont('helvetica', 'bold');
    doc.text('Agente de ventas:', rightInfoX, y + 19.8);
    doc.setFont('helvetica', 'normal');
    doc.text(whatsappDisplay, rightInfoX + 33, y + 19.8);
  } else {
    doc.setFont('helvetica', 'bold');
    doc.text('Agente de ventas:', rightInfoX, y + 13.5);
    doc.setFont('helvetica', 'normal');
    doc.text(whatsappDisplay, rightInfoX + 33, y + 13.5);
  }

  y += 34;

  // Table Header: ARTÍCULO Y DESCRIPCIÓN | SKU | TALLA / OPCIÓN | CANT. | IMPORTE (MXN)
  drawTableHeader(doc, margin, pageWidth, y);
  y += 12;

  const thumbSize = 18;
  const thumbX = margin + 2;
  const textX = margin + 23;
  const textMaxW = 58;
  const colSkuX = margin + 84;
  const colVariantX = margin + 104;
  const variantMaxW = 33;
  const colQtyX = margin + 143;
  const colAmountX = pageWidth - margin - 2;

  // Table Rows with product photos & full descriptions
  for (const item of order.items) {
    const skuText = extractOrderItemSku(item);
    const displayTitle = formatOrderItemTitle(item);
    const displayDesc = formatOrderItemDescription(item);
    const displayVariant = formatOrderItemVariant(item.variant);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    const titleLines = (
      doc.splitTextToSize(displayTitle, textMaxW) as string[]
    ).slice(0, 2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const descLines = (
      doc.splitTextToSize(displayDesc, textMaxW) as string[]
    ).slice(0, 4);

    doc.setFontSize(8.2);
    const variantLines = (
      doc.splitTextToSize(displayVariant, variantMaxW) as string[]
    ).slice(0, 2);

    const textBlockHeight =
      titleLines.length * 4.0 + 1.2 + descLines.length * 3.3;
    const rowHeight = Math.max(thumbSize + 5, textBlockHeight + 5);

    if (y + rowHeight > 258) {
      drawFooter(doc, margin, pageWidth, whatsappDisplay);
      doc.addPage();
      y = 16;
      drawTableHeader(doc, margin, pageWidth, y);
      y += 12;
    }

    const rowTop = y;

    // Product Thumbnail Box
    const imgDataUrl = item.image ? assets?.itemImages[item.image] : undefined;
    doc.setFillColor(250, 248, 247);
    doc.setDrawColor(224, 218, 216);
    doc.roundedRect(thumbX, rowTop, thumbSize, thumbSize, 2, 2, 'FD');

    if (imgDataUrl) {
      doc.addImage(
        imgDataUrl,
        'JPEG',
        thumbX + 0.6,
        rowTop + 0.6,
        thumbSize - 1.2,
        thumbSize - 1.2
      );
    } else {
      doc.setTextColor(140, 128, 124);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.text(skuText.slice(0, 8), thumbX + thumbSize / 2, rowTop + 10, {
        align: 'center',
      });
    }

    // Article Title + Description
    doc.setTextColor(28, 27, 27);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(titleLines, textX, rowTop + 4);

    const descStartY = rowTop + 4 + titleLines.length * 4.0 + 0.6;
    doc.setTextColor(96, 86, 83);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(descLines, textX, descStartY, { lineHeightFactor: 1.25 });

    // SKU Pill Badge
    const skuDisplay = skuText.slice(0, 9);
    doc.setFillColor(253, 240, 240);
    doc.setDrawColor(242, 204, 206);
    doc.roundedRect(colSkuX - 1.5, rowTop + 0.5, 18.5, 6.2, 1.5, 1.5, 'FD');
    doc.setTextColor(188, 0, 10);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(skuDisplay, colSkuX + 7.75, rowTop + 4.7, { align: 'center' });

    // Variant / Size
    doc.setTextColor(45, 42, 41);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.text(variantLines, colVariantX, rowTop + 4.5);

    // Quantity (+ bonus gift pill if earned)
    doc.setTextColor(28, 27, 27);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(String(item.quantity), colQtyX, rowTop + 4.8, { align: 'center' });
    if (item.giftQty && item.giftQty > 0) {
      doc.setTextColor(22, 121, 74);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(`+${item.giftQty} regalo`, colQtyX, rowTop + 9.2, {
        align: 'center',
      });
    }

    // Line Total + Unit Price Clarity
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(formatMXN(item.price * item.quantity), colAmountX, rowTop + 4.8, {
      align: 'right',
    });
    doc.setTextColor(122, 110, 106);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.text(`${formatMXN(item.price)} c/u`, colAmountX, rowTop + 9.2, {
      align: 'right',
    });

    // Subtle row separator
    doc.setDrawColor(232, 227, 225);
    doc.line(
      margin,
      rowTop + rowHeight - 1.5,
      pageWidth - margin,
      rowTop + rowHeight - 1.5
    );
    y += rowHeight + 1.5;
  }

  y += 3;

  // Ensure summary section fits cleanly above footer
  const extraLines =
    (order.discount > 0 ? 1 : 0) +
    ((order.quantityDiscount ?? 0) > 0 ? 1 : 0) +
    ((order.globalGiftQty ?? 0) > 0 ? 1 : 0);
  const summaryBoxHeight = 30 + extraLines * 6;
  if (y + summaryBoxHeight > 264) {
    drawFooter(doc, margin, pageWidth, whatsappDisplay);
    doc.addPage();
    y = 20;
  }

  // Left: Customer Clarity Card ("Cómo confirmar tu pedido")
  const infoBoxWidth = 98;
  doc.setFillColor(250, 248, 247);
  doc.setDrawColor(232, 227, 225);
  doc.roundedRect(margin, y, infoBoxWidth, summaryBoxHeight, 3, 3, 'FD');

  doc.setTextColor(28, 27, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('¿CÓMO CONFIRMAR TU PEDIDO?', margin + 4.5, y + 6.5);

  doc.setTextColor(93, 83, 80);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.text(
    `1. Adjunta y envía este PDF al WhatsApp ${whatsappDisplay}.`,
    margin + 4.5,
    y + 12.5
  );
  doc.text(
    '2. Tu Agente de ventas verificará existencias por SKU y talla.',
    margin + 4.5,
    y + 17.8
  );
  doc.text(
    '3. Recibirás confirmación final y guía de envío a todo México.',
    margin + 4.5,
    y + 23.1
  );

  // Right: Totals Summary Box
  const summaryWidth = 78;
  const summaryX = pageWidth - margin - summaryWidth;
  doc.setFillColor(246, 243, 242);
  doc.roundedRect(summaryX, y, summaryWidth, summaryBoxHeight, 3, 3, 'F');

  let sy = y + 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(93, 63, 59);
  doc.text('Subtotal:', summaryX + 4.5, sy);
  doc.text(formatMXN(order.subtotal), pageWidth - margin - 4.5, sy, {
    align: 'right',
  });

  if (order.quantityDiscount && order.quantityDiscount > 0) {
    sy += 6;
    doc.setTextColor(188, 0, 10);
    doc.text('Desc. volumen:', summaryX + 4.5, sy);
    doc.text(
      `-${formatMXN(order.quantityDiscount)}`,
      pageWidth - margin - 4.5,
      sy,
      { align: 'right' }
    );
  }

  if (order.discount > 0) {
    sy += 6;
    doc.setTextColor(188, 0, 10);
    doc.text(
      `Cupón (${order.couponCode ?? 'DESC'}):`,
      summaryX + 4.5,
      sy
    );
    doc.text(`-${formatMXN(order.discount)}`, pageWidth - margin - 4.5, sy, {
      align: 'right',
    });
  }

  if (order.globalGiftQty && order.globalGiftQty > 0) {
    sy += 6;
    doc.setTextColor(22, 121, 74);
    doc.setFont('helvetica', 'bold');
    doc.text('Regalo volumen:', summaryX + 4.5, sy);
    doc.text(
      `+${order.globalGiftQty} pza${order.globalGiftQty === 1 ? '' : 's'} gratis`,
      pageWidth - margin - 4.5,
      sy,
      { align: 'right' }
    );
    doc.setFont('helvetica', 'normal');
  }

  sy += 5.5;
  doc.setDrawColor(218, 211, 209);
  doc.line(summaryX + 4.5, sy, pageWidth - margin - 4.5, sy);

  sy += 6.2;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(28, 27, 27);
  doc.text('TOTAL:', summaryX + 4.5, sy);
  doc.setTextColor(188, 0, 10);
  doc.text(formatMXN(order.total), pageWidth - margin - 4.5, sy, {
    align: 'right',
  });

  // Footer WhatsApp Instructions
  drawFooter(doc, margin, pageWidth, whatsappDisplay);

  return doc;
}

/**
 * Preloads real product thumbnails and store logo, generates the formatted PDF
 * order note for Importaciones Ontario in MXN, and triggers an immediate download
 * so the customer can attach it to WhatsApp.
 */
export async function generateOrderPdf(
  order: OrderRecord,
  whatsappDisplay: string = OWNER_WHATSAPP_DISPLAY
): Promise<Blob> {
  const assets = await preloadOrderPdfAssets(order);
  const doc = buildOrderPdfDoc(order, assets, whatsappDisplay);
  const blob = doc.output('blob');
  doc.save(order.pdfFilename);
  return blob;
}
