import { Universe } from '../types/duality';

export interface PdfTextToken {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
}

export interface PdfImageBox {
  id: string;
  objName?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  pixelWidth: number;
  pixelHeight: number;
}

export interface PdfPageLayout {
  pageNumber: number;
  width: number;
  height: number;
  textTokens: PdfTextToken[];
  images: PdfImageBox[];
}

export interface PdfParserDefaults {
  defaultUniverse: Universe;
  defaultCategory: string;
  defaultFootwearCategory: string;
  defaultBrand: string;
  defaultPrice?: number;
  defaultVariants: string[];
}

export interface ExtractedPdfProductDraft {
  tempId: string;
  pageNumber: number;
  id: string;
  skuLabel: string;
  title: string;
  brand: string;
  subtitle: string;
  category: string;
  universe: Universe;
  price: number;
  originalPrice?: number;
  badgeText: string;
  description: string;
  variants: string[];
  placement: ('flash-grid' | 'discovery' | 'combo' | 'boutique')[];
  imageId?: string;
  confidence: 'high' | 'medium' | 'low';
  rawSnippet: string;
}

interface TextLine {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  maxFontSize: number;
}

const LUXURY_BRANDS: { pattern: RegExp; canonical: string }[] = [
  { pattern: /\bchristian\s+dior\b/i, canonical: 'Christian Dior' },
  { pattern: /\bdior\b/i, canonical: 'Christian Dior' },
  { pattern: /\bprada\b/i, canonical: 'Prada' },
  { pattern: /\blouis\s+vuitton\b/i, canonical: 'Louis Vuitton' },
  { pattern: /\bgucci\b/i, canonical: 'Gucci' },
  { pattern: /\bbalenciaga\b/i, canonical: 'Balenciaga' },
  { pattern: /\bchanel\b/i, canonical: 'Chanel' },
  { pattern: /\bherm[eè]s\b/i, canonical: 'Hermès' },
  { pattern: /\bfendi\b/i, canonical: 'Fendi' },
  { pattern: /\bsaint\s+laurent\b|\bysl\b/i, canonical: 'Saint Laurent' },
  { pattern: /\bversace\b/i, canonical: 'Versace' },
  { pattern: /\bburberry\b/i, canonical: 'Burberry' },
  { pattern: /\bceline\b/i, canonical: 'Celine' },
  { pattern: /\bbottega\s+veneta\b/i, canonical: 'Bottega Veneta' },
  { pattern: /\bdolce\s*&\s*gabbana\b/i, canonical: 'Dolce & Gabbana' },
  { pattern: /\bcartier\b/i, canonical: 'Cartier' },
  { pattern: /\brolex\b/i, canonical: 'Rolex' },
];

const NOISE_LINE_RE =
  /^(p[aá]gina\s+\d+(\s+de\s+\d+)?|\d+\s*\/\s*\d+|whatsapp\s*[:\-]?\s*[\d\s+\-()]+|cat[aá]logo\s+\d{4}|importaciones\s+ontario|env[ií]os\s+a\s+todo\s+m[eé]xico|precios\s+en\s+mxn|todos\s+los\s+derechos)$/i;

export function sanitizeSkuSlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Groups PDF text tokens into reading-order visual lines.
 */
export function groupTokensIntoLines(tokens: PdfTextToken[]): TextLine[] {
  const cleaned = tokens
    .map((t) => ({ ...t, str: t.str.replace(/\s+/g, ' ').trim() }))
    .filter((t) => t.str.length > 0);

  if (cleaned.length === 0) return [];

  // Sort roughly top-to-bottom then left-to-right
  const sorted = [...cleaned].sort((a, b) => {
    const tol = Math.max(4, Math.min(a.height, b.height) * 0.55);
    if (Math.abs(a.y - b.y) > tol) return a.y - b.y;
    return a.x - b.x;
  });

  const rows: PdfTextToken[][] = [];
  for (const token of sorted) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow) {
      rows.push([token]);
      continue;
    }
    const refY = lastRow[0].y;
    const refH = Math.max(8, lastRow[0].height || lastRow[0].fontSize || 10);
    if (Math.abs(token.y - refY) <= refH * 0.6) {
      lastRow.push(token);
    } else {
      rows.push([token]);
    }
  }

  const segments: PdfTextToken[][] = [];
  for (const row of rows) {
    const ordered = [...row].sort((a, b) => a.x - b.x);
    let currentSeg: PdfTextToken[] = [ordered[0]];
    for (let i = 1; i < ordered.length; i++) {
      const prev = ordered[i - 1];
      const cur = ordered[i];
      const gap = cur.x - (prev.x + prev.width);
      const colBreakThreshold = Math.max(
        24,
        Math.max(prev.fontSize || 10, cur.fontSize || 10) * 2.2
      );
      if (gap > colBreakThreshold) {
        segments.push(currentSeg);
        currentSeg = [cur];
      } else {
        currentSeg.push(cur);
      }
    }
    segments.push(currentSeg);
  }

  return segments
    .map((ordered) => {
      let text = '';
      for (let i = 0; i < ordered.length; i++) {
        const cur = ordered[i];
        if (i > 0) {
          const prev = ordered[i - 1];
          const gap = cur.x - (prev.x + prev.width);
          if (gap > 1.2 || (!text.endsWith(' ') && !cur.str.startsWith(' '))) {
            text += ' ';
          }
        }
        text += cur.str;
      }
      const minX = Math.min(...ordered.map((t) => t.x));
      const maxX = Math.max(...ordered.map((t) => t.x + t.width));
      const avgY =
        ordered.reduce((sum, t) => sum + t.y, 0) / ordered.length;
      const maxH = Math.max(...ordered.map((t) => t.height || t.fontSize || 10));
      const maxFontSize = Math.max(
        ...ordered.map((t) => t.fontSize || t.height || 10)
      );
      return {
        text: text.replace(/\s+/g, ' ').trim(),
        x: minX,
        y: avgY,
        width: Math.max(0, maxX - minX),
        height: maxH,
        maxFontSize,
      };
    })
    .filter((l) => l.text.length > 0 && !NOISE_LINE_RE.test(l.text));
}

/**
 * Extracts SKU code from a block of text.
 */
export function extractSkuFromText(text: string): {
  rawCode: string;
  id: string;
  badgeText: string;
} | null {
  const labeled = text.match(
    /(?:SKU|C[ÓO]DIGO|COD\.?|MODELO|MOD\.?|REF\.?|CLAVE|ART\.?)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9\-_]{1,20})/i
  );
  if (labeled?.[1]) {
    const code = labeled[1].trim().toUpperCase();
    const slug = sanitizeSkuSlug(code);
    if (slug) {
      const id = slug.startsWith('sku-') ? slug : `sku-${slug}`;
      return {
        rawCode: code,
        id,
        badgeText: code.startsWith('SKU') ? code : `SKU ${code}`,
      };
    }
  }

  const ontarioCode = text.match(/\b((?:CD|PD|LV|GG|CH|ON)\d{2,5})\b/i);
  if (ontarioCode?.[1]) {
    const code = ontarioCode[1].toUpperCase();
    return {
      rawCode: code,
      id: `sku-${code.toLowerCase()}`,
      badgeText: `SKU ${code}`,
    };
  }

  const hashCode = text.match(/(?:^|\s)#([A-Z0-9]{2,12})\b/i);
  if (hashCode?.[1]) {
    const code = hashCode[1].toUpperCase();
    return {
      rawCode: code,
      id: `sku-${sanitizeSkuSlug(code)}`,
      badgeText: `SKU ${code}`,
    };
  }

  return null;
}

/**
 * Extracts price and optional original (crossed-out / before) price in MXN.
 */
export function extractPricesFromText(text: string): {
  price?: number;
  originalPrice?: number;
} {
  // Check explicit "Antes $X ... Ahora/Oferta $Y" or "De $X a $Y"
  const beforeAfter = text.match(
    /(?:antes|normal|lista|de)\s*[:\-]?\s*\$?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:mxn)?\s*(?:[\/\-→a]|ahora|oferta|hoy|en)\s*[:\-]?\s*\$?\s*([\d,]+(?:\.\d{1,2})?)/i
  );
  if (beforeAfter) {
    const a = Number(beforeAfter[1].replace(/,/g, ''));
    const b = Number(beforeAfter[2].replace(/,/g, ''));
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
      if (a > b) return { price: b, originalPrice: a };
      if (b > a) return { price: a, originalPrice: b };
      return { price: b };
    }
  }

  const found: number[] = [];
  const priceRe =
    /(?:\$\s*([\d]{1,3}(?:,\d{3})+|\d{2,6})(?:\.(\d{1,2}))?|(?:precio|mxn|c\/u|p\/u)\s*[:\-]?\s*\$?\s*([\d]{1,3}(?:,\d{3})+|\d{2,6})(?:\.(\d{1,2}))?|([\d]{1,3}(?:,\d{3})+|\d{2,6})(?:\.(\d{1,2}))?\s*(?:mxn|pesos))/gi;

  let m: RegExpExecArray | null;
  while ((m = priceRe.exec(text)) !== null) {
    const intPart = m[1] ?? m[3] ?? m[5];
    const decPart = m[2] ?? m[4] ?? m[6];
    if (!intPart) continue;
    const rawNum = Number(
      `${intPart.replace(/,/g, '')}${decPart ? `.${decPart}` : ''}`
    );
    if (Number.isFinite(rawNum) && rawNum >= 20 && rawNum <= 250000) {
      // Avoid accidental years like 2025/2026 unless preceded by $
      const isYearLike =
        (rawNum === 2024 || rawNum === 2025 || rawNum === 2026 || rawNum === 2027) &&
        !m[0].includes('$');
      if (!isYearLike) {
        found.push(rawNum);
      }
    }
  }

  const unique = Array.from(new Set(found));
  if (unique.length === 0) return {};
  if (unique.length === 1) return { price: unique[0] };

  // Two or more prices: smallest is active sale price, largest is original price
  const sorted = [...unique].sort((a, b) => a - b);
  return {
    price: sorted[0],
    originalPrice: sorted[sorted.length - 1] > sorted[0] ? sorted[sorted.length - 1] : undefined,
  };
}

/**
 * Extracts sizes / colors / variants from catalog text.
 */
export function extractVariantsFromText(text: string): string[] {
  const variants: string[] = [];

  // 1. Numeric size ranges like "Tallas 25-29", "25 al 29 MX", "Talla 6 a 10"
  const rangeMatch = text.match(
    /(?:tallas?|corrida|numeraci[óo]n|n[úu]meros?)\s*[:\-]?\s*(\d{1,2}(?:\.5)?)\s*(?:-|a|al|–|—)\s*(\d{1,2}(?:\.5)?)/i
  );
  if (rangeMatch) {
    const start = Number(rangeMatch[1]);
    const end = Number(rangeMatch[2]);
    if (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start &&
      end - start <= 12
    ) {
      for (let n = Math.floor(start); n <= Math.floor(end); n++) {
        if (n >= 22 && n <= 32) {
          variants.push(`Talla ${n} MX`);
        } else if (n >= 3 && n <= 13) {
          variants.push(`Talla ${n} (${n + 20} MX)`);
        } else {
          variants.push(`Talla ${n}`);
        }
      }
    }
  }

  // 2. Explicit comma/slash lists after Talla(s)/Colores
  if (variants.length === 0) {
    const listMatch = text.match(
      /(?:tallas?|corrida|numeraci[óo]n|colores?|variantes?)\s*[:\-]\s*([^\n|•]{2,70})/i
    );
    if (listMatch?.[1]) {
      const cleaned = listMatch[1]
        .replace(/(?:\$|mxn|precio|sku).*$/i, '')
        .trim();
      const parts = cleaned
        .split(/[,\/·]+|\s+y\s+/i)
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.length <= 24);
      if (parts.length > 0) {
        variants.push(...parts);
      }
    }
  }

  // 3. Letter sizes like "S, M, L, XL" or "CH / M / G / XG"
  if (variants.length === 0) {
    const letterList = text.match(
      /\b((?:XXS|XS|S|M|L|XL|XXL|CH|G|XG|EG)(?:\s*[,\/\-]\s*(?:XXS|XS|S|M|L|XL|XXL|CH|G|XG|EG)){1,5})\b/i
    );
    if (letterList?.[1]) {
      const parts = letterList[1]
        .split(/[,\/\-]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
      variants.push(...parts);
    }
  }

  return Array.from(new Set(variants));
}

/**
 * Infers brand and universe ('vault' for recognized luxury houses, else default).
 */
export function inferBrandAndUniverse(
  text: string,
  defaults: PdfParserDefaults
): { brand: string; universe: Universe } {
  for (const entry of LUXURY_BRANDS) {
    if (entry.pattern.test(text)) {
      return { brand: entry.canonical, universe: 'vault' };
    }
  }
  return {
    brand: defaults.defaultBrand || 'Importaciones Ontario',
    universe: defaults.defaultUniverse,
  };
}

/**
 * Infers category from keywords or falls back to batch default.
 */
export function inferCategory(
  text: string,
  universe: Universe,
  defaults: PdfParserDefaults
): string {
  if (universe === 'vault') {
    if (/\b(?:tenis|sneaker|zapato|mocas[íi]n|bota|calzado)\b/i.test(text)) {
      return 'Calzado de Lujo';
    }
    if (/\b(?:reloj|watch|lentes|gafas|cintur[óo]n|joyer[íi]a)\b/i.test(text)) {
      return 'Accesorios de Lujo';
    }
    return 'Bolsos y Lujo';
  }

  if (
    /\b(?:tenis|calzado|zapato|zapatilla|sneaker|bota|bot[íi]n|sandalia|chancla|running|deportivo)\b/i.test(
      text
    )
  ) {
    return defaults.defaultFootwearCategory || defaults.defaultCategory || 'Calzado';
  }
  if (
    /\b(?:sudadera|hoodie|playera|camiseta|camisa|chamarra|chaqueta|pantal[óo]n|jeans|cargo|short|vestido|blusa|ropa|conjunto)\b/i.test(
      text
    )
  ) {
    return 'Ropa';
  }
  if (/\b(?:bolso|bolsa|cartera|mochila|bandolera|tote)\b/i.test(text)) {
    return 'Bolsos y Accesorios';
  }
  if (/\b(?:gorra|lentes|reloj|cintur[óo]n|accesorio|perfume|mochila)\b/i.test(text)) {
    return 'Accesorios';
  }

  return defaults.defaultCategory || 'Calzado';
}

function isPureMetaLine(line: string): boolean {
  const stripped = line
    .replace(/(?:SKU|C[ÓO]DIGO|COD\.?|MODELO|REF\.?)\s*[:#\-]?\s*[A-Z0-9\-_]+/gi, '')
    .replace(/(?:antes|ahora|oferta|precio|de|a)?\s*\$?\s*[\d,]+(?:\.\d{1,2})?\s*(?:mxn|pesos)?/gi, '')
    .replace(/(?:tallas?|colores?|corrida|numeraci[óo]n)\s*[:\-]?.*$/gi, '')
    .replace(/[\s·\-–—:|/,#]+/g, '')
    .trim();
  return stripped.length < 3;
}

/**
 * Parses a single product block of text lines + optional matched image into an editable draft.
 */
export function parseProductLines(
  lines: TextLine[],
  opts: {
    pageNumber: number;
    seqIndex: number;
    imageId?: string;
    defaults: PdfParserDefaults;
    globalFallbackPrice?: number;
  }
): ExtractedPdfProductDraft {
  const fullText = lines.map((l) => l.text).join('\n');
  const sku = extractSkuFromText(fullText);
  const prices = extractPricesFromText(fullText);
  const variants = extractVariantsFromText(fullText);
  const { brand, universe } = inferBrandAndUniverse(fullText, opts.defaults);
  const category = inferCategory(fullText, universe, opts.defaults);

  // Title: prefer largest font descriptive line; fallback to first non-meta line
  const candidateTitleLines = lines.filter((l) => !isPureMetaLine(l.text));
  let titleLine: TextLine | undefined;
  if (candidateTitleLines.length > 0) {
    const maxFont = Math.max(...candidateTitleLines.map((l) => l.maxFontSize));
    titleLine =
      candidateTitleLines.find((l) => l.maxFontSize >= maxFont - 0.5) ??
      candidateTitleLines[0];
  }

  let title = titleLine
    ? titleLine.text
        .replace(/\$\s*[\d,]+(?:\.\d{1,2})?(?:\s*MXN)?/gi, '')
        .replace(/\s{2,}/g, ' ')
        .replace(/[\s·\-–—:|]+$/g, '')
        .trim()
    : '';

  if (!title) {
    title = sku
      ? `${universe === 'vault' ? brand : category} · ${sku.badgeText}`
      : `${universe === 'vault' ? brand : category} · Pág. ${opts.pageNumber} #${opts.seqIndex}`;
  }

  // Description: join remaining descriptive lines
  const descLines = candidateTitleLines
    .filter((l) => l !== titleLine)
    .map((l) => l.text.trim())
    .filter((t) => t.length > 3);
  const description = descLines.join(' · ').slice(0, 320);

  const resolvedPrice =
    prices.price ?? opts.defaults.defaultPrice ?? opts.globalFallbackPrice ?? 0;

  const fallbackSlug = sanitizeSkuSlug(
    `pdf-p${opts.pageNumber}-${opts.seqIndex}-${title.slice(0, 18)}`
  );
  const id = sku?.id || fallbackSlug || `pdf-p${opts.pageNumber}-${opts.seqIndex}`;
  const skuLabel = sku?.rawCode || id.toUpperCase();
  const badgeText = sku?.badgeText || (universe === 'vault' ? brand.toUpperCase() : '');

  const hasSkuOrTitle = Boolean(sku || candidateTitleLines.length > 0);
  const hasPrice = resolvedPrice > 0;
  const confidence: 'high' | 'medium' | 'low' =
    hasSkuOrTitle && hasPrice && opts.imageId
      ? 'high'
      : hasPrice || (hasSkuOrTitle && opts.imageId)
      ? 'medium'
      : 'low';

  return {
    tempId: `draft-${opts.pageNumber}-${opts.seqIndex}-${id}`,
    pageNumber: opts.pageNumber,
    id,
    skuLabel,
    title: title.slice(0, 140),
    brand,
    subtitle: `Importado PDF · Pág. ${opts.pageNumber}`,
    category,
    universe,
    price: resolvedPrice,
    originalPrice: prices.originalPrice,
    badgeText,
    description,
    variants:
      variants.length > 0
        ? variants
        : opts.defaults.defaultVariants.length > 0
        ? [...opts.defaults.defaultVariants]
        : [],
    placement: universe === 'vault' ? ['boutique'] : ['discovery'],
    imageId: opts.imageId,
    confidence,
    rawSnippet: fullText.slice(0, 260),
  };
}

/**
 * Filters out tiny decorative icons, full-page background images, and repeated header/footer logos.
 */
export function filterProductImagesAcrossPages(
  pages: PdfPageLayout[]
): Map<number, PdfImageBox[]> {
  const result = new Map<number, PdfImageBox[]>();
  const pageCount = pages.length;

  // Count signature occurrences across distinct pages to spot repeated watermarks/logos
  const signaturePageHits = new Map<string, Set<number>>();
  for (const page of pages) {
    for (const img of page.images) {
      const sig = `${Math.round(img.pixelWidth / 4)}x${Math.round(img.pixelHeight / 4)}@${Math.round(img.x / 12)},${Math.round(img.y / 12)}`;
      if (!signaturePageHits.has(sig)) signaturePageHits.set(sig, new Set());
      signaturePageHits.get(sig)!.add(page.pageNumber);
    }
  }

  for (const page of pages) {
    const pageArea = Math.max(1, page.width * page.height);
    const kept = page.images.filter((img) => {
      if (img.pixelWidth < 60 || img.pixelHeight < 60) return false;
      if (img.width < 28 || img.height < 28) return false;

      // Drop full-bleed background wallpaper images
      const imgArea = img.width * img.height;
      if (imgArea / pageArea > 0.86 && page.images.length > 1) return false;

      // Drop small header/footer logos repeated on >= 60% of pages (when 3+ pages)
      if (pageCount >= 3) {
        const sig = `${Math.round(img.pixelWidth / 4)}x${Math.round(img.pixelHeight / 4)}@${Math.round(img.x / 12)},${Math.round(img.y / 12)}`;
        const hits = signaturePageHits.get(sig)?.size ?? 0;
        const isSmallLogo = img.width < page.width * 0.28 && img.height < page.height * 0.18;
        if (isSmallLogo && hits / pageCount >= 0.6) {
          return false;
        }
      }
      return true;
    });

    // Deduplicate overlapping images at nearly identical coordinates (keep highest resolution)
    const deduped: PdfImageBox[] = [];
    for (const img of kept) {
      const existingIdx = deduped.findIndex(
        (d) =>
          Math.abs(d.x - img.x) < 12 &&
          Math.abs(d.y - img.y) < 12 &&
          Math.abs(d.width - img.width) < 18 &&
          Math.abs(d.height - img.height) < 18
      );
      if (existingIdx >= 0) {
        const prev = deduped[existingIdx];
        if (img.pixelWidth * img.pixelHeight > prev.pixelWidth * prev.pixelHeight) {
          deduped[existingIdx] = img;
        }
      } else {
        deduped.push(img);
      }
    }

    // Sort reading order: top-to-bottom rows, left-to-right columns
    deduped.sort((a, b) => {
      const rowTol = Math.min(a.height, b.height) * 0.45;
      if (Math.abs(a.y - b.y) > rowTol) return a.y - b.y;
      return a.x - b.x;
    });

    result.set(page.pageNumber, deduped);
  }

  return result;
}

/**
 * Splits text lines into multiple product blocks when a text-heavy page lists multiple SKUs/prices.
 */
function splitLinesIntoTextBlocks(lines: TextLine[]): TextLine[][] {
  if (lines.length === 0) return [];

  const skuLineIndexes: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (extractSkuFromText(lines[i].text)) {
      skuLineIndexes.push(i);
    }
  }

  // Case 1: Multiple distinct SKUs on the page -> segment around each SKU
  if (skuLineIndexes.length >= 2) {
    const blocks: TextLine[][] = [];
    // Check if there is a title line right before each SKU (e.g. Title on line i-1, SKU on line i)
    const starts: number[] = skuLineIndexes.map((idx, pos) => {
      if (
        idx > 0 &&
        !extractSkuFromText(lines[idx - 1].text) &&
        !extractPricesFromText(lines[idx - 1].text).price &&
        (pos === 0 || idx - 1 > skuLineIndexes[pos - 1])
      ) {
        // Include preceding title line if it sits right above the SKU
        const prevLine = lines[idx - 1];
        const gap = lines[idx].y - prevLine.y;
        if (gap <= Math.max(26, prevLine.height * 2.2)) {
          return idx - 1;
        }
      }
      return idx;
    });

    for (let i = 0; i < starts.length; i++) {
      const from = starts[i];
      const to = i + 1 < starts.length ? starts[i + 1] : lines.length;
      const chunk = lines.slice(from, to);
      if (chunk.length > 0) blocks.push(chunk);
    }
    return blocks;
  }

  // Case 2: Multiple price lines without explicit SKUs (e.g. simple price list)
  const priceLineIndexes: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (extractPricesFromText(lines[i].text).price) {
      priceLineIndexes.push(i);
    }
  }
  if (priceLineIndexes.length >= 2) {
    // Only split by price if each price line is accompanied by distinct product text
    const blocks: TextLine[][] = [];
    let cursor = 0;
    for (let i = 0; i < priceLineIndexes.length; i++) {
      const pIdx = priceLineIndexes[i];
      const nextPIdx = priceLineIndexes[i + 1];
      // Look ahead one line if description follows price, else end right at pIdx
      const end =
        nextPIdx !== undefined
          ? Math.min(nextPIdx, pIdx + 1)
          : lines.length;
      const chunk = lines.slice(cursor, Math.max(cursor + 1, end));
      if (chunk.length > 0) blocks.push(chunk);
      cursor = Math.max(cursor + 1, end);
    }
    return blocks;
  }

  // Single block for the whole page
  return [lines];
}

/**
 * Computes weighted spatial distance between a text line and an image box,
 * favoring captions positioned immediately below or beside the image.
 */
function lineToImageDistance(line: TextLine, img: PdfImageBox): number {
  const lineCx = line.x + line.width / 2;
  const lineCy = line.y + line.height / 2;
  const imgCx = img.x + img.width / 2;
  const imgBottom = img.y + img.height;
  const imgRight = img.x + img.width;

  // Caption directly below image (horizontally overlapping)
  const horizOverlap =
    line.x <= imgRight + 24 && line.x + line.width >= img.x - 24;
  if (horizOverlap && line.y >= img.y - 12 && line.y <= imgBottom + 140) {
    const dy = Math.max(0, line.y - imgBottom);
    const dx = Math.abs(lineCx - imgCx) * 0.35;
    return dy + dx;
  }

  // Text directly to the right of image (list-row style: [Photo] | Title / SKU / Price)
  const vertOverlap =
    lineCy >= img.y - 14 && lineCy <= imgBottom + 18;
  if (vertOverlap && line.x >= img.x - 10) {
    const dx = Math.max(0, line.x - imgRight);
    const dy = Math.abs(lineCy - (img.y + img.height / 2)) * 0.4;
    return dx + dy;
  }

  // Fallback Euclidean distance to image center
  const dx = lineCx - imgCx;
  const dy = lineCy - (img.y + img.height / 2);
  return Math.hypot(dx, dy) + 120;
}

/**
 * Extracts structured product drafts from all parsed pages of a catalog PDF.
 */
export function extractCatalogFromPdfPages(
  pages: PdfPageLayout[],
  defaults: PdfParserDefaults
): {
  drafts: ExtractedPdfProductDraft[];
  detectedGlobalPrice?: number;
} {
  const filteredImagesByPage = filterProductImagesAcrossPages(pages);

  // Detect optional cover-page global price (e.g., "TODO EL CALZADO $250 MXN")
  let detectedGlobalPrice: number | undefined;
  if (pages.length > 0) {
    const p1Lines = groupTokensIntoLines(pages[0].textTokens);
    const p1Text = p1Lines.map((l) => l.text).join('\n');
    const p1Images = filteredImagesByPage.get(pages[0].pageNumber) ?? [];
    if (
      p1Images.length === 0 &&
      !extractSkuFromText(p1Text) &&
      /(?:todo|cat[aá]logo|mayoreo|desde|precio\s+[úu]nico)/i.test(p1Text)
    ) {
      detectedGlobalPrice = extractPricesFromText(p1Text).price;
    }
  }

  const drafts: ExtractedPdfProductDraft[] = [];

  for (const page of pages) {
    const lines = groupTokensIntoLines(page.textTokens);
    const pageImages = filteredImagesByPage.get(page.pageNumber) ?? [];

    // Skip pure cover page with 0 images, 0 SKUs, and 0 individual products
    if (
      page.pageNumber === 1 &&
      pages.length > 1 &&
      pageImages.length === 0 &&
      !extractSkuFromText(lines.map((l) => l.text).join('\n')) &&
      lines.length <= 6
    ) {
      continue;
    }

    if (pageImages.length >= 2) {
      // Multi-photo catalog page: assign each line to its closest product photo
      const buckets = new Map<string, TextLine[]>();
      for (const img of pageImages) buckets.set(img.id, []);

      for (const line of lines) {
        let bestImg = pageImages[0];
        let bestDist = Infinity;
        for (const img of pageImages) {
          const d = lineToImageDistance(line, img);
          if (d < bestDist) {
            bestDist = d;
            bestImg = img;
          }
        }
        // Ignore distant page headers far above all images
        if (bestDist < Math.max(page.width, page.height) * 0.55) {
          buckets.get(bestImg.id)!.push(line);
        }
      }

      pageImages.forEach((img, idx) => {
        const imgLines = buckets.get(img.id) ?? [];
        drafts.push(
          parseProductLines(imgLines, {
            pageNumber: page.pageNumber,
            seqIndex: idx + 1,
            imageId: img.id,
            defaults,
            globalFallbackPrice: detectedGlobalPrice,
          })
        );
      });
      continue;
    }

    // 0 or 1 product photo on this page
    const textBlocks = splitLinesIntoTextBlocks(lines);
    if (textBlocks.length === 0 && pageImages.length === 1) {
      // Photo-only page (1 photo, no text)
      drafts.push(
        parseProductLines([], {
          pageNumber: page.pageNumber,
          seqIndex: 1,
          imageId: pageImages[0].id,
          defaults,
          globalFallbackPrice: detectedGlobalPrice,
        })
      );
      continue;
    }

    textBlocks.forEach((block, idx) => {
      // Skip blocks that have neither SKU, nor price, nor photo, nor meaningful title
      const blockText = block.map((l) => l.text).join('\n');
      const hasAnySignal =
        Boolean(extractSkuFromText(blockText)) ||
        Boolean(extractPricesFromText(blockText).price) ||
        (idx === 0 && pageImages.length === 1);
      if (!hasAnySignal && textBlocks.length === 1 && lines.length < 2) {
        return;
      }
      drafts.push(
        parseProductLines(block, {
          pageNumber: page.pageNumber,
          seqIndex: idx + 1,
          imageId: idx === 0 ? pageImages[0]?.id : undefined,
          defaults,
          globalFallbackPrice: detectedGlobalPrice,
        })
      );
    });
  }

  // Ensure unique IDs inside the same PDF batch when auto-generated
  const usedIds = new Map<string, number>();
  for (const draft of drafts) {
    const count = usedIds.get(draft.id) ?? 0;
    if (count > 0 && draft.id.startsWith('pdf-')) {
      draft.id = `${draft.id}-${count + 1}`;
    }
    usedIds.set(draft.id, count + 1);
  }

  return { drafts, detectedGlobalPrice };
}
