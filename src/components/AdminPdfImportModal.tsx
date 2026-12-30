import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Universe } from '../types/duality';
import {
  AdminProduct,
  BulkImportResponse,
  bulkImportAdminProducts,
  uploadProductImageToR2,
} from '../utils/adminApi';
import { formatMXN } from '../utils/commerce';
import {
  ExtractedPdfImageAsset,
  PdfExtractionProgress,
  extractCatalogFromPdfFile,
  revokeExtractedImageUrls,
} from '../utils/pdfCatalogExtractor';
import {
  ExtractedPdfProductDraft,
  PdfParserDefaults,
  sanitizeSkuSlug,
} from '../utils/pdfCatalogParser';
import { MaterialIcon } from './MaterialIcon';

interface AdminPdfImportModalProps {
  existingProducts: AdminProduct[];
  existingCategories: string[];
  onClose: () => void;
  onImported: (summary: BulkImportResponse) => void;
}

interface EditableRow extends ExtractedPdfProductDraft {
  selected: boolean;
  isPopular: boolean;
  priceText: string;
  originalPriceText: string;
  variantsText: string;
  customFile?: File;
  customPreviewUrl?: string;
}

const MAX_PDF_MB = 50;

export const AdminPdfImportModal: React.FC<AdminPdfImportModalProps> = ({
  existingProducts,
  existingCategories,
  onClose,
  onImported,
}) => {
  const defaultFootwearCategory = useMemo(
    () =>
      existingCategories.find((c) => c.toLowerCase().includes('calzado')) ??
      'Calzado ($250)',
    [existingCategories]
  );

  // Batch extraction defaults
  const [defaultUniverse, setDefaultUniverse] = useState<Universe>('floor');
  const [defaultCategory, setDefaultCategory] = useState<string>(
    defaultFootwearCategory
  );
  const [defaultPriceText, setDefaultPriceText] = useState<string>('');
  const [defaultVariantsText, setDefaultVariantsText] = useState<string>(
    'Talla 6 (26 MX), Talla 7 (27 MX), Talla 8 (28 MX), Talla 9 (29 MX), Talla 10 (30 MX)'
  );

  // Modal workflow stage
  const [stage, setStage] = useState<
    'upload' | 'extracting' | 'review' | 'publishing' | 'done'
  >('upload');
  const [fileName, setFileName] = useState<string>('');
  const [pageCount, setPageCount] = useState<number>(0);
  const [detectedGlobalPrice, setDetectedGlobalPrice] = useState<
    number | undefined
  >(undefined);
  const [extractProgress, setExtractProgress] =
    useState<PdfExtractionProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  // Extracted state
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [imagesById, setImagesById] = useState<
    Record<string, ExtractedPdfImageAsset>
  >({});
  const [duplicateMode, setDuplicateMode] = useState<'update' | 'skip'>(
    'update'
  );
  const [reviewFilter, setReviewFilter] = useState<
    'all' | 'new' | 'duplicate' | 'issues'
  >('all');
  const [photoPickerRowId, setPhotoPickerRowId] = useState<string | null>(null);

  // Bulk apply controls
  const [bulkPrice, setBulkPrice] = useState('');
  const [bulkCategory, setBulkCategory] = useState('');
  const [bulkUniverse, setBulkUniverse] = useState<'' | Universe>('');

  // Publishing progress & summary
  const [publishStatus, setPublishStatus] = useState('');
  const [publishPercent, setPublishPercent] = useState(0);
  const [resultSummary, setResultSummary] = useState<BulkImportResponse | null>(
    null
  );

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const customImageUrlsRef = useRef<string[]>([]);
  const imagesByIdRef = useRef<Record<string, ExtractedPdfImageAsset>>({});
  imagesByIdRef.current = imagesById;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && stage !== 'extracting' && stage !== 'publishing') {
        if (photoPickerRowId) {
          setPhotoPickerRowId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, stage, photoPickerRowId]);

  useEffect(() => {
    return () => {
      revokeExtractedImageUrls(imagesByIdRef.current);
      for (const u of customImageUrlsRef.current) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  const existingById = useMemo(() => {
    const map = new Map<string, AdminProduct>();
    for (const p of existingProducts) {
      map.set(p.id.toLowerCase(), p);
    }
    return map;
  }, [existingProducts]);

  const allExtractedImages = useMemo(
    () => Object.values(imagesById),
    [imagesById]
  );

  const isRowDuplicate = (row: EditableRow) => {
    const slug = sanitizeSkuSlug(row.id);
    return slug ? existingById.get(slug) : undefined;
  };

  const isRowValid = (row: EditableRow) => {
    const price = Number(row.priceText);
    return (
      row.title.trim().length > 0 &&
      row.category.trim().length > 0 &&
      Number.isFinite(price) &&
      price > 0
    );
  };

  const stats = useMemo(() => {
    let selected = 0;
    let duplicates = 0;
    let fresh = 0;
    let withPhoto = 0;
    let issues = 0;

    for (const r of rows) {
      const dup = Boolean(isRowDuplicate(r));
      const valid = isRowValid(r);
      if (r.selected) selected += 1;
      if (dup) duplicates += 1;
      else fresh += 1;
      if (r.customPreviewUrl || (r.imageId && imagesById[r.imageId])) {
        withPhoto += 1;
      }
      if (!valid) issues += 1;
    }

    return {
      total: rows.length,
      selected,
      duplicates,
      fresh,
      withPhoto,
      issues,
    };
  }, [rows, existingById, imagesById]);

  const filteredRows = useMemo(() => {
    return rows.filter((r) => {
      if (reviewFilter === 'new') return !isRowDuplicate(r);
      if (reviewFilter === 'duplicate') return Boolean(isRowDuplicate(r));
      if (reviewFilter === 'issues') return !isRowValid(r);
      return true;
    });
  }, [rows, reviewFilter, existingById]);

  const handlePdfSelected = async (file?: File | null) => {
    if (!file) return;
    if (
      file.type !== 'application/pdf' &&
      !file.name.toLowerCase().endsWith('.pdf')
    ) {
      setError('Selecciona un archivo PDF válido (.pdf).');
      return;
    }
    if (file.size > MAX_PDF_MB * 1024 * 1024) {
      setError(`El PDF supera el límite máximo de ${MAX_PDF_MB} MB.`);
      return;
    }

    setError(null);
    setFileName(file.name);
    setStage('extracting');

    // Clean any previous extraction previews
    revokeExtractedImageUrls(imagesById);
    setImagesById({});

    const parsedFallbackPrice = defaultPriceText.trim()
      ? Number(defaultPriceText)
      : undefined;

    const defaults: PdfParserDefaults = {
      defaultUniverse,
      defaultCategory: defaultCategory.trim() || defaultFootwearCategory,
      defaultFootwearCategory,
      defaultBrand: 'Importaciones Ontario',
      defaultPrice:
        parsedFallbackPrice && Number.isFinite(parsedFallbackPrice) && parsedFallbackPrice > 0
          ? parsedFallbackPrice
          : undefined,
      defaultVariants: defaultVariantsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };

    try {
      const extracted = await extractCatalogFromPdfFile(
        file,
        defaults,
        (prog) => setExtractProgress(prog)
      );

      setPageCount(extracted.pageCount);
      setDetectedGlobalPrice(extracted.detectedGlobalPrice);
      setImagesById(extracted.imagesById);

      const editable: EditableRow[] = extracted.drafts.map((d) => ({
        ...d,
        selected: true,
        isPopular: false,
        priceText: d.price > 0 ? String(d.price) : '',
        originalPriceText: d.originalPrice ? String(d.originalPrice) : '',
        variantsText: d.variants.join(', '),
      }));

      setRows(editable);
      setStage('review');
    } catch (err) {
      setError(
        err instanceof Error
          ? `No se pudo leer el PDF: ${err.message}`
          : 'Ocurrió un error al procesar el PDF.'
      );
      setStage('upload');
    }
  };

  const updateRow = (tempId: string, patch: Partial<EditableRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.tempId === tempId ? { ...r, ...patch } : r))
    );
  };

  const removeRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const addManualRow = () => {
    const seq = rows.length + 1;
    const newRow: EditableRow = {
      tempId: `manual-${Date.now()}-${seq}`,
      pageNumber: 1,
      id: `sku-pdf-${seq}`,
      skuLabel: `PDF-${seq}`,
      title: '',
      brand: 'Importaciones Ontario',
      subtitle: 'Importado PDF',
      category: defaultCategory.trim() || defaultFootwearCategory,
      universe: defaultUniverse,
      price: Number(defaultPriceText) || 0,
      badgeText: `SKU PDF-${seq}`,
      description: '',
      variants: defaultVariantsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      placement: defaultUniverse === 'vault' ? ['boutique'] : ['discovery'],
      confidence: 'medium',
      rawSnippet: '',
      selected: true,
      isPopular: false,
      priceText: defaultPriceText || '',
      originalPriceText: '',
      variantsText: defaultVariantsText,
    };
    setRows((prev) => [newRow, ...prev]);
  };

  const handleRowCustomPhoto = (tempId: string, file?: File | null) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    customImageUrlsRef.current.push(url);
    updateRow(tempId, {
      customFile: file,
      customPreviewUrl: url,
      imageId: undefined,
    });
  };

  const handleBulkApply = () => {
    const pNum = bulkPrice.trim() ? Number(bulkPrice) : null;
    setRows((prev) =>
      prev.map((r) => {
        if (!r.selected) return r;
        const next: EditableRow = { ...r };
        if (pNum && Number.isFinite(pNum) && pNum > 0) {
          next.price = pNum;
          next.priceText = String(pNum);
        }
        if (bulkCategory.trim()) {
          next.category = bulkCategory.trim();
        }
        if (bulkUniverse) {
          next.universe = bulkUniverse;
          next.placement =
            bulkUniverse === 'vault' ? ['boutique'] : ['discovery'];
        }
        return next;
      })
    );
    setBulkPrice('');
    setBulkCategory('');
    setBulkUniverse('');
  };

  const handleToggleAllVisible = (checked: boolean) => {
    const visibleIds = new Set(filteredRows.map((r) => r.tempId));
    setRows((prev) =>
      prev.map((r) => (visibleIds.has(r.tempId) ? { ...r, selected: checked } : r))
    );
  };

  const handlePublishBatch = async () => {
    const chosen = rows.filter((r) => r.selected);
    if (chosen.length === 0) {
      setError('Selecciona al menos un artículo para importar.');
      return;
    }

    const invalid = chosen.filter((r) => !isRowValid(r));
    if (invalid.length > 0) {
      setReviewFilter('issues');
      setError(
        `${invalid.length} artículo(s) seleccionado(s) tienen falta de título, categoría o precio mayor a $0 MXN. Corrígelos o desmárcalos antes de publicar.`
      );
      return;
    }

    setError(null);
    setStage('publishing');
    setPublishPercent(5);

    try {
      // 1. Collect unique images to upload to Cloudflare R2
      const uploadedByImageId = new Map<string, { url: string; key: string }>();
      const uploadedByRowCustom = new Map<string, { url: string; key: string }>();

      const toUpload: {
        kind: 'pdf' | 'custom';
        key: string;
        file: File;
      }[] = [];
      const queuedPdfIds = new Set<string>();

      for (const r of chosen) {
        if (r.customFile) {
          toUpload.push({
            kind: 'custom',
            key: r.tempId,
            file: r.customFile,
          });
        } else if (r.imageId && imagesById[r.imageId] && !queuedPdfIds.has(r.imageId)) {
          queuedPdfIds.add(r.imageId);
          const asset = imagesById[r.imageId];
          toUpload.push({
            kind: 'pdf',
            key: r.imageId,
            file: new File([asset.blob], `${r.imageId}.jpg`, {
              type: 'image/jpeg',
            }),
          });
        }
      }

      if (toUpload.length > 0) {
        let completed = 0;
        const concurrency = 4;
        for (let i = 0; i < toUpload.length; i += concurrency) {
          const slice = toUpload.slice(i, i + concurrency);
          setPublishStatus(
            `Subiendo fotos extraídas a Cloudflare R2 (${completed}/${toUpload.length})...`
          );
          await Promise.all(
            slice.map(async (item) => {
              const res = await uploadProductImageToR2(item.file);
              if (item.kind === 'custom') {
                uploadedByRowCustom.set(item.key, {
                  url: res.url,
                  key: res.key,
                });
              } else {
                uploadedByImageId.set(item.key, {
                  url: res.url,
                  key: res.key,
                });
              }
              completed += 1;
              setPublishPercent(
                Math.min(78, Math.round((completed / toUpload.length) * 75) + 5)
              );
            })
          );
        }
      }

      // 2. Build normalized payloads and commit to Cloudflare D1 in chunks of up to 200
      setPublishStatus(
        `Guardando ${chosen.length} artículo(s) en Cloudflare D1...`
      );
      setPublishPercent(85);

      const payloads: Partial<AdminProduct>[] = chosen.map((r) => {
        const uploaded = r.customFile
          ? uploadedByRowCustom.get(r.tempId)
          : r.imageId
          ? uploadedByImageId.get(r.imageId)
          : undefined;
        const priceNum = Number(r.priceText);
        const origNum = r.originalPriceText.trim()
          ? Number(r.originalPriceText)
          : undefined;

        const cleanId = sanitizeSkuSlug(r.id) || undefined;
        return {
          id: cleanId,
          title: r.title.trim(),
          brand: r.brand.trim() || 'Importaciones Ontario',
          subtitle: r.subtitle.trim(),
          category: r.category.trim(),
          universe: r.universe,
          price: priceNum,
          originalPrice:
            origNum && Number.isFinite(origNum) && origNum > 0
              ? origNum
              : undefined,
          badgeText: r.badgeText.trim(),
          isPopular: r.isPopular,
          shippingTag: '',
          image: uploaded?.url ?? '',
          imageKey: uploaded?.key ?? '',
          imageAlt: r.title.trim(),
          description: r.description.trim(),
          variants: r.variantsText
            .split(',')
            .map((v) => v.trim())
            .filter(Boolean),
          placement: r.placement.length > 0 ? r.placement : ['discovery'],
          active: true,
        };
      });

      const aggregate: BulkImportResponse = {
        inserted: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
        total: payloads.length,
        errors: [],
      };

      const batchSize = 200;
      for (let i = 0; i < payloads.length; i += batchSize) {
        const res = await bulkImportAdminProducts(
          payloads.slice(i, i + batchSize),
          duplicateMode
        );
        aggregate.inserted += res.inserted;
        aggregate.updated += res.updated;
        aggregate.skipped += res.skipped;
        aggregate.failed += res.failed;
        if (res.errors?.length) {
          aggregate.errors?.push(...res.errors);
        }
      }

      setPublishPercent(100);
      setResultSummary(aggregate);
      setStage('done');
      onImported(aggregate);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Error al guardar el lote en Cloudflare D1 / R2.'
      );
      setStage('review');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Importación masiva de productos desde PDF"
    >
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => {
          if (stage !== 'extracting' && stage !== 'publishing') onClose();
        }}
        className="fixed inset-0 bg-obsidian/70 backdrop-blur-sm"
      />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.98 }}
        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-6xl max-h-[94dvh] bg-surface rounded-[28px] shadow-2xl ring-1 ring-on-surface/[0.12] flex flex-col overflow-hidden"
      >
        {/* Encabezado */}
        <div className="px-6 py-4 bg-obsidian text-inverse-on-surface flex items-center justify-between gap-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shrink-0">
              <MaterialIcon name="picture_as_pdf" className="text-[22px]" />
            </span>
            <div className="min-w-0">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-fixed block">
                Carga Masiva Local (pdfjs) · Cloudflare R2 + D1
              </span>
              <h2 className="font-serif text-[20px] font-bold leading-tight truncate">
                Importar Catálogo desde PDF
              </h2>
            </div>
          </div>

          <button
            type="button"
            disabled={stage === 'extracting' || stage === 'publishing'}
            aria-label="Cerrar importador PDF"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/[0.1] hover:bg-white/[0.18] text-inverse-on-surface flex items-center justify-center cursor-pointer disabled:opacity-40 transition-colors shrink-0"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Cuerpo Principal */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col gap-5">
          {error && (
            <div
              role="alert"
              className="rounded-2xl bg-error-container text-on-error-container px-4 py-3 flex items-center justify-between gap-3 text-[13px] font-medium"
            >
              <div className="flex items-center gap-2.5">
                <MaterialIcon name="error" className="text-[19px] shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="cursor-pointer opacity-75 hover:opacity-100"
              >
                <MaterialIcon name="close" className="text-[17px]" />
              </button>
            </div>
          )}

          {/* PASO 1: SUBIR PDF Y VALORES POR DEFECTO */}
          {stage === 'upload' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 flex flex-col gap-4">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const dropped = e.dataTransfer.files?.[0];
                    void handlePdfSelected(dropped);
                  }}
                  className={`rounded-[24px] border-2 border-dashed p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-4 transition-colors ${
                    dragActive
                      ? 'border-primary bg-primary/[0.04]'
                      : 'border-on-surface/20 bg-surface-container-lowest'
                  }`}
                >
                  <span className="w-16 h-16 rounded-2xl bg-obsidian text-secondary-fixed flex items-center justify-center shadow-md">
                    <MaterialIcon name="upload_file" className="text-[32px]" />
                  </span>
                  <div className="max-w-md">
                    <h3 className="font-serif text-[22px] font-bold text-on-surface">
                      Arrastra aquí tu catálogo en PDF
                    </h3>
                    <p className="font-body-sm text-on-surface-variant mt-1.5 leading-relaxed">
                      Extraemos automáticamente en tu navegador los{' '}
                      <strong className="text-on-surface">
                        SKUs, títulos, precios MXN, tallas y fotos incrustadas
                      </strong>{' '}
                      de cada página. Podrás revisar y editar todo antes de
                      publicar.
                    </p>
                  </div>

                  <input
                    ref={pdfInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      void handlePdfSelected(f);
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => pdfInputRef.current?.click()}
                    className="px-6 py-3 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md inline-flex items-center gap-2 cursor-pointer transition-editorial"
                  >
                    <MaterialIcon name="folder_open" className="text-[18px]" />
                    <span>Seleccionar archivo PDF</span>
                  </button>

                  <span className="font-mono text-[10.5px] text-outline">
                    Formato .PDF · Hasta {MAX_PDF_MB} MB · 100% local sin costo
                    extra
                  </span>
                </div>
              </div>

              {/* Valores por defecto del lote */}
              <div className="lg:col-span-5 rounded-[24px] bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-5 flex flex-col gap-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary block">
                    Valores de respaldo
                  </span>
                  <h3 className="font-serif text-[18px] font-bold text-on-surface mt-0.5">
                    Configuración inicial del lote
                  </h3>
                  <p className="font-body-sm text-on-surface-variant mt-1">
                    Se usan solo cuando algún producto del PDF no trae ese dato
                    explícito. (Marcas como Prada o Dior se detectan en El Vault
                    automáticamente).
                  </p>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                    Sección por defecto
                  </span>
                  <select
                    value={defaultUniverse}
                    onChange={(e) =>
                      setDefaultUniverse(e.target.value as Universe)
                    }
                    className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[13.5px] text-on-surface focus:outline-none focus:ring-primary"
                  >
                    <option value="floor">Ofertas (Catálogo Público)</option>
                    <option value="vault">El Vault (Lujo Privado VIP)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                    Categoría por defecto
                  </span>
                  <input
                    type="text"
                    list="pdf-import-categories"
                    value={defaultCategory}
                    onChange={(e) => setDefaultCategory(e.target.value)}
                    placeholder="Ej. Calzado ($250), Ropa, Accesorios"
                    className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[13.5px] text-on-surface focus:outline-none focus:ring-primary"
                  />
                  <datalist id="pdf-import-categories">
                    {existingCategories.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                    Precio respaldo MXN (opcional)
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={defaultPriceText}
                    onChange={(e) => setDefaultPriceText(e.target.value)}
                    placeholder="Ej. 250 (si el PDF no repite precio por foto)"
                    className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] text-on-surface focus:outline-none focus:ring-primary"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                    Tallas respaldo (separadas por coma)
                  </span>
                  <input
                    type="text"
                    value={defaultVariantsText}
                    onChange={(e) => setDefaultVariantsText(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[12.5px] text-on-surface focus:outline-none focus:ring-primary"
                  />
                </label>
              </div>
            </div>
          )}

          {/* PASO 2: EXTRAYENDO TEXTO Y FOTOS DEL PDF */}
          {stage === 'extracting' && (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-4">
              <span className="w-16 h-16 rounded-2xl bg-obsidian text-secondary-fixed flex items-center justify-center shadow-lg">
                <MaterialIcon
                  name="document_scanner"
                  className="text-[32px] animate-pulse"
                />
              </span>
              <h3 className="font-serif text-[24px] font-bold text-on-surface">
                Analizando {fileName}
              </h3>
              <p className="font-mono text-[12px] text-on-surface-variant">
                {extractProgress && extractProgress.totalPages > 0
                  ? `Página ${extractProgress.currentPage} de ${extractProgress.totalPages} · ${extractProgress.extractedImages} fotos extraídas`
                  : 'Cargando motor PDF local...'}
              </p>
              <div className="w-full max-w-md h-2 rounded-full bg-surface-container-high overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-200"
                  style={{
                    width:
                      extractProgress && extractProgress.totalPages > 0
                        ? `${Math.max(
                            8,
                            Math.round(
                              (extractProgress.currentPage /
                                extractProgress.totalPages) *
                                100
                            )
                          )}%`
                        : '20%',
                  }}
                />
              </div>
            </div>
          )}

          {/* PASO 3: VISTA PREVIA EDITABLE ANTES DE PUBLICAR */}
          {stage === 'review' && (
            <div className="flex flex-col gap-4">
              {/* Barra de resumen y selector de duplicados */}
              <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2.5 text-[12.5px]">
                  <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-obsidian text-inverse-on-surface font-semibold">
                    {fileName} ({pageCount} pág.)
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-surface-container-low font-mono text-[11px] text-on-surface">
                    {stats.total} detectados
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-800 font-mono text-[11px] font-semibold">
                    {stats.fresh} nuevos
                  </span>
                  {stats.duplicates > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-900 font-mono text-[11px] font-semibold">
                      {stats.duplicates} ya en D1
                    </span>
                  )}
                  <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary font-mono text-[11px] font-semibold">
                    {stats.withPhoto} con foto
                  </span>
                  {detectedGlobalPrice && (
                    <span className="px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-mono text-[11px]">
                      Precio portada: {formatMXN(detectedGlobalPrice)}
                    </span>
                  )}
                </div>

                {/* Selector de comportamiento con SKUs duplicados */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                    Si el SKU ya existe:
                  </span>
                  <div className="inline-flex p-0.5 rounded-full bg-surface-container-high ring-1 ring-on-surface/[0.08]">
                    <button
                      type="button"
                      onClick={() => setDuplicateMode('update')}
                      className={`px-3 py-1.5 rounded-full font-label-sm transition-colors cursor-pointer ${
                        duplicateMode === 'update'
                          ? 'bg-obsidian text-secondary-fixed'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Actualizar (Upsert)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuplicateMode('skip')}
                      className={`px-3 py-1.5 rounded-full font-label-sm transition-colors cursor-pointer ${
                        duplicateMode === 'skip'
                          ? 'bg-obsidian text-secondary-fixed'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Omitir duplicados
                    </button>
                  </div>
                </div>
              </div>

              {/* Barra de acciones en lote + filtros */}
              <div className="rounded-2xl bg-surface-container-low/80 ring-1 ring-on-surface/[0.07] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['all', `Todos (${stats.total})`],
                      ['new', `Nuevos (${stats.fresh})`],
                      ['duplicate', `Duplicados (${stats.duplicates})`],
                      ['issues', `Con avisos (${stats.issues})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setReviewFilter(key)}
                      className={`px-3 py-1.5 rounded-full font-label-sm cursor-pointer transition-colors ${
                        reviewFilter === key
                          ? 'bg-obsidian text-inverse-on-surface'
                          : 'bg-surface-container-lowest ring-1 ring-on-surface/[0.08] text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleAllVisible(
                        !filteredRows.every((r) => r.selected)
                      )
                    }
                    className="px-3 py-1.5 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.08] font-label-sm text-on-surface hover:text-primary cursor-pointer"
                  >
                    {filteredRows.every((r) => r.selected)
                      ? 'Desmarcar visibles'
                      : 'Marcar visibles'}
                  </button>
                </div>

                {/* Aplicar precio/categoría/sección a todos los seleccionados */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    placeholder="Precio lote"
                    value={bulkPrice}
                    onChange={(e) => setBulkPrice(e.target.value)}
                    className="w-28 px-3 py-1.5 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[12px] focus:outline-none focus:ring-primary"
                  />
                  <input
                    type="text"
                    list="pdf-import-categories"
                    placeholder="Categoría lote"
                    value={bulkCategory}
                    onChange={(e) => setBulkCategory(e.target.value)}
                    className="w-36 px-3 py-1.5 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[12px] focus:outline-none focus:ring-primary"
                  />
                  <select
                    value={bulkUniverse}
                    onChange={(e) =>
                      setBulkUniverse(e.target.value as '' | Universe)
                    }
                    className="px-3 py-1.5 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[12px] focus:outline-none focus:ring-primary"
                  >
                    <option value="">Sección...</option>
                    <option value="floor">Ofertas</option>
                    <option value="vault">El Vault</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleBulkApply}
                    disabled={!bulkPrice && !bulkCategory && !bulkUniverse}
                    className="px-3.5 py-1.5 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-sm uppercase font-bold cursor-pointer disabled:opacity-40 transition-colors"
                  >
                    Aplicar a ({stats.selected})
                  </button>
                  <button
                    type="button"
                    onClick={addManualRow}
                    className="px-3 py-1.5 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.12] hover:ring-primary text-on-surface font-label-sm inline-flex items-center gap-1 cursor-pointer"
                  >
                    <MaterialIcon name="add" className="text-[15px]" />
                    <span>Fila</span>
                  </button>
                </div>
              </div>

              {/* Lista de productos extraídos editables */}
              {filteredRows.length === 0 ? (
                <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-10 text-center flex flex-col items-center gap-3">
                  <MaterialIcon
                    name="inventory_2"
                    className="text-[36px] text-outline"
                  />
                  <p className="font-label-lg text-on-surface">
                    {rows.length === 0
                      ? 'No se detectaron productos automáticamente en este PDF.'
                      : 'Ningún artículo coincide con este filtro.'}
                  </p>
                  <p className="font-body-sm text-on-surface-variant max-w-md">
                    {rows.length === 0
                      ? 'Si el PDF es un escaneo sin texto ni fotos separadas, puedes agregar filas manualmente o subir otro PDF.'
                      : 'Cambia el filtro superior para revisar el resto del lote.'}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredRows.map((row) => {
                    const dup = isRowDuplicate(row);
                    const valid = isRowValid(row);
                    const previewSrc =
                      row.customPreviewUrl ??
                      (row.imageId ? imagesById[row.imageId]?.previewUrl : undefined);

                    return (
                      <div
                        key={row.tempId}
                        className={`rounded-2xl bg-surface-container-lowest ring-1 p-4 transition-colors ${
                          !row.selected
                            ? 'opacity-55 ring-on-surface/[0.06]'
                            : !valid
                            ? 'ring-error/60 bg-error-container/15'
                            : 'ring-on-surface/[0.09]'
                        }`}
                      >
                        <div className="flex flex-col lg:flex-row gap-4">
                          {/* Checkbox + Foto extraída */}
                          <div className="flex items-start gap-3 shrink-0">
                            <input
                              type="checkbox"
                              checked={row.selected}
                              onChange={(e) =>
                                updateRow(row.tempId, {
                                  selected: e.target.checked,
                                })
                              }
                              aria-label={`Seleccionar ${row.title || row.id}`}
                              className="mt-1 w-4 h-4 accent-primary cursor-pointer"
                            />

                            <div className="flex flex-col items-center gap-1.5 w-24">
                              <div className="w-24 h-24 rounded-xl overflow-hidden bg-surface-container ring-1 ring-on-surface/[0.08] flex items-center justify-center relative">
                                {previewSrc ? (
                                  <img
                                    src={previewSrc}
                                    alt={row.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="flex flex-col items-center text-outline text-[10px] font-mono text-center px-1">
                                    <MaterialIcon
                                      name="image_not_supported"
                                      className="text-[22px] mb-0.5"
                                    />
                                    <span>Sin foto</span>
                                  </div>
                                )}
                                <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-obsidian/80 text-inverse-on-surface font-mono text-[9px]">
                                  P.{row.pageNumber}
                                </span>
                              </div>

                              <div className="flex items-center gap-1">
                                <label
                                  title="Subir foto desde dispositivo"
                                  className="px-2 py-1 rounded-full bg-surface-container-low hover:bg-surface-container-high text-[10px] font-mono text-on-surface cursor-pointer"
                                >
                                  Foto
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = '';
                                      handleRowCustomPhoto(row.tempId, f);
                                    }}
                                  />
                                </label>
                                {allExtractedImages.length > 0 && (
                                  <button
                                    type="button"
                                    title="Elegir otra foto extraída del PDF"
                                    onClick={() =>
                                      setPhotoPickerRowId(
                                        photoPickerRowId === row.tempId
                                          ? null
                                          : row.tempId
                                      )
                                    }
                                    className="px-2 py-1 rounded-full bg-surface-container-low hover:bg-surface-container-high text-[10px] font-mono text-primary cursor-pointer"
                                  >
                                    PDF
                                  </button>
                                )}
                                {previewSrc && (
                                  <button
                                    type="button"
                                    title="Quitar foto"
                                    onClick={() =>
                                      updateRow(row.tempId, {
                                        imageId: undefined,
                                        customFile: undefined,
                                        customPreviewUrl: undefined,
                                      })
                                    }
                                    className="w-6 h-6 rounded-full bg-surface-container-low hover:bg-error-container text-outline hover:text-on-error-container flex items-center justify-center cursor-pointer"
                                  >
                                    <MaterialIcon
                                      name="close"
                                      className="text-[13px]"
                                    />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Campos editables del producto */}
                          <div className="flex-1 grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                            <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                {dup ? (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-900 font-mono text-[10px] font-semibold">
                                    Ya existe en D1 (actual:{' '}
                                    {formatMXN(dup.price)}) ·{' '}
                                    {duplicateMode === 'update'
                                      ? 'Se actualizará'
                                      : 'Se omitirá'}
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-800 font-mono text-[10px] font-semibold">
                                    Nuevo artículo
                                  </span>
                                )}
                                {!valid && (
                                  <span className="px-2 py-0.5 rounded-full bg-error text-on-error font-mono text-[10px] font-semibold">
                                    Completa título, categoría y precio &gt; $0
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  aria-pressed={row.isPopular}
                                  onClick={() =>
                                    updateRow(row.tempId, {
                                      isPopular: !row.isPopular,
                                    })
                                  }
                                  className={`px-2.5 py-1 rounded-full font-mono text-[10px] uppercase font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                    row.isPopular
                                      ? 'bg-primary text-on-primary'
                                      : 'bg-surface-container-low text-on-surface-variant hover:text-primary ring-1 ring-on-surface/[0.08]'
                                  }`}
                                >
                                  <MaterialIcon
                                    name="local_fire_department"
                                    filled={row.isPopular}
                                    className={`text-[13px] ${
                                      row.isPopular ? 'text-secondary-fixed' : ''
                                    }`}
                                  />
                                  <span>Popular</span>
                                </button>
                                <button
                                  type="button"
                                  aria-label="Quitar fila"
                                  onClick={() => removeRow(row.tempId)}
                                  className="text-outline hover:text-error cursor-pointer"
                                >
                                  <MaterialIcon
                                    name="delete_outline"
                                    className="text-[18px]"
                                  />
                                </button>
                              </div>
                            </div>

                            <label className="sm:col-span-3 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                SKU / ID
                              </span>
                              <input
                                type="text"
                                value={row.id}
                                onChange={(e) =>
                                  updateRow(row.tempId, { id: e.target.value })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[12px] text-on-surface focus:outline-none focus:ring-primary"
                              />
                            </label>

                            <label className="sm:col-span-5 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Título *
                              </span>
                              <input
                                type="text"
                                value={row.title}
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    title: e.target.value,
                                  })
                                }
                                placeholder="Nombre del artículo"
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[13px] font-semibold text-on-surface focus:outline-none focus:ring-primary"
                              />
                            </label>

                            <label className="sm:col-span-2 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Precio MXN *
                              </span>
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={row.priceText}
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    priceText: e.target.value,
                                    price: Number(e.target.value) || 0,
                                  })
                                }
                                className={`px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 font-mono text-[13px] font-bold text-primary focus:outline-none focus:ring-primary tabular-nums ${
                                  Number(row.priceText) > 0
                                    ? 'ring-on-surface/[0.1]'
                                    : 'ring-error'
                                }`}
                              />
                            </label>

                            <label className="sm:col-span-2 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Antes (opc.)
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={1}
                                value={row.originalPriceText}
                                placeholder="—"
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    originalPriceText: e.target.value,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[12.5px] text-on-surface-variant focus:outline-none focus:ring-primary tabular-nums"
                              />
                            </label>

                            <label className="sm:col-span-3 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Sección
                              </span>
                              <select
                                value={row.universe}
                                onChange={(e) => {
                                  const u = e.target.value as Universe;
                                  updateRow(row.tempId, {
                                    universe: u,
                                    placement:
                                      u === 'vault'
                                        ? ['boutique']
                                        : ['discovery'],
                                  });
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[12.5px] text-on-surface focus:outline-none focus:ring-primary"
                              >
                                <option value="floor">Ofertas (Público)</option>
                                <option value="vault">El Vault (Lujo)</option>
                              </select>
                            </label>

                            <label className="sm:col-span-3 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Categoría *
                              </span>
                              <input
                                type="text"
                                list="pdf-import-categories"
                                value={row.category}
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    category: e.target.value,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[12.5px] text-on-surface focus:outline-none focus:ring-primary"
                              />
                            </label>

                            <label className="sm:col-span-3 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Marca
                              </span>
                              <input
                                type="text"
                                value={row.brand}
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    brand: e.target.value,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[12.5px] text-on-surface focus:outline-none focus:ring-primary"
                              />
                            </label>

                            <label className="sm:col-span-3 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Badge / Etiqueta
                              </span>
                              <input
                                type="text"
                                value={row.badgeText}
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    badgeText: e.target.value,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[12px] text-on-surface focus:outline-none focus:ring-primary"
                              />
                            </label>

                            <label className="sm:col-span-6 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Tallas / Variantes (separadas por coma)
                              </span>
                              <input
                                type="text"
                                value={row.variantsText}
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    variantsText: e.target.value,
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[12px] text-on-surface focus:outline-none focus:ring-primary"
                              />
                            </label>

                            <label className="sm:col-span-6 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Descripción
                              </span>
                              <input
                                type="text"
                                value={row.description}
                                onChange={(e) =>
                                  updateRow(row.tempId, {
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Detalles extraídos del PDF..."
                                className="px-2.5 py-1.5 rounded-lg bg-surface-container-low ring-1 ring-on-surface/[0.1] text-[12px] text-on-surface focus:outline-none focus:ring-primary"
                              />
                            </label>
                          </div>
                        </div>

                        {/* Galería rápida de fotos extraídas del PDF para reasignar en 1 clic */}
                        {photoPickerRowId === row.tempId && (
                          <div className="mt-3 pt-3 border-t border-on-surface/[0.08]">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                                Selecciona una foto extraída del PDF (
                                {allExtractedImages.length})
                              </span>
                              <button
                                type="button"
                                onClick={() => setPhotoPickerRowId(null)}
                                className="font-mono text-[10.5px] text-primary hover:underline cursor-pointer"
                              >
                                Cerrar galería
                              </button>
                            </div>
                            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                              {allExtractedImages.map((img) => (
                                <button
                                  key={img.id}
                                  type="button"
                                  onClick={() => {
                                    updateRow(row.tempId, {
                                      imageId: img.id,
                                      customFile: undefined,
                                      customPreviewUrl: undefined,
                                    });
                                    setPhotoPickerRowId(null);
                                  }}
                                  className={`relative w-16 h-16 rounded-xl overflow-hidden shrink-0 ring-2 cursor-pointer ${
                                    row.imageId === img.id
                                      ? 'ring-primary'
                                      : 'ring-on-surface/[0.1] hover:ring-primary/50'
                                  }`}
                                >
                                  <img
                                    src={img.previewUrl}
                                    alt={`Página ${img.pageNumber}`}
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute bottom-0.5 right-0.5 px-1 rounded bg-obsidian/80 text-white font-mono text-[8.5px]">
                                    P.{img.pageNumber}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* PASO 4: PUBLICANDO EN R2 + D1 */}
          {stage === 'publishing' && (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-4">
              <span className="w-16 h-16 rounded-2xl bg-primary text-on-primary flex items-center justify-center shadow-lg">
                <MaterialIcon
                  name="cloud_upload"
                  className="text-[32px] animate-pulse"
                />
              </span>
              <h3 className="font-serif text-[24px] font-bold text-on-surface">
                Publicando catálogo en Cloudflare
              </h3>
              <p className="font-mono text-[12px] text-on-surface-variant">
                {publishStatus || 'Preparando lote...'}
              </p>
              <div className="w-full max-w-md h-2 rounded-full bg-surface-container-high overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${publishPercent}%` }}
                />
              </div>
            </div>
          )}

          {/* PASO 5: COMPLETADO */}
          {stage === 'done' && resultSummary && (
            <div className="py-12 flex flex-col items-center justify-center text-center gap-5">
              <span className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
                <MaterialIcon name="check_circle" className="text-[36px]" />
              </span>
              <div>
                <h3 className="font-serif text-[26px] font-bold text-on-surface">
                  Importación masiva completada
                </h3>
                <p className="font-body-md text-on-surface-variant mt-1">
                  Los cambios ya están sincronizados en vivo en Cloudflare D1 y
                  R2.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 w-full max-w-md">
                <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-4">
                  <span className="font-mono text-[10px] uppercase text-outline block">
                    Creados
                  </span>
                  <span className="font-mono text-[26px] font-bold text-emerald-700 tabular-nums">
                    {resultSummary.inserted}
                  </span>
                </div>
                <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-4">
                  <span className="font-mono text-[10px] uppercase text-outline block">
                    Actualizados
                  </span>
                  <span className="font-mono text-[26px] font-bold text-primary tabular-nums">
                    {resultSummary.updated}
                  </span>
                </div>
                <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-4">
                  <span className="font-mono text-[10px] uppercase text-outline block">
                    Omitidos
                  </span>
                  <span className="font-mono text-[26px] font-bold text-on-surface-variant tabular-nums">
                    {resultSummary.skipped}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setStage('upload');
                    setRows([]);
                    setResultSummary(null);
                  }}
                  className="px-5 py-2.5 rounded-full bg-surface-container-low hover:bg-surface-container-high text-on-surface font-label-md cursor-pointer transition-colors"
                >
                  Importar otro PDF
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-md uppercase font-bold cursor-pointer transition-colors"
                >
                  Ver inventario
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Pie de acciones en modo Revisión */}
        {stage === 'review' && (
          <div className="px-6 py-4 border-t border-on-surface/[0.08] bg-surface-container-lowest flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setStage('upload');
                setError(null);
              }}
              className="px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container-high text-on-surface font-label-md inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <MaterialIcon name="arrow_back" className="text-[16px]" />
              <span>Cambiar PDF</span>
            </button>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline font-mono text-[11px] text-outline">
                {stats.selected} seleccionado(s) · Modo:{' '}
                <strong className="text-on-surface">
                  {duplicateMode === 'update'
                    ? 'Actualizar duplicados'
                    : 'Solo nuevos'}
                </strong>
              </span>
              <button
                type="button"
                disabled={stats.selected === 0}
                onClick={handlePublishBatch}
                className="px-6 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-editorial"
              >
                <MaterialIcon name="cloud_upload" className="text-[18px]" />
                <span>Publicar {stats.selected} artículo(s)</span>
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
