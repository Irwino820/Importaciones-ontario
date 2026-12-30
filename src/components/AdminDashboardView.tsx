import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CATALOG } from '../data/catalog';

const AdminPdfImportModal = lazy(() =>
  import('./AdminPdfImportModal').then((mod) => ({
    default: mod.AdminPdfImportModal,
  }))
);
import {
  CouponDefinition,
  GlobalQuantityPromo,
  Product,
  QuantityPromo,
  StoreSettings,
  Universe,
} from '../types/duality';
import {
  AdminProduct,
  OwnerUser,
  createAdminProduct,
  deleteAdminProduct,
  fetchAdminProducts,
  fetchAdminSettings,
  seedInitialCatalog,
  updateAdminCoupon,
  updateAdminProduct,
  updateAdminProductPopular,
  updateAdminProductPrice,
  updateAdminSettings,
  uploadProductImageToR2,
} from '../utils/adminApi';
import { formatMXN, getProductPromoChipLabel } from '../utils/commerce';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface AdminDashboardViewProps {
  owner: OwnerUser;
  onLogout: () => void;
  onBackToStore: () => void;
  onCatalogMutated: () => void;
}

interface ProductFormState {
  id: string;
  title: string;
  brand: string;
  subtitle: string;
  category: string;
  universe: Universe;
  price: string;
  originalPrice: string;
  badgeText: string;
  isPopular: boolean;
  stockTag: string;
  shippingTag: string;
  image: string;
  imageKey: string;
  imageAlt: string;
  description: string;
  variantsText: string;
  placement: Product['placement'];
  active: boolean;
  promoMode: 'none' | 'tiered' | 'gift';
  promoTiers: { minQty: string; unitPrice: string }[];
  promoBuyQty: string;
  promoFreeQty: string;
}

const EMPTY_FORM: ProductFormState = {
  id: '',
  title: '',
  brand: 'Importaciones Ontario',
  subtitle: 'Catálogo 2026',
  category: 'Calzado ($250)',
  universe: 'floor',
  price: '250',
  originalPrice: '590',
  badgeText: '',
  isPopular: false,
  stockTag: '',
  shippingTag: '',
  image: '',
  imageKey: '',
  imageAlt: '',
  description: '',
  variantsText: 'Talla 6 (26 MX), Talla 7 (27 MX), Talla 8 (28 MX), Talla 9 (29 MX), Talla 10 (30 MX)',
  placement: ['discovery'],
  active: true,
  promoMode: 'none',
  promoTiers: [],
  promoBuyQty: '5',
  promoFreeQty: '1',
};

const PLACEMENT_OPTIONS: { id: Product['placement'][number]; label: string }[] = [
  { id: 'flash-grid', label: 'Ofertas portada' },
  { id: 'discovery', label: 'Recién llegados' },
  { id: 'combo', label: 'Conjuntos' },
  { id: 'boutique', label: 'Salón El Vault' },
];

function toDatetimeLocalValue(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  owner,
  onLogout,
  onBackToStore,
  onCatalogMutated,
}) => {
  const [adminSection, setAdminSection] = useState<'inventory' | 'settings'>(
    'inventory'
  );
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Configuración dinámica y cupones en Cloudflare D1
  const [settingsLoading, setSettingsLoading] = useState(true);
  const [settingsForm, setSettingsForm] = useState<StoreSettings | null>(null);
  const [flashEndLocal, setFlashEndLocal] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [globalPromoEnabled, setGlobalPromoEnabled] = useState(false);
  const [globalPromoMode, setGlobalPromoMode] = useState<'tiered' | 'gift'>(
    'tiered'
  );
  const [globalPromoTiers, setGlobalPromoTiers] = useState<
    { minQty: string; discountPercent: string }[]
  >([
    { minQty: '3', discountPercent: '5' },
    { minQty: '6', discountPercent: '10' },
  ]);
  const [globalPromoBuyQty, setGlobalPromoBuyQty] = useState('5');
  const [globalPromoFreeQty, setGlobalPromoFreeQty] = useState('1');
  const [savingGlobalPromo, setSavingGlobalPromo] = useState(false);
  const [coupons, setCoupons] = useState<CouponDefinition[]>([]);
  const [couponDrafts, setCouponDrafts] = useState<
    Record<string, { description: string; value: string; active: boolean }>
  >({});
  const [savingCouponCode, setSavingCouponCode] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [universeFilter, setUniverseFilter] = useState<'all' | Universe>('all');

  // Inline price edits keyed by product ID
  const [priceDrafts, setPriceDrafts] = useState<
    Record<string, { price: string; originalPrice: string }>
  >({});
  const [savingPriceId, setSavingPriceId] = useState<string | null>(null);
  const [togglingPopularId, setTogglingPopularId] = useState<string | null>(null);
  const [onlyPopularFilter, setOnlyPopularFilter] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Create / Edit drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pdfImportOpen, setPdfImportOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(EMPTY_FORM);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = 'Panel Administrativo | Importaciones Ontario';
    const robots = document.head.querySelector<HTMLMetaElement>(
      'meta[name="robots"]'
    );
    if (robots) {
      robots.setAttribute('content', 'noindex, nofollow');
    }
  }, []);

  const flashStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
  };

  const loadProducts = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminProducts();
      setProducts(list);
      const drafts: Record<string, { price: string; originalPrice: string }> = {};
      for (const item of list) {
        drafts[item.id] = {
          price: String(item.price),
          originalPrice: item.originalPrice ? String(item.originalPrice) : '',
        };
      }
      setPriceDrafts(drafts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el inventario desde SQLite / Cloudflare D1.'
      );
    } finally {
      setLoading(false);
    }
  };

  const loadSettingsAndCoupons = async () => {
    setSettingsLoading(true);
    try {
      const data = await fetchAdminSettings();
      setSettingsForm(data.settings);
      setFlashEndLocal(toDatetimeLocalValue(data.settings.flashSaleEndsAt));
      const gp = data.settings.globalQuantityPromo;
      if (gp) {
        setGlobalPromoEnabled(Boolean(gp.enabled));
        setGlobalPromoMode(gp.mode === 'gift' ? 'gift' : 'tiered');
        if (gp.tiers && gp.tiers.length > 0) {
          setGlobalPromoTiers(
            gp.tiers.map((t) => ({
              minQty: String(t.minQty),
              discountPercent: String(t.discountPercent),
            }))
          );
        }
        if (gp.buyQty) setGlobalPromoBuyQty(String(gp.buyQty));
        if (gp.freeQty) setGlobalPromoFreeQty(String(gp.freeQty));
      } else {
        setGlobalPromoEnabled(false);
      }
      setCoupons(data.coupons);
      const drafts: Record<
        string,
        { description: string; value: string; active: boolean }
      > = {};
      for (const c of data.coupons) {
        drafts[c.code] = {
          description: c.description,
          value: String(c.value),
          active: c.active !== false,
        };
      }
      setCouponDrafts(drafts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cargar la configuración desde Cloudflare D1.'
      );
    } finally {
      setSettingsLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
    void loadSettingsAndCoupons();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm || savingSettings) return;
    setSavingSettings(true);
    setError(null);
    try {
      const isoEnd = flashEndLocal
        ? new Date(flashEndLocal).toISOString()
        : settingsForm.flashSaleEndsAt;
      const saved = await updateAdminSettings({
        whatsappNumber: settingsForm.whatsappNumber,
        whatsappDisplay: settingsForm.whatsappDisplay,
        minWholesalePairs: settingsForm.minWholesalePairs,
        minLuxuryPieces: settingsForm.minLuxuryPieces,
        flashSaleEndsAt: isoEnd,
      });
      setSettingsForm(saved);
      setFlashEndLocal(toDatetimeLocalValue(saved.flashSaleEndsAt));
      onCatalogMutated();
      flashStatus('Configuración de tienda guardada en Cloudflare D1');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la configuración en D1.'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleExtendFlashSale = (hours: number) => {
    const nextIso = new Date(Date.now() + hours * 3600 * 1000).toISOString();
    setFlashEndLocal(toDatetimeLocalValue(nextIso));
    setSettingsForm((prev) =>
      prev ? { ...prev, flashSaleEndsAt: nextIso } : prev
    );
  };

  const handleSaveGlobalPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingGlobalPromo) return;

    let payload: GlobalQuantityPromo;
    if (globalPromoMode === 'tiered') {
      const tiers = globalPromoTiers
        .map((row) => ({
          minQty: Math.floor(Number(row.minQty)),
          discountPercent: Math.floor(Number(row.discountPercent)),
        }))
        .filter(
          (row) =>
            Number.isFinite(row.minQty) &&
            row.minQty >= 2 &&
            Number.isFinite(row.discountPercent) &&
            row.discountPercent >= 1 &&
            row.discountPercent <= 90
        )
        .sort((a, b) => a.minQty - b.minQty);

      if (globalPromoEnabled && tiers.length === 0) {
        setError(
          'Agrega al menos un escalón válido (mínimo 2 piezas y 1% a 90% de descuento).'
        );
        return;
      }
      payload = {
        enabled: globalPromoEnabled,
        mode: 'tiered',
        tiers,
      };
    } else {
      const buyQty = Math.floor(Number(globalPromoBuyQty));
      const freeQty = Math.floor(Number(globalPromoFreeQty));
      if (
        globalPromoEnabled &&
        (!Number.isFinite(buyQty) ||
          buyQty < 1 ||
          !Number.isFinite(freeQty) ||
          freeQty < 1)
      ) {
        setError(
          'Ingresa cantidades válidas para la promoción global de regalo (mínimo 1).'
        );
        return;
      }
      payload = {
        enabled: globalPromoEnabled,
        mode: 'gift',
        buyQty: Math.max(1, buyQty || 5),
        freeQty: Math.max(1, freeQty || 1),
      };
    }

    setSavingGlobalPromo(true);
    setError(null);
    try {
      const saved = await updateAdminSettings({
        globalQuantityPromo: payload,
      });
      setSettingsForm(saved);
      onCatalogMutated();
      flashStatus(
        payload.enabled
          ? 'Promoción global por cantidad activada en Cloudflare D1'
          : 'Promoción global por cantidad desactivada en Cloudflare D1'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la promoción global en D1.'
      );
    } finally {
      setSavingGlobalPromo(false);
    }
  };

  const handleSaveCoupon = async (coupon: CouponDefinition) => {
    const draft = couponDrafts[coupon.code];
    if (!draft) return;
    setSavingCouponCode(coupon.code);
    setError(null);
    try {
      const updated = await updateAdminCoupon(coupon.code, {
        description: draft.description,
        value:
          coupon.type === 'free-shipping' ? 0 : Math.max(0, Number(draft.value) || 0),
        active: draft.active,
      });
      setCoupons((prev) =>
        prev.map((c) => (c.code === updated.code ? updated : c))
      );
      setCouponDrafts((prev) => ({
        ...prev,
        [updated.code]: {
          description: updated.description,
          value: String(updated.value),
          active: updated.active !== false,
        },
      }));
      onCatalogMutated();
      flashStatus(`Cupón ${updated.code} actualizado en Cloudflare D1`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar el cupón.'
      );
    } finally {
      setSavingCouponCode(null);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (universeFilter !== 'all' && p.universe !== universeFilter) return false;
      if (onlyPopularFilter && !p.isPopular) return false;
      if (!q) return true;
      return `${p.id} ${p.title} ${p.brand} ${p.category} ${p.badgeText ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [products, search, universeFilter, onlyPopularFilter]);

  const existingCategories = useMemo(
    () =>
      Array.from(
        new Set(products.map((p) => p.category).filter(Boolean))
      ),
    [products]
  );

  const stats = useMemo(() => {
    const floorCount = products.filter((p) => p.universe === 'floor').length;
    const vaultCount = products.filter((p) => p.universe === 'vault').length;
    const avgPrice =
      products.length > 0
        ? Math.round(
            products.reduce((sum, p) => sum + p.price, 0) / products.length
          )
        : 0;
    return {
      total: products.length,
      floorCount,
      vaultCount,
      avgPrice,
    };
  }, [products]);

  const openCreateDrawer = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDrawerError(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (item: AdminProduct) => {
    setEditingId(item.id);
    const qp = item.quantityPromo;
    const promoMode: 'none' | 'tiered' | 'gift' =
      qp?.mode === 'tiered' || qp?.mode === 'gift' ? qp.mode : 'none';
    const promoTiers =
      qp?.mode === 'tiered' && qp.tiers?.length
        ? qp.tiers.map((t) => ({
            minQty: String(t.minQty),
            unitPrice: String(t.unitPrice),
          }))
        : [];
    setForm({
      id: item.id,
      title: item.title,
      brand: item.brand,
      subtitle: item.subtitle ?? '',
      category: item.category,
      universe: item.universe,
      price: String(item.price),
      originalPrice: item.originalPrice ? String(item.originalPrice) : '',
      badgeText: item.badgeText ?? '',
      isPopular: Boolean(item.isPopular),
      stockTag: item.stockTag ?? '',
      shippingTag: item.shippingTag ?? '',
      image: item.image,
      imageKey: item.imageKey ?? '',
      imageAlt: item.imageAlt,
      description: item.description,
      variantsText: (item.variants ?? []).join(', '),
      placement: item.placement ?? [],
      active: item.active ?? true,
      promoMode,
      promoTiers,
      promoBuyQty: qp?.buyQty ? String(qp.buyQty) : '5',
      promoFreeQty: qp?.freeQty ? String(qp.freeQty) : '1',
    });
    setDrawerError(null);
    setDrawerOpen(true);
  };

  const handleImageFileSelected = async (file?: File | null) => {
    if (!file) return;
    setDrawerError(null);
    setUploadingImage(true);
    try {
      const uploaded = await uploadProductImageToR2(file);
      setForm((prev) => ({
        ...prev,
        image: uploaded.url,
        imageKey: uploaded.key,
        imageAlt: prev.imageAlt || prev.title || file.name,
      }));
      flashStatus('Imagen subida a Cloudflare R2');
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : 'Error subiendo imagen a Cloudflare R2.'
      );
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProduct) return;

    const priceNum = Number(form.price);
    const originalNum = form.originalPrice.trim()
      ? Number(form.originalPrice)
      : undefined;

    if (!form.title.trim()) {
      setDrawerError('Escribe el nombre del artículo.');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setDrawerError('Ingresa un precio válido mayor a $0 MXN.');
      return;
    }
    if (!form.image.trim()) {
      setDrawerError('Sube una imagen a Cloudflare R2 o ingresa una URL.');
      return;
    }

    let quantityPromo: QuantityPromo = { mode: 'none' };
    if (form.promoMode === 'tiered') {
      const tiers = form.promoTiers
        .map((t) => ({
          minQty: Math.floor(Number(t.minQty)),
          unitPrice: Number(t.unitPrice),
        }))
        .filter(
          (t) =>
            Number.isFinite(t.minQty) &&
            t.minQty >= 2 &&
            Number.isFinite(t.unitPrice) &&
            t.unitPrice > 0
        )
        .sort((a, b) => a.minQty - b.minQty);

      if (tiers.length === 0) {
        setDrawerError(
          'Agrega al menos un escalón válido (mínimo 2 piezas y precio mayor a $0 MXN).'
        );
        return;
      }
      quantityPromo = { mode: 'tiered', tiers };
    } else if (form.promoMode === 'gift') {
      const buyQty = Math.floor(Number(form.promoBuyQty));
      const freeQty = Math.floor(Number(form.promoFreeQty));
      if (
        !Number.isFinite(buyQty) ||
        buyQty < 1 ||
        !Number.isFinite(freeQty) ||
        freeQty < 1
      ) {
        setDrawerError(
          'Ingresa cantidades válidas para la promoción de regalo (mínimo 1).'
        );
        return;
      }
      quantityPromo = { mode: 'gift', buyQty, freeQty };
    }

    const variants = form.variantsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload: Partial<AdminProduct> = {
      id: form.id.trim() || undefined,
      title: form.title.trim(),
      brand: form.brand.trim() || 'Importaciones Ontario',
      subtitle: form.subtitle.trim(),
      category: form.category.trim() || 'Calzado ($250)',
      universe: form.universe,
      price: priceNum,
      originalPrice:
        originalNum && Number.isFinite(originalNum) && originalNum > 0
          ? originalNum
          : undefined,
      badgeText: form.badgeText.trim(),
      isPopular: form.isPopular,
      stockTag: form.stockTag.trim(),
      shippingTag: form.shippingTag.trim(),
      image: form.image.trim(),
      imageKey: form.imageKey.trim(),
      imageAlt: form.imageAlt.trim() || form.title.trim(),
      description: form.description.trim(),
      variants,
      placement: form.placement,
      active: form.active,
      quantityPromo,
    };

    setDrawerError(null);
    setSavingProduct(true);
    try {
      if (editingId) {
        const updated = await updateAdminProduct(editingId, payload);
        setProducts((prev) =>
          prev.map((p) => (p.id === updated.id ? updated : p))
        );
        setPriceDrafts((prev) => ({
          ...prev,
          [updated.id]: {
            price: String(updated.price),
            originalPrice: updated.originalPrice
              ? String(updated.originalPrice)
              : '',
          },
        }));
        flashStatus(`Artículo actualizado: ${updated.title}`);
      } else {
        const created = await createAdminProduct(payload);
        setProducts((prev) => [created, ...prev]);
        setPriceDrafts((prev) => ({
          ...prev,
          [created.id]: {
            price: String(created.price),
            originalPrice: created.originalPrice
              ? String(created.originalPrice)
              : '',
          },
        }));
        flashStatus(`Nuevo artículo publicado: ${created.title}`);
      }
      setDrawerOpen(false);
      onCatalogMutated();
    } catch (err) {
      setDrawerError(
        err instanceof Error ? err.message : 'No se pudo guardar el artículo.'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickSavePrice = async (item: AdminProduct) => {
    const draft = priceDrafts[item.id];
    if (!draft) return;

    const nextPrice = Number(draft.price);
    const nextOriginal = draft.originalPrice.trim()
      ? Number(draft.originalPrice)
      : null;

    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      setError(`Precio inválido para ${item.title}.`);
      return;
    }

    setSavingPriceId(item.id);
    setError(null);
    try {
      const updated = await updateAdminProductPrice(
        item.id,
        nextPrice,
        nextOriginal
      );
      setProducts((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      flashStatus(`Precio actualizado: ${updated.title} → ${formatMXN(updated.price)}`);
      onCatalogMutated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo actualizar el precio.'
      );
    } finally {
      setSavingPriceId(null);
    }
  };

  const handleTogglePopular = async (item: AdminProduct) => {
    const nextPopular = !item.isPopular;
    setTogglingPopularId(item.id);
    setError(null);
    try {
      const updated = await updateAdminProductPopular(item.id, nextPopular);
      setProducts((prev) =>
        prev.map((p) => (p.id === updated.id ? updated : p))
      );
      flashStatus(
        updated.isPopular
          ? `Insignia Popular activada: ${updated.title}`
          : `Insignia Popular desactivada: ${updated.title}`
      );
      onCatalogMutated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar el estado Popular.'
      );
    } finally {
      setTogglingPopularId(null);
    }
  };

  const handleDeleteProduct = async (item: AdminProduct) => {
    setError(null);
    try {
      await deleteAdminProduct(item.id);
      setProducts((prev) => prev.filter((p) => p.id !== item.id));
      setConfirmDeleteId(null);
      flashStatus(`Artículo eliminado: ${item.title}`);
      onCatalogMutated();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo eliminar el artículo.'
      );
    }
  };

  const handleSeedFromStaticCatalog = async () => {
    if (seeding) return;
    setSeeding(true);
    setError(null);
    try {
      const res = await seedInitialCatalog(CATALOG);
      await loadProducts();
      onCatalogMutated();
      flashStatus(
        `Catálogo sincronizado en SQLite / D1 (${res.inserted} artículos nuevos)`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo importar el catálogo inicial.'
      );
    } finally {
      setSeeding(false);
    }
  };

  const togglePlacement = (slot: Product['placement'][number]) => {
    setForm((prev) => ({
      ...prev,
      placement: prev.placement.includes(slot)
        ? prev.placement.filter((p) => p !== slot)
        : [...prev.placement, slot],
    }));
  };

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col">
      {/* Header del Panel del Dueño */}
      <header className="sticky top-0 z-40 bg-obsidian text-inverse-on-surface border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-white overflow-hidden flex items-center justify-center shrink-0">
              <img
                src="/favicon.png"
                alt="Importaciones Ontario"
                className="w-full h-full object-contain p-0.5"
              />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-[18px] sm:text-[20px] font-bold leading-tight truncate">
                  Panel Administrativo
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-fixed/15 text-secondary-fixed font-mono text-[9.5px] uppercase tracking-wider">
                  <MaterialIcon name="verified_user" className="text-[12px]" />
                  Dueño
                </span>
              </div>
              <p className="font-mono text-[10.5px] text-surface-variant/65 truncate">
                {owner.email} · Cloudflare D1 (SQLite) + R2
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={onBackToStore}
              className="px-3.5 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-inverse-on-surface font-label-md flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MaterialIcon name="storefront" className="text-[17px]" />
              <span className="hidden sm:inline">Ver tienda</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="px-3.5 py-2 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <MaterialIcon name="logout" className="text-[17px]" />
              <span className="hidden sm:inline">Salir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-8 flex flex-col gap-7">
        {/* Métricas Rápidas */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-outline block">
              Total en SQLite / D1
            </span>
            <span className="font-mono text-[28px] font-bold text-on-surface mt-1 block tabular-nums">
              {stats.total}
            </span>
          </div>
          <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-outline block">
              Catálogo Público (Ofertas)
            </span>
            <span className="font-mono text-[28px] font-bold text-primary mt-1 block tabular-nums">
              {stats.floorCount}
            </span>
          </div>
          <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-outline block">
              El Vault (Lujo Privado)
            </span>
            <span className="font-mono text-[28px] font-bold text-tertiary mt-1 block tabular-nums">
              {stats.vaultCount}
            </span>
          </div>
          <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-outline block">
              Precio Promedio
            </span>
            <span className="font-mono text-[24px] font-bold text-on-surface mt-1.5 block tabular-nums">
              {formatMXN(stats.avgPrice)}
            </span>
          </div>
        </section>

        {/* Banner de Migración Inicial si PostgreSQL está vacío */}
        {!loading && products.length === 0 && !error && (
          <div className="rounded-2xl bg-obsidian text-inverse-on-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-fixed block">
                Base de Datos Lista
              </span>
              <h2 className="font-serif text-[22px] font-bold mt-1">
                Tu catálogo en SQLite / Cloudflare D1 está vacío
              </h2>
              <p className="font-body-md text-surface-variant/80 mt-1">
                Puedes importar los {CATALOG.length} artículos actuales en un
                clic para comenzar a cambiar precios o subir nuevos productos.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedFromStaticCatalog}
              className="px-5 py-3 rounded-full bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md uppercase font-bold whitespace-nowrap cursor-pointer shrink-0 disabled:opacity-60"
            >
              {seeding
                ? 'Importando...'
                : `Importar ${CATALOG.length} artículos`}
            </button>
          </div>
        )}

        {/* Alertas */}
        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-error-container text-on-error-container px-5 py-3.5 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-[13.5px] font-medium">
              <MaterialIcon name="error" className="text-[20px] shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-on-error-container/70 hover:text-on-error-container cursor-pointer"
            >
              <MaterialIcon name="close" className="text-[18px]" />
            </button>
          </div>
        )}

        {/* Selector de Sección del Panel */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-full bg-surface-container-high ring-1 ring-on-surface/[0.08]">
            <button
              type="button"
              onClick={() => setAdminSection('inventory')}
              className={`px-4 py-2 rounded-full font-label-md flex items-center gap-2 transition-colors cursor-pointer ${
                adminSection === 'inventory'
                  ? 'bg-obsidian text-inverse-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <MaterialIcon name="inventory_2" className="text-[17px]" />
              <span>Inventario ({stats.total})</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminSection('settings')}
              className={`px-4 py-2 rounded-full font-label-md flex items-center gap-2 transition-colors cursor-pointer ${
                adminSection === 'settings'
                  ? 'bg-obsidian text-inverse-on-surface shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <MaterialIcon name="tune" className="text-[17px]" />
              <span>Configuración y Cupones (D1)</span>
            </button>
          </div>
          {settingsForm && (
            <span className="font-mono text-[11px] text-outline">
              WhatsApp activo: {settingsForm.whatsappDisplay} · Mayoreo:{' '}
              {settingsForm.minWholesalePairs} pares
            </span>
          )}
        </section>

        {adminSection === 'settings' ? (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Configuración General de la Tienda (store_settings) */}
            <form
              onSubmit={handleSaveSettings}
              className="lg:col-span-6 rounded-[24px] bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-6 flex flex-col gap-5 shadow-xs"
            >
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary block">
                  Tabla store_settings · Cloudflare D1
                </span>
                <h2 className="font-serif text-[22px] font-bold text-on-surface mt-0.5">
                  Parámetros de la Tienda
                </h2>
                <p className="font-body-sm text-on-surface-variant mt-1">
                  Todos los números visibles en la tienda (WhatsApp, mínimos de
                  mayoreo, El Vault y reloj de Venta Flash) se leen en vivo desde
                  estos campos.
                </p>
              </div>

              {settingsLoading || !settingsForm ? (
                <p className="font-body-sm text-on-surface-variant py-6">
                  Cargando parámetros desde Cloudflare D1...
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                        WhatsApp (10 dígitos)
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={settingsForm.whatsappNumber}
                        onChange={(e) =>
                          setSettingsForm((prev) =>
                            prev
                              ? { ...prev, whatsappNumber: e.target.value }
                              : prev
                          )
                        }
                        className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] text-on-surface focus:outline-none focus:ring-primary"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                        Formato visible
                      </span>
                      <input
                        type="text"
                        value={settingsForm.whatsappDisplay}
                        onChange={(e) =>
                          setSettingsForm((prev) =>
                            prev
                              ? { ...prev, whatsappDisplay: e.target.value }
                              : prev
                          )
                        }
                        className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] text-on-surface focus:outline-none focus:ring-primary"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                        Mínimo Mayoreo (pares)
                      </span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={settingsForm.minWholesalePairs}
                        onChange={(e) =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  minWholesalePairs: Math.max(
                                    1,
                                    Number(e.target.value) || 1
                                  ),
                                }
                              : prev
                          )
                        }
                        className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] font-semibold text-on-surface focus:outline-none focus:ring-primary tabular-nums"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                        Mínimo El Vault (piezas)
                      </span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={settingsForm.minLuxuryPieces}
                        onChange={(e) =>
                          setSettingsForm((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  minLuxuryPieces: Math.max(
                                    1,
                                    Number(e.target.value) || 1
                                  ),
                                }
                              : prev
                          )
                        }
                        className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] font-semibold text-on-surface focus:outline-none focus:ring-primary tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                        Cierre del Reloj de Venta Flash
                      </span>
                      <input
                        type="datetime-local"
                        value={flashEndLocal}
                        onChange={(e) => setFlashEndLocal(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] text-on-surface focus:outline-none focus:ring-primary"
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {[6, 12, 24, 48].map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => handleExtendFlashSale(h)}
                          className="px-3 py-1 rounded-full bg-surface-container-low hover:bg-surface-container-high ring-1 ring-on-surface/[0.08] font-mono text-[11px] text-on-surface-variant cursor-pointer transition-colors"
                        >
                          +{h} horas desde ahora
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSettings}
                      className="px-6 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md transition-editorial cursor-pointer disabled:opacity-60"
                    >
                      {savingSettings
                        ? 'Guardando en D1...'
                        : 'Guardar configuración'}
                    </button>
                  </div>
                </>
              )}
            </form>

            {/* Editor de Cupones Promocionales (coupons) */}
            <div className="lg:col-span-6 rounded-[24px] bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-6 flex flex-col gap-4 shadow-xs">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-tertiary block">
                  Tabla coupons · Cloudflare D1
                </span>
                <h2 className="font-serif text-[22px] font-bold text-on-surface mt-0.5">
                  Cupones Promocionales
                </h2>
                <p className="font-body-sm text-on-surface-variant mt-1">
                  Ajusta el porcentaje de descuento, texto o estado activo de
                  cada cupón. Los cambios se reflejan en el encabezado, pie y
                  bolsa al instante.
                </p>
              </div>

              {settingsLoading ? (
                <p className="font-body-sm text-on-surface-variant py-6">
                  Cargando cupones desde Cloudflare D1...
                </p>
              ) : (
                <div className="flex flex-col gap-3.5">
                  {coupons.map((coupon) => {
                    const draft = couponDrafts[coupon.code] ?? {
                      description: coupon.description,
                      value: String(coupon.value),
                      active: coupon.active !== false,
                    };
                    return (
                      <div
                        key={coupon.code}
                        className="p-4 rounded-2xl bg-surface-container-low/70 ring-1 ring-on-surface/[0.08] flex flex-col gap-3"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[13px] font-bold text-on-surface">
                              {coupon.code}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-mono text-[9.5px] uppercase font-semibold ${
                                coupon.requiresVault
                                  ? 'bg-obsidian text-secondary-fixed'
                                  : 'bg-primary/10 text-primary'
                              }`}
                            >
                              {coupon.requiresVault
                                ? 'El Vault'
                                : coupon.type === 'free-shipping'
                                ? 'Envío'
                                : 'Ofertas'}
                            </span>
                          </div>

                          <label className="inline-flex items-center gap-2 cursor-pointer font-mono text-[11px] text-on-surface-variant">
                            <input
                              type="checkbox"
                              checked={draft.active}
                              onChange={(e) =>
                                setCouponDrafts((prev) => ({
                                  ...prev,
                                  [coupon.code]: {
                                    ...draft,
                                    active: e.target.checked,
                                  },
                                }))
                              }
                              className="accent-primary w-4 h-4"
                            />
                            <span>{draft.active ? 'Activo' : 'Pausado'}</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                          <input
                            type="text"
                            value={draft.description}
                            onChange={(e) =>
                              setCouponDrafts((prev) => ({
                                ...prev,
                                [coupon.code]: {
                                  ...draft,
                                  description: e.target.value,
                                },
                              }))
                            }
                            aria-label={`Descripción de ${coupon.code}`}
                            className="sm:col-span-8 px-3 py-2 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[13px] text-on-surface focus:outline-none focus:ring-primary"
                          />

                          {coupon.type !== 'free-shipping' ? (
                            <label className="sm:col-span-4 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1]">
                              <input
                                type="number"
                                min={0}
                                max={99}
                                step={1}
                                value={draft.value}
                                onChange={(e) =>
                                  setCouponDrafts((prev) => ({
                                    ...prev,
                                    [coupon.code]: {
                                      ...draft,
                                      value: e.target.value,
                                    },
                                  }))
                                }
                                aria-label={`Porcentaje de ${coupon.code}`}
                                className="w-full bg-transparent font-mono text-[13px] font-bold text-on-surface focus:outline-none tabular-nums"
                              />
                              <span className="font-mono text-[12px] text-outline">
                                %
                              </span>
                            </label>
                          ) : (
                            <div className="sm:col-span-4 flex items-center justify-center px-3 py-2 rounded-xl bg-surface-container-high/60 font-mono text-[11px] text-on-surface-variant">
                              Envío promocional
                            </div>
                          )}
                        </div>

                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={savingCouponCode === coupon.code}
                            onClick={() => handleSaveCoupon(coupon)}
                            className="px-4 py-1.5 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-sm uppercase font-bold transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {savingCouponCode === coupon.code
                              ? 'Guardando...'
                              : 'Guardar cupón'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Promoción Global por Cantidad (Piezas Surtidas en Bolsa) */}
            <form
              onSubmit={handleSaveGlobalPromo}
              className="lg:col-span-12 rounded-[24px] bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-6 flex flex-col gap-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-700 block">
                    Mayoreo Surtido · store_settings.global_quantity_promo
                  </span>
                  <h2 className="font-serif text-[22px] font-bold text-on-surface mt-0.5">
                    Promoción Global por Cantidad (Piezas Surtidas)
                  </h2>
                  <p className="font-body-sm text-on-surface-variant mt-1 max-w-2xl">
                    Activa una regla automática en toda la bolsa cuando el
                    cliente combina cualquier modelo: descuento porcentual
                    escalonado por total de piezas, o pieza(s) surtida(s) de
                    regalo. También puedes configurar precios escalonados o
                    regalos individuales al editar cada artículo.
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={globalPromoEnabled}
                  onClick={() => setGlobalPromoEnabled((prev) => !prev)}
                  className={`px-4 py-2 rounded-full font-mono text-[11px] uppercase font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 ${
                    globalPromoEnabled
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-surface-container-high text-on-surface-variant ring-1 ring-on-surface/[0.08]'
                  }`}
                >
                  <MaterialIcon
                    name={globalPromoEnabled ? 'toggle_on' : 'toggle_off'}
                    className="text-[20px]"
                  />
                  <span>
                    {globalPromoEnabled
                      ? 'Promo Global Activa'
                      : 'Promo Global Apagada'}
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGlobalPromoMode('tiered')}
                  className={`px-4 py-2 rounded-full font-label-md flex items-center gap-1.5 transition-colors cursor-pointer ${
                    globalPromoMode === 'tiered'
                      ? 'bg-obsidian text-secondary-fixed shadow-xs'
                      : 'bg-surface-container-low text-on-surface-variant ring-1 ring-on-surface/[0.08]'
                  }`}
                >
                  <MaterialIcon name="percent" className="text-[16px]" />
                  <span>Descuento escalonado (%)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGlobalPromoMode('gift')}
                  className={`px-4 py-2 rounded-full font-label-md flex items-center gap-1.5 transition-colors cursor-pointer ${
                    globalPromoMode === 'gift'
                      ? 'bg-obsidian text-secondary-fixed shadow-xs'
                      : 'bg-surface-container-low text-on-surface-variant ring-1 ring-on-surface/[0.08]'
                  }`}
                >
                  <MaterialIcon name="redeem" className="text-[16px]" />
                  <span>Pieza(s) de regalo surtidas</span>
                </button>
              </div>

              {globalPromoMode === 'tiered' ? (
                <div className="flex flex-col gap-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {globalPromoTiers.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-2xl bg-surface-container-low/75 ring-1 ring-on-surface/[0.08] flex items-end gap-2.5"
                      >
                        <label className="flex-1 flex flex-col gap-1">
                          <span className="font-mono text-[9.5px] uppercase text-outline">
                            Desde (pzas)
                          </span>
                          <input
                            type="number"
                            min={2}
                            step={1}
                            value={row.minQty}
                            onChange={(e) =>
                              setGlobalPromoTiers((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, minQty: e.target.value }
                                    : r
                                )
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[13px] font-bold text-on-surface focus:outline-none focus:ring-primary tabular-nums"
                          />
                        </label>
                        <label className="flex-1 flex flex-col gap-1">
                          <span className="font-mono text-[9.5px] uppercase text-outline">
                            Descuento (%)
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={90}
                            step={1}
                            value={row.discountPercent}
                            onChange={(e) =>
                              setGlobalPromoTiers((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? { ...r, discountPercent: e.target.value }
                                    : r
                                )
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[13px] font-bold text-emerald-700 focus:outline-none focus:ring-primary tabular-nums"
                          />
                        </label>
                        {globalPromoTiers.length > 1 && (
                          <button
                            type="button"
                            aria-label="Eliminar escalón global"
                            onClick={() =>
                              setGlobalPromoTiers((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="w-9 h-9 rounded-full bg-surface-container-lowest hover:bg-error-container hover:text-on-error-container flex items-center justify-center text-outline cursor-pointer shrink-0 transition-colors"
                          >
                            <MaterialIcon
                              name="delete_outline"
                              className="text-[17px]"
                            />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setGlobalPromoTiers((prev) => [
                          ...prev,
                          {
                            minQty: String(
                              Math.max(
                                3,
                                (Number(prev[prev.length - 1]?.minQty) || 3) + 3
                              )
                            ),
                            discountPercent: String(
                              Math.min(
                                50,
                                (Number(
                                  prev[prev.length - 1]?.discountPercent
                                ) || 5) + 5
                              )
                            ),
                          },
                        ])
                      }
                      className="px-4 py-2 rounded-full bg-surface-container-low hover:bg-surface-container-high ring-1 ring-on-surface/[0.08] font-mono text-[11px] uppercase font-semibold text-on-surface inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <MaterialIcon name="add" className="text-[15px]" />
                      <span>Agregar escalón</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 max-w-lg gap-4">
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                      Por cada (piezas surtidas)
                    </span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={globalPromoBuyQty}
                      onChange={(e) => setGlobalPromoBuyQty(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[14px] font-bold text-on-surface focus:outline-none focus:ring-primary tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                      Piezas de regalo gratis
                    </span>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={globalPromoFreeQty}
                      onChange={(e) => setGlobalPromoFreeQty(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[14px] font-bold text-emerald-700 focus:outline-none focus:ring-primary tabular-nums"
                    />
                  </label>
                </div>
              )}

              <div className="pt-2 border-t border-on-surface/[0.07] flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[11px] text-outline">
                  {globalPromoEnabled
                    ? globalPromoMode === 'gift'
                      ? `Vista previa: Por cada ${globalPromoBuyQty || '?'} piezas surtidas en bolsa → +${globalPromoFreeQty || '?'} de regalo`
                      : `Vista previa: ${globalPromoTiers
                          .map(
                            (t) =>
                              `${t.minQty || '?'}+ pzas (-${t.discountPercent || '?'}%)`
                          )
                          .join(' · ')}`
                    : 'Actualmente apagada: solo aplican promociones individuales por artículo (si las configuraste).'}
                </span>
                <button
                  type="submit"
                  disabled={savingGlobalPromo}
                  className="px-6 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md transition-editorial cursor-pointer disabled:opacity-60"
                >
                  {savingGlobalPromo
                    ? 'Guardando en D1...'
                    : 'Guardar promoción global'}
                </button>
              </div>
            </form>
          </section>
        ) : (
          <>
        {/* Barra de Controles */}
        <section className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[260px]">
            <div className="flex items-center h-11 px-4 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] focus-within:ring-primary w-full sm:w-80">
              <MaterialIcon name="search" className="text-outline text-[19px] mr-2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, SKU o categoría..."
                aria-label="Buscar artículos en el panel"
                className="w-full bg-transparent text-[13.5px] text-on-surface placeholder:text-outline focus:outline-none"
              />
            </div>

            <div className="inline-flex p-1 rounded-full bg-surface-container-high ring-1 ring-on-surface/[0.07]">
              {(['all', 'floor', 'vault'] as const).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUniverseFilter(u)}
                  className={`px-3.5 py-1.5 rounded-full font-label-sm uppercase transition-colors cursor-pointer ${
                    universeFilter === u
                      ? 'bg-obsidian text-inverse-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {u === 'all' ? 'Todos' : u === 'floor' ? 'Ofertas' : 'El Vault'}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={onlyPopularFilter}
              onClick={() => setOnlyPopularFilter((prev) => !prev)}
              className={`px-3.5 py-2 rounded-full font-label-sm uppercase inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                onlyPopularFilter
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-on-surface-variant hover:text-primary'
              }`}
            >
              <MaterialIcon
                name="local_fire_department"
                filled={onlyPopularFilter}
                className={`text-[15px] ${
                  onlyPopularFilter ? 'text-secondary-fixed' : ''
                }`}
              />
              <span>
                Populares ({products.filter((p) => p.isPopular).length})
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {products.length > 0 && products.length < CATALOG.length && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedFromStaticCatalog}
                className="px-4 py-2.5 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] hover:ring-on-surface/25 font-label-md text-on-surface cursor-pointer transition-colors"
              >
                {seeding ? 'Sincronizando...' : 'Sincronizar base'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setPdfImportOpen(true)}
              className="py-2.5 px-4 rounded-full bg-obsidian hover:bg-obsidian-elevated text-secondary-fixed ring-1 ring-on-surface/[0.12] font-label-md uppercase font-bold shadow-xs flex items-center gap-2 active:scale-[0.98] transition-editorial cursor-pointer"
            >
              <MaterialIcon name="picture_as_pdf" className="text-[18px]" />
              <span>Importar PDF</span>
            </button>
            <button
              type="button"
              onClick={openCreateDrawer}
              className="group py-2.5 pl-5 pr-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md flex items-center gap-2.5 active:scale-[0.98] transition-editorial cursor-pointer"
            >
              <span>Subir artículo</span>
              <span className="w-7 h-7 rounded-full bg-white/15 flex items-center justify-center">
                <MaterialIcon name="add" className="text-[17px]" />
              </span>
            </button>
          </div>
        </section>

        {/* Lista / Tabla de Inventario con Edición Rápida de Precios */}
        <section className="rounded-[24px] bg-surface-container-lowest ring-1 ring-on-surface/[0.08] overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-12 text-center text-on-surface-variant font-body-md">
              Cargando inventario desde SQLite / Cloudflare D1...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-12 text-center flex flex-col items-center gap-2">
              <MaterialIcon name="inventory_2" className="text-[36px] text-outline" />
              <p className="font-label-lg text-on-surface">
                No hay artículos que coincidan con tu búsqueda
              </p>
            </div>
          ) : (
            <div className="divide-y divide-on-surface/[0.07]">
              {filteredProducts.map((item) => {
                const draft = priceDrafts[item.id] ?? {
                  price: String(item.price),
                  originalPrice: item.originalPrice
                    ? String(item.originalPrice)
                    : '',
                };
                const priceChanged =
                  Number(draft.price) !== item.price ||
                  (draft.originalPrice.trim()
                    ? Number(draft.originalPrice)
                    : undefined) !== item.originalPrice;

                return (
                  <div
                    key={item.id}
                    className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-container-low/40 transition-colors"
                  >
                    {/* Foto + Info */}
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-surface-container shrink-0 ring-1 ring-on-surface/[0.07]">
                        <SafeImage
                          src={item.image}
                          alt={item.imageAlt}
                          fallbackIcon={item.fallbackIcon}
                          darkFallback={item.universe === 'vault'}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-md font-mono text-[10px] uppercase font-semibold ${
                              item.universe === 'vault'
                                ? 'bg-obsidian text-secondary-fixed'
                                : 'bg-primary/10 text-primary'
                            }`}
                          >
                            {item.universe === 'vault' ? 'El Vault' : 'Ofertas'}
                          </span>
                          <span className="font-mono text-[11px] text-outline">
                            {item.id}
                          </span>
                          <span className="text-[11px] text-on-surface-variant">
                            · {item.category}
                          </span>
                          {getProductPromoChipLabel(item) && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 font-mono text-[10px] font-semibold">
                              <MaterialIcon
                                name={
                                  item.quantityPromo?.mode === 'gift'
                                    ? 'redeem'
                                    : 'sell'
                                }
                                className="text-[12px]"
                              />
                              <span>{getProductPromoChipLabel(item)}</span>
                            </span>
                          )}
                        </div>
                        <p className="font-label-lg text-[15px] text-on-surface font-bold truncate mt-0.5">
                          {item.title}
                        </p>
                        <p className="text-[12px] text-outline truncate">
                          {item.brand}
                          {item.imageKey ? ' · R2' : ''}
                        </p>
                      </div>
                    </div>

                    {/* Editor Rápido de Precio + Acciones */}
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <div className="flex items-center gap-2">
                        <label className="flex flex-col">
                          <span className="font-mono text-[9.5px] uppercase text-outline mb-0.5">
                            Precio MXN
                          </span>
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={draft.price}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [item.id]: {
                                  ...draft,
                                  price: e.target.value,
                                },
                              }))
                            }
                            className="w-28 px-3 py-1.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] font-semibold text-on-surface focus:outline-none focus:ring-primary tabular-nums"
                          />
                        </label>

                        <label className="flex flex-col">
                          <span className="font-mono text-[9.5px] uppercase text-outline mb-0.5">
                            Antes (opc.)
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={draft.originalPrice}
                            placeholder="—"
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({
                                ...prev,
                                [item.id]: {
                                  ...draft,
                                  originalPrice: e.target.value,
                                },
                              }))
                            }
                            className="w-24 px-3 py-1.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13px] text-on-surface-variant focus:outline-none focus:ring-primary tabular-nums"
                          />
                        </label>
                      </div>

                      <div className="flex items-center gap-1.5 self-end">
                        <button
                          type="button"
                          aria-pressed={Boolean(item.isPopular)}
                          disabled={togglingPopularId === item.id}
                          onClick={() => handleTogglePopular(item)}
                          title={
                            item.isPopular
                              ? 'Quitar insignia Popular'
                              : 'Activar insignia Popular'
                          }
                          className={`px-3 py-2 rounded-full font-label-sm uppercase font-bold inline-flex items-center gap-1 transition-editorial cursor-pointer disabled:opacity-60 ${
                            item.isPopular
                              ? 'bg-primary text-on-primary shadow-xs'
                              : 'bg-surface-container-low text-on-surface-variant hover:text-primary ring-1 ring-on-surface/[0.08]'
                          }`}
                        >
                          <MaterialIcon
                            name="local_fire_department"
                            filled={Boolean(item.isPopular)}
                            className={`text-[15px] ${
                              item.isPopular ? 'text-secondary-fixed' : ''
                            }`}
                          />
                          <span>Popular</span>
                        </button>

                        <button
                          type="button"
                          disabled={!priceChanged || savingPriceId === item.id}
                          onClick={() => handleQuickSavePrice(item)}
                          className={`px-3.5 py-2 rounded-full font-label-sm uppercase font-bold transition-editorial cursor-pointer ${
                            priceChanged
                              ? 'bg-primary text-on-primary hover:bg-primary-container shadow-xs'
                              : 'bg-surface-container-low text-outline cursor-not-allowed'
                          }`}
                        >
                          {savingPriceId === item.id ? 'Guardando...' : 'Guardar'}
                        </button>

                        <button
                          type="button"
                          aria-label={`Editar ${item.title}`}
                          onClick={() => openEditDrawer(item)}
                          className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer transition-colors"
                        >
                          <MaterialIcon name="edit" className="text-[18px]" />
                        </button>

                        {confirmDeleteId === item.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(item)}
                            className="px-3 py-2 rounded-full bg-error text-on-error font-label-sm uppercase font-bold cursor-pointer"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Eliminar ${item.title}`}
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-error-container hover:text-on-error-container flex items-center justify-center text-outline cursor-pointer transition-colors"
                          >
                            <MaterialIcon
                              name="delete_outline"
                              className="text-[18px]"
                            />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
          </>
        )}
      </main>

      {/* Drawer para Subir / Editar Artículo con Cloudflare R2 */}
      <AnimatePresence>
        {drawerOpen && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label={editingId ? 'Editar artículo' : 'Subir nuevo artículo'}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-obsidian/65 backdrop-blur-sm"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-xl bg-surface h-[100dvh] flex flex-col shadow-2xl border-l border-on-surface/[0.08]"
            >
              <div className="px-6 py-5 border-b border-on-surface/[0.08] bg-surface-container-lowest flex items-center justify-between">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-primary block">
                    Cloudflare D1 (SQLite) + Cloudflare R2
                  </span>
                  <h2 className="font-serif text-[22px] font-bold text-on-surface">
                    {editingId ? 'Editar artículo' : 'Subir nuevo artículo'}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar formulario"
                  onClick={() => setDrawerOpen(false)}
                  className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container-high flex items-center justify-center cursor-pointer"
                >
                  <MaterialIcon name="close" className="text-[19px]" />
                </button>
              </div>

              <form
                id="admin-product-form"
                onSubmit={handleSaveProduct}
                className="flex-1 overflow-y-auto p-6 flex flex-col gap-5"
              >
                {/* Carga de Imagen a Cloudflare R2 */}
                <div className="p-4 rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10.5px] uppercase tracking-wider text-on-surface font-semibold">
                      Fotografía del artículo (Cloudflare R2)
                    </span>
                    {form.imageKey && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700">
                        Alojado en R2
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="w-24 h-24 rounded-2xl overflow-hidden bg-surface-container ring-1 ring-on-surface/[0.08] shrink-0">
                      {form.image ? (
                        <SafeImage
                          src={form.image}
                          alt={form.imageAlt || form.title || 'Vista previa'}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-outline">
                          <MaterialIcon name="add_photo_alternate" className="text-[30px]" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 flex flex-col gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          void handleImageFileSelected(e.target.files?.[0])
                        }
                      />
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full py-2.5 px-4 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-md uppercase font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <MaterialIcon
                          name={uploadingImage ? 'hourglass_top' : 'cloud_upload'}
                          className="text-[18px]"
                        />
                        <span>
                          {uploadingImage
                            ? 'Subiendo a Cloudflare R2...'
                            : 'Subir foto a Cloudflare R2'}
                        </span>
                      </button>
                      <span className="text-[11.5px] text-outline">
                        JPG, PNG o WebP (máx. 8 MB). O pega una URL directa abajo:
                      </span>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={form.image}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, image: e.target.value }))
                    }
                    placeholder="https://cdn.importacionesontario.mx/products/..."
                    className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.08] font-mono text-[12px] text-on-surface focus:outline-none focus:ring-primary"
                  />
                </div>

                {/* Campos Principales */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Título del artículo *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="Ej. Tenis Económicos · SKU 055"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[14px] focus:outline-none focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Sección *
                    </label>
                    <select
                      value={form.universe}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          universe: e.target.value as Universe,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[14px] focus:outline-none focus:ring-primary"
                    >
                      <option value="floor">Ofertas (Público)</option>
                      <option value="vault">El Vault (Lujo VIP)</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Categoría *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.category}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, category: e.target.value }))
                      }
                      placeholder="Calzado ($250), Ropa, Bolsos y Lujo"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[14px] focus:outline-none focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Precio MXN *
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      required
                      value={form.price}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, price: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[14px] font-bold text-primary focus:outline-none focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Precio anterior MXN (opc.)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.originalPrice}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          originalPrice: e.target.value,
                        }))
                      }
                      placeholder="590"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[14px] focus:outline-none focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Marca
                    </label>
                    <input
                      type="text"
                      value={form.brand}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, brand: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[14px] focus:outline-none focus:ring-primary"
                    />
                  </div>

                  <div>
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Badge / SKU visible
                    </label>
                    <input
                      type="text"
                      value={form.badgeText}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, badgeText: e.target.value }))
                      }
                      placeholder="SKU 055"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[13px] focus:outline-none focus:ring-primary"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Tallas / Variantes (separadas por coma)
                    </label>
                    <input
                      type="text"
                      value={form.variantsText}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          variantsText: e.target.value,
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[13.5px] focus:outline-none focus:ring-primary"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1">
                      Descripción
                    </label>
                    <textarea
                      rows={3}
                      value={form.description}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      placeholder="Describe materiales, tallas disponibles y condiciones..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.1] text-[13.5px] focus:outline-none focus:ring-primary resize-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={form.isPopular}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          isPopular: !prev.isPopular,
                        }))
                      }
                      className={`w-full px-4 py-3 rounded-2xl ring-1 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        form.isPopular
                          ? 'bg-primary/10 ring-primary/35 text-on-surface'
                          : 'bg-surface-container-low ring-on-surface/[0.08] text-on-surface-variant'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 text-left">
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                            form.isPopular
                              ? 'bg-primary text-secondary-fixed'
                              : 'bg-surface-container-high text-outline'
                          }`}
                        >
                          <MaterialIcon
                            name="local_fire_department"
                            filled={form.isPopular}
                            className="text-[19px]"
                          />
                        </span>
                        <span>
                          <span className="font-label-md text-on-surface block">
                            Insignia Popular en imagen
                          </span>
                          <span className="font-body-sm text-outline block">
                            Muestra el banner “Popular” con fuego en la esquina superior izquierda
                          </span>
                        </span>
                      </span>
                      <span
                        className={`px-3 py-1 rounded-full font-mono text-[10.5px] uppercase font-bold shrink-0 ${
                          form.isPopular
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-high text-outline'
                        }`}
                      >
                        {form.isPopular ? 'Activo' : 'Inactivo'}
                      </span>
                    </button>
                  </div>

                  {/* Promoción por cantidad individual del artículo */}
                  <div className="sm:col-span-2 p-4 rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.09] flex flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-700 font-semibold block">
                          Promoción por cantidad (este artículo)
                        </span>
                        <span className="font-body-sm text-outline">
                          Elige precios escalonados por pieza o pieza(s) de regalo al comprar por volumen.
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-full bg-surface-container-low ring-1 ring-on-surface/[0.07]">
                      {(
                        [
                          { id: 'none', label: 'Sin promo' },
                          { id: 'tiered', label: 'Escalonado' },
                          { id: 'gift', label: 'De regalo' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              promoMode: opt.id,
                              promoTiers:
                                opt.id === 'tiered' &&
                                prev.promoTiers.length === 0
                                  ? [
                                      {
                                        minQty: '3',
                                        unitPrice: String(
                                          Math.max(
                                            1,
                                            Math.round(
                                              (Number(prev.price) || 250) * 0.9
                                            )
                                          )
                                        ),
                                      },
                                      {
                                        minQty: '6',
                                        unitPrice: String(
                                          Math.max(
                                            1,
                                            Math.round(
                                              (Number(prev.price) || 250) * 0.8
                                            )
                                          )
                                        ),
                                      },
                                    ]
                                  : prev.promoTiers,
                            }))
                          }
                          className={`py-2 px-2 rounded-full font-mono text-[10.5px] uppercase font-bold transition-colors cursor-pointer ${
                            form.promoMode === opt.id
                              ? 'bg-obsidian text-secondary-fixed shadow-xs'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {form.promoMode === 'tiered' && (
                      <div className="flex flex-col gap-2.5">
                        {form.promoTiers.map((tier, idx) => (
                          <div
                            key={idx}
                            className="flex items-end gap-2 bg-surface-container-low/75 p-2.5 rounded-xl ring-1 ring-on-surface/[0.06]"
                          >
                            <label className="flex-1 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Desde (pzas)
                              </span>
                              <input
                                type="number"
                                min={2}
                                step={1}
                                value={tier.minQty}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    promoTiers: prev.promoTiers.map((r, i) =>
                                      i === idx
                                        ? { ...r, minQty: e.target.value }
                                        : r
                                    ),
                                  }))
                                }
                                className="w-full px-3 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[13px] font-bold focus:outline-none focus:ring-primary tabular-nums"
                              />
                            </label>
                            <label className="flex-1 flex flex-col gap-0.5">
                              <span className="font-mono text-[9.5px] uppercase text-outline">
                                Precio c/u (MXN)
                              </span>
                              <input
                                type="number"
                                min={1}
                                step={1}
                                value={tier.unitPrice}
                                onChange={(e) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    promoTiers: prev.promoTiers.map((r, i) =>
                                      i === idx
                                        ? { ...r, unitPrice: e.target.value }
                                        : r
                                    ),
                                  }))
                                }
                                className="w-full px-3 py-1.5 rounded-lg bg-surface-container-lowest ring-1 ring-on-surface/[0.1] font-mono text-[13px] font-bold text-emerald-700 focus:outline-none focus:ring-primary tabular-nums"
                              />
                            </label>
                            {form.promoTiers.length > 1 && (
                              <button
                                type="button"
                                aria-label="Quitar escalón"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    promoTiers: prev.promoTiers.filter(
                                      (_, i) => i !== idx
                                    ),
                                  }))
                                }
                                className="w-8 h-8 rounded-full bg-surface-container-lowest hover:bg-error-container hover:text-on-error-container flex items-center justify-center text-outline cursor-pointer shrink-0"
                              >
                                <MaterialIcon
                                  name="delete_outline"
                                  className="text-[16px]"
                                />
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              promoTiers: [
                                ...prev.promoTiers,
                                {
                                  minQty: String(
                                    (Number(
                                      prev.promoTiers[
                                        prev.promoTiers.length - 1
                                      ]?.minQty
                                    ) || 6) + 6
                                  ),
                                  unitPrice: String(
                                    Math.max(
                                      1,
                                      Math.round(
                                        (Number(
                                          prev.promoTiers[
                                            prev.promoTiers.length - 1
                                          ]?.unitPrice
                                        ) ||
                                          Number(prev.price) ||
                                          250) * 0.9
                                      )
                                    )
                                  ),
                                },
                              ],
                            }))
                          }
                          className="self-start px-3.5 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container-high ring-1 ring-on-surface/[0.08] font-mono text-[10.5px] uppercase font-semibold text-on-surface inline-flex items-center gap-1 cursor-pointer"
                        >
                          <MaterialIcon name="add" className="text-[14px]" />
                          <span>Agregar escalón</span>
                        </button>
                      </div>
                    )}

                    {form.promoMode === 'gift' && (
                      <div className="grid grid-cols-2 gap-3">
                        <label className="flex flex-col gap-1">
                          <span className="font-mono text-[9.5px] uppercase text-outline">
                            Al comprar (pzas)
                          </span>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={form.promoBuyQty}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                promoBuyQty: e.target.value,
                              }))
                            }
                            className="px-3 py-2 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13.5px] font-bold focus:outline-none focus:ring-primary tabular-nums"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="font-mono text-[9.5px] uppercase text-outline">
                            Lleva de regalo (pzas)
                          </span>
                          <input
                            type="number"
                            min={1}
                            step={1}
                            value={form.promoFreeQty}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                promoFreeQty: e.target.value,
                              }))
                            }
                            className="px-3 py-2 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.1] font-mono text-[13.5px] font-bold text-emerald-700 focus:outline-none focus:ring-primary tabular-nums"
                          />
                        </label>
                        <p className="col-span-2 font-mono text-[11px] text-emerald-700">
                          Regla: Compra {form.promoBuyQty || '?'}, lleva +
                          {form.promoFreeQty || '?'} DE REGALO (tallas combinables).
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-2">
                      Ubicación destacada
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {PLACEMENT_OPTIONS.map((opt) => {
                        const checked = form.placement.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => togglePlacement(opt.id)}
                            className={`px-3 py-1.5 rounded-full font-label-sm transition-colors cursor-pointer ${
                              checked
                                ? 'bg-obsidian text-secondary-fixed'
                                : 'bg-surface-container-low text-on-surface-variant ring-1 ring-on-surface/[0.08]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {drawerError && (
                  <p
                    role="alert"
                    className="px-4 py-3 rounded-xl bg-error-container text-on-error-container text-[13px] font-medium"
                  >
                    {drawerError}
                  </p>
                )}
              </form>

              <div className="px-6 py-4 border-t border-on-surface/[0.08] bg-surface-container-lowest flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="px-5 py-2.5 rounded-full bg-surface-container-low text-on-surface font-label-md cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  form="admin-product-form"
                  disabled={savingProduct || uploadingImage}
                  className="px-6 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md cursor-pointer disabled:opacity-60"
                >
                  {savingProduct
                    ? 'Guardando...'
                    : editingId
                    ? 'Guardar cambios'
                    : 'Publicar artículo'}
                </button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Modal de Importación Masiva desde PDF (carga diferida) */}
      <AnimatePresence>
        {pdfImportOpen && (
          <Suspense
            fallback={
              <div className="fixed inset-0 z-50 bg-obsidian/70 backdrop-blur-sm flex items-center justify-center text-inverse-on-surface font-mono text-[12px] uppercase tracking-widest">
                Cargando importador PDF...
              </div>
            }
          >
            <AdminPdfImportModal
              existingProducts={products}
              existingCategories={existingCategories}
              onClose={() => setPdfImportOpen(false)}
              onImported={(summary) => {
                void loadProducts();
                onCatalogMutated();
                flashStatus(
                  `PDF importado: ${summary.inserted} nuevos, ${summary.updated} actualizados, ${summary.skipped} omitidos`
                );
              }}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Toast de confirmación */}
      <AnimatePresence>
        {statusMessage && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-5 right-5 z-50 px-5 py-3 rounded-full bg-obsidian text-inverse-on-surface shadow-xl ring-1 ring-white/[0.12] flex items-center gap-2.5 text-[13px] font-medium"
          >
            <MaterialIcon
              name="check_circle"
              className="text-secondary-fixed text-[18px]"
            />
            <span>{statusMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
