import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  ExtractedPdfProductDraft,
  PdfImageBox,
  PdfPageLayout,
  PdfParserDefaults,
  PdfTextToken,
  extractCatalogFromPdfPages,
} from './pdfCatalogParser';

export interface ExtractedPdfImageAsset {
  id: string;
  pageNumber: number;
  blob: Blob;
  previewUrl: string;
  pixelWidth: number;
  pixelHeight: number;
}

export interface PdfExtractionProgress {
  currentPage: number;
  totalPages: number;
  extractedImages: number;
  stage: 'loading' | 'parsing' | 'finalizing';
}

export interface PdfCatalogExtractionResult {
  pageCount: number;
  drafts: ExtractedPdfProductDraft[];
  imagesById: Record<string, ExtractedPdfImageAsset>;
  detectedGlobalPrice?: number;
}

type Matrix6 = [number, number, number, number, number, number];

function multiplyMatrix(m1: Matrix6, m2: Matrix6): Matrix6 {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMatrix(m: Matrix6, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

/**
 * Converts a decoded PDF.js image object (ImageBitmap, HTMLImageElement, or raw pixel buffer)
 * into a compressed JPEG Blob ready for preview and Cloudflare R2 upload.
 */
async function pdfImageObjToJpegBlob(
  imgObj: unknown
): Promise<{ blob: Blob; width: number; height: number } | null> {
  if (!imgObj || typeof imgObj !== 'object') return null;
  const obj = imgObj as {
    width?: number;
    height?: number;
    bitmap?: ImageBitmap;
    data?: Uint8ClampedArray | Uint8Array;
    kind?: number;
  };

  const srcW = obj.bitmap?.width ?? obj.width ?? 0;
  const srcH = obj.bitmap?.height ?? obj.height ?? 0;
  if (srcW < 40 || srcH < 40) return null;

  // Cap max side to 1200px to keep R2 uploads crisp & lightweight
  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const outW = Math.max(1, Math.round(srcW * scale));
  const outH = Math.max(1, Math.round(srcH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Clean white backdrop for transparent PNGs inside PDFs
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, outW, outH);

  if (obj.bitmap) {
    ctx.drawImage(obj.bitmap, 0, 0, outW, outH);
  } else if (obj.data && obj.width && obj.height) {
    const raw = obj.data;
    const pixelCount = obj.width * obj.height;
    let rgba: Uint8ClampedArray;

    if (raw.length === pixelCount * 4) {
      rgba = new Uint8ClampedArray(raw);
    } else if (raw.length === pixelCount * 3) {
      rgba = new Uint8ClampedArray(pixelCount * 4);
      for (let i = 0, j = 0; i < raw.length; i += 3, j += 4) {
        rgba[j] = raw[i];
        rgba[j + 1] = raw[i + 1];
        rgba[j + 2] = raw[i + 2];
        rgba[j + 3] = 255;
      }
    } else if (raw.length === pixelCount) {
      rgba = new Uint8ClampedArray(pixelCount * 4);
      for (let i = 0, j = 0; i < raw.length; i++, j += 4) {
        rgba[j] = raw[i];
        rgba[j + 1] = raw[i];
        rgba[j + 2] = raw[i];
        rgba[j + 3] = 255;
      }
    } else {
      return null;
    }

    const tmp = document.createElement('canvas');
    tmp.width = obj.width;
    tmp.height = obj.height;
    const tmpCtx = tmp.getContext('2d');
    if (!tmpCtx) return null;
    const imageData = tmpCtx.createImageData(obj.width, obj.height);
    imageData.data.set(rgba);
    tmpCtx.putImageData(imageData, 0, 0);
    ctx.drawImage(tmp, 0, 0, outW, outH);
  } else {
    return null;
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.88)
  );
  if (!blob) return null;
  return { blob, width: srcW, height: srcH };
}

function getPageObjectAsync(
  objs: { has: (name: string) => boolean; get: (name: string, cb?: (obj: unknown) => void) => unknown },
  name: string,
  timeoutMs = 1500
): Promise<unknown> {
  return new Promise((resolve) => {
    if (objs.has(name)) {
      try {
        resolve(objs.get(name));
        return;
      } catch {
        // fall through to async callback
      }
    }
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);
    try {
      objs.get(name, (data: unknown) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(data);
        }
      });
    } catch {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    }
  });
}

/**
 * Extracts text tokens and embedded product photos from a local PDF File directly in the browser
 * using pdfjs-dist (0 server cost, 0 external AI calls).
 */
export async function extractCatalogFromPdfFile(
  file: File,
  defaults: PdfParserDefaults,
  onProgress?: (progress: PdfExtractionProgress) => void
): Promise<PdfCatalogExtractionResult> {
  onProgress?.({
    currentPage: 0,
    totalPages: 0,
    extractedImages: 0,
    stage: 'loading',
  });

  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const pages: PdfPageLayout[] = [];
  const imagesById: Record<string, ExtractedPdfImageAsset> = {};
  const decodedCache = new Map<string, { blob: Blob; width: number; height: number } | null>();
  let totalImagesExtracted = 0;

  const OPS = pdfjs.OPS;

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onProgress?.({
        currentPage: pageNum,
        totalPages,
        extractedImages: totalImagesExtracted,
        stage: 'parsing',
      });

      const page = await pdfDoc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const viewMatrix = viewport.transform as unknown as Matrix6;

      // 1. Extract text tokens in top-left viewport coordinates
      const textContent = await page.getTextContent();
      const textTokens: PdfTextToken[] = [];
      for (const rawItem of textContent.items) {
        if (!('str' in rawItem) || !rawItem.str.trim()) continue;
        const t = rawItem.transform as unknown as Matrix6;
        const tx = multiplyMatrix(viewMatrix, t);
        const fontSize = Math.max(
          6,
          Math.hypot(tx[0], tx[1]) || Math.hypot(tx[2], tx[3]) || rawItem.height || 10
        );
        const height = Math.max(fontSize, rawItem.height || fontSize);
        textTokens.push({
          str: rawItem.str,
          x: tx[4],
          y: tx[5] - height,
          width: Math.max(0, rawItem.width || 0),
          height,
          fontSize,
        });
      }

      // 2. Extract embedded images + exact bounding boxes via operator list CTM stack
      const opList = await page.getOperatorList();
      const ctmStack: Matrix6[] = [];
      let ctm: Matrix6 = [1, 0, 0, 1, 0, 0];
      const pageImages: PdfImageBox[] = [];
      let imgSeqOnPage = 0;

      for (let i = 0; i < opList.fnArray.length; i++) {
        const fn = opList.fnArray[i];
        const args = opList.argsArray[i] as unknown[];

        if (fn === OPS.save) {
          ctmStack.push([...ctm] as Matrix6);
        } else if (fn === OPS.restore) {
          ctm = ctmStack.pop() ?? [1, 0, 0, 1, 0, 0];
        } else if (fn === OPS.transform && Array.isArray(args) && args.length >= 6) {
          ctm = multiplyMatrix(ctm, args.slice(0, 6) as Matrix6);
        } else if (fn === OPS.paintFormXObjectBegin) {
          ctmStack.push([...ctm] as Matrix6);
          const formMatrix = args?.[0];
          if (Array.isArray(formMatrix) && formMatrix.length >= 6) {
            ctm = multiplyMatrix(ctm, formMatrix.slice(0, 6) as Matrix6);
          }
        } else if (fn === OPS.paintFormXObjectEnd) {
          ctm = ctmStack.pop() ?? [1, 0, 0, 1, 0, 0];
        } else if (
          fn === OPS.paintImageXObject ||
          fn === OPS.paintInlineImageXObject ||
          fn === OPS.paintImageXObjectRepeat
        ) {
          // Compute image bounding box in viewport coordinates (unit square [0,0]..[1,1] transformed)
          const totalM = multiplyMatrix(viewMatrix, ctm);
          const corners = [
            applyMatrix(totalM, 0, 0),
            applyMatrix(totalM, 1, 0),
            applyMatrix(totalM, 0, 1),
            applyMatrix(totalM, 1, 1),
          ];
          const xs = corners.map((c) => c[0]);
          const ys = corners.map((c) => c[1]);
          const boxX = Math.min(...xs);
          const boxY = Math.min(...ys);
          const boxW = Math.max(...xs) - boxX;
          const boxH = Math.max(...ys) - boxY;

          if (boxW < 24 || boxH < 24) continue;

          let decoded: { blob: Blob; width: number; height: number } | null = null;
          let objName: string | undefined;

          if (fn === OPS.paintInlineImageXObject) {
            decoded = await pdfImageObjToJpegBlob(args?.[0]);
          } else {
            objName = typeof args?.[0] === 'string' ? args[0] : undefined;
            if (!objName) continue;
            const cacheKey = objName.startsWith('g_')
              ? `common:${objName}`
              : `p${pageNum}:${objName}`;

            if (decodedCache.has(cacheKey)) {
              decoded = decodedCache.get(cacheKey) ?? null;
            } else {
              const store = objName.startsWith('g_')
                ? (page.commonObjs as unknown as Parameters<typeof getPageObjectAsync>[0])
                : (page.objs as unknown as Parameters<typeof getPageObjectAsync>[0]);
              const rawObj = await getPageObjectAsync(store, objName);
              decoded = await pdfImageObjToJpegBlob(rawObj);
              decodedCache.set(cacheKey, decoded);
            }
          }

          if (!decoded) continue;

          imgSeqOnPage += 1;
          const imageId = `pdf-img-p${pageNum}-${imgSeqOnPage}`;
          const previewUrl = URL.createObjectURL(decoded.blob);
          imagesById[imageId] = {
            id: imageId,
            pageNumber: pageNum,
            blob: decoded.blob,
            previewUrl,
            pixelWidth: decoded.width,
            pixelHeight: decoded.height,
          };
          totalImagesExtracted += 1;

          pageImages.push({
            id: imageId,
            objName,
            x: boxX,
            y: boxY,
            width: boxW,
            height: boxH,
            pixelWidth: decoded.width,
            pixelHeight: decoded.height,
          });
        }
      }

      pages.push({
        pageNumber: pageNum,
        width: viewport.width,
        height: viewport.height,
        textTokens,
        images: pageImages,
      });

      page.cleanup();
    }

    onProgress?.({
      currentPage: totalPages,
      totalPages,
      extractedImages: totalImagesExtracted,
      stage: 'finalizing',
    });

    const { drafts, detectedGlobalPrice } = extractCatalogFromPdfPages(
      pages,
      defaults
    );

    return {
      pageCount: totalPages,
      drafts,
      imagesById,
      detectedGlobalPrice,
    };
  } finally {
    await loadingTask.destroy();
  }
}

export function revokeExtractedImageUrls(
  imagesById: Record<string, ExtractedPdfImageAsset>
): void {
  for (const asset of Object.values(imagesById)) {
    URL.revokeObjectURL(asset.previewUrl);
  }
}
