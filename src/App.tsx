import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AdminLoginView } from './components/AdminLoginView';
import { BagDrawer } from './components/BagDrawer';
import { BoutiqueView } from './components/BoutiqueView';
import { ExploreView } from './components/ExploreView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeDualHub } from './components/HomeDualHub';
import { MaterialIcon } from './components/MaterialIcon';
import { ProductModal } from './components/ProductModal';
import { UtilityModals } from './components/UtilityModals';
import {
  CartItem,
  CouponDefinition,
  NavTab,
  NotificationItem,
  OrderRecord,
  Product,
  StoreSettings,
  StorefrontStats,
  Universe,
} from './types/duality';
import {
  OwnerUser,
  StorefrontPayload,
  fetchCurrentOwner,
  fetchStorefront,
  logoutOwner,
} from './utils/adminApi';
import {
  calculateCartTotals,
  formatCountdown,
  formatMXN,
} from './utils/commerce';
import {
  OWNER_WHATSAPP_NUMBER,
  VAULT_STORAGE_KEY,
  evaluateVaultAccess,
} from './utils/vaultAccess';
import {
  applyDocumentSeo,
  buildSeoMetadata,
  buildStructuredData,
} from './utils/seo';

// Carga diferida: el código del dashboard NUNCA se descarga ni monta si no es el dueño autenticado
const AdminDashboardView = lazy(() =>
  import('./components/AdminDashboardView').then((mod) => ({
    default: mod.AdminDashboardView,
  }))
);

const CART_STORAGE_KEY = 'ontario_cart_v3';
const FAVORITES_STORAGE_KEY = 'ontario_favorites_v3';

type AppRoute = 'store' | 'login' | 'admin';

function resolveRoute(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/login') return 'login';
  if (normalized === '/admin') return 'admin';
  return 'store';
}

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CartItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (ci) =>
        ci &&
        typeof ci.productId === 'string' &&
        typeof ci.quantity === 'number' &&
        ci.quantity > 0
    );
  } catch {
    return [];
  }
}

function readStoredFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed)
      ? parsed.filter((id) => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function extractRawWaTokenFromLocation(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  const params = new URLSearchParams(window.location.search);
  const candidate =
    params.get('wa') ??
    params.get('whatsapp') ??
    params.get('owner') ??
    params.get('ref') ??
    params.get('tel') ??
    params.get('') ??
    '';
  const digits = candidate.replace(/\D/g, '');
  if (digits.length >= 10) return digits;
  const stored = window.localStorage.getItem(VAULT_STORAGE_KEY) ?? '';
  const storedDigits = stored.replace(/\D/g, '');
  return storedDigits.length >= 10 ? storedDigits : undefined;
}

function getInitialVaultAccess(): boolean {
  if (typeof window === 'undefined') return false;
  const storedToken = window.localStorage.getItem(VAULT_STORAGE_KEY);
  const result = evaluateVaultAccess({
    search: window.location.search,
    hash: window.location.hash,
    referrer: document.referrer,
    storedToken,
  });

  if (result.shouldClearStorage) {
    window.localStorage.removeItem(VAULT_STORAGE_KEY);
  } else if (result.shouldPersist) {
    window.localStorage.setItem(VAULT_STORAGE_KEY, OWNER_WHATSAPP_NUMBER);
  }

  return result.hasAccess;
}

function computeSecondsRemaining(isoTarget?: string): number {
  if (!isoTarget) return 0;
  const targetMs = Date.parse(isoTarget);
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, Math.floor((targetMs - Date.now()) / 1000));
}

function buildDynamicNotifications(
  stats: StorefrontStats,
  settings: StoreSettings,
  coupons: CouponDefinition[],
  hasVaultAccess: boolean
): NotificationItem[] {
  const items: NotificationItem[] = [];
  const floorCoupon = coupons.find(
    (c) => c.type === 'percent-floor' && c.active !== false
  );

  if (stats.footwearCount > 0 && stats.footwearMinPrice > 0) {
    items.push({
      id: 'db-footwear',
      title: `${stats.footwearCount} modelos de calzado desde ${formatMXN(stats.footwearMinPrice)}`,
      detail: `Catálogo en vivo desde nuestra base de datos${
        floorCoupon
          ? ` · Cupón ${floorCoupon.code} (-${floorCoupon.value}%)`
          : ''
      }.`,
      time: 'En vivo',
      universe: 'floor',
      read: false,
    });
  }

  if (stats.totalFloorCount > 0) {
    items.push({
      id: 'db-wholesale',
      title: `Mayoreo directo desde ${settings.minWholesalePairs} pares`,
      detail: `Cotiza los ${stats.totalFloorCount} artículos disponibles directo al WhatsApp ${settings.whatsappDisplay}.`,
      time: 'Activo',
      universe: 'floor',
      read: false,
    });
  }

  if (hasVaultAccess && (stats.vaultCount ?? 0) > 0) {
    items.push({
      id: 'db-vault',
      title: `El Vault activo · ${stats.vaultCount} piezas de lujo`,
      detail: `Acceso privado con mínimo de ${settings.minLuxuryPieces} piezas y atención directa en ${settings.whatsappDisplay}.`,
      time: 'Privado',
      universe: 'vault',
      read: false,
    });
  }

  return items;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRoute(window.location.pathname)
  );
  const [ownerUser, setOwnerUser] = useState<OwnerUser | null>(null);
  const [checkingOwnerSession, setCheckingOwnerSession] = useState<boolean>(
    () => resolveRoute(window.location.pathname) !== 'store'
  );

  const [storefront, setStorefront] = useState<StorefrontPayload | null>(null);
  const [storefrontLoading, setStorefrontLoading] = useState<boolean>(true);
  const [storefrontError, setStorefrontError] = useState<string | null>(null);

  const [hasVaultAccess, setHasVaultAccess] = useState<boolean>(
    getInitialVaultAccess
  );
  const [activeTab, setActiveTab] = useState<NavTab>('inicio');
  const [universe, setUniverse] = useState<Universe>('floor');
  const [explorePreset, setExplorePreset] = useState<'all' | Universe>('floor');
  const [exploreCategoryPreset, setExploreCategoryPreset] =
    useState<string>('Todas');
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [appliedCoupon, setAppliedCoupon] = useState<CouponDefinition | null>(
    null
  );
  const [bagOpen, setBagOpen] = useState(false);
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [utilityModal, setUtilityModal] = useState<
    'voice' | 'qr' | 'certificate' | null
  >(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(readStoredFavorites);
  const [orderNotifications, setOrderNotifications] = useState<
    NotificationItem[]
  >([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);
  const [toastState, setToastState] = useState<{
    message: string;
    showBagAction?: boolean;
  } | null>(null);

  // Temporizador de venta flash calculado desde store_settings.flash_sale_ends_at en D1
  const [secondsRemaining, setSecondsRemaining] = useState(0);

  const catalogProducts = storefront?.products ?? [];
  const storeSettings = storefront?.settings ?? null;
  const storeStats = storefront?.stats ?? null;
  const storeCoupons = storefront?.coupons ?? [];

  const navigateRoute = useCallback((next: AppRoute, replace = false) => {
    const targetPath =
      next === 'login' ? '/login' : next === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({}, '', targetPath);
      } else {
        window.history.pushState({}, '', targetPath);
      }
    }
    setRoute(next);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Verifica la sesión del único usuario dueño al entrar a /login o /admin
  useEffect(() => {
    if (route === 'store') return;
    let active = true;
    setCheckingOwnerSession(true);
    fetchCurrentOwner()
      .then((user) => {
        if (!active) return;
        setOwnerUser(user);
        if (user && route === 'login') {
          navigateRoute('admin', true);
        } else if (!user && route === 'admin') {
          navigateRoute('login', true);
        }
      })
      .finally(() => {
        if (active) setCheckingOwnerSession(false);
      });
    return () => {
      active = false;
    };
  }, [route, navigateRoute]);

  const syncStorefrontFromDB = useCallback(
    async (overrideWaToken?: string | null) => {
      setStorefrontError(null);
      const waToken =
        overrideWaToken === null
          ? undefined
          : overrideWaToken ??
            (hasVaultAccess
              ? extractRawWaTokenFromLocation() ?? OWNER_WHATSAPP_NUMBER
              : extractRawWaTokenFromLocation());

      const payload = await fetchStorefront(waToken);
      if (!payload) {
        setStorefrontError(
          'No pudimos conectar con la base de datos de Importaciones Ontario.'
        );
        setStorefrontLoading(false);
        return;
      }

      setStorefront(payload);
      setStorefrontLoading(false);
      setSecondsRemaining(
        computeSecondsRemaining(payload.settings.flashSaleEndsAt)
      );

      // Si el servidor validó acceso a El Vault mediante D1 (por ejemplo si cambió el WhatsApp en ajustes), sincronizamos acceso
      if (
        overrideWaToken !== null &&
        waToken &&
        payload.stats.vaultCount !== undefined &&
        !hasVaultAccess
      ) {
        window.localStorage.setItem(
          VAULT_STORAGE_KEY,
          payload.settings.whatsappNumber
        );
        setHasVaultAccess(true);
      }

      // Depurar artículos eliminados en DB de bolsa/favoritos
      const validIds = new Set(payload.products.map((p) => p.id));
      setCart((prev) => prev.filter((ci) => validIds.has(ci.productId)));
      setFavoriteIds((prev) => prev.filter((id) => validIds.has(id)));
      setAppliedCoupon((prev) => {
        if (!prev) return null;
        const fresh = payload.coupons.find(
          (c) => c.code === prev.code && c.active !== false
        );
        return fresh ?? null;
      });
    },
    [hasVaultAccess]
  );

  useEffect(() => {
    void syncStorefrontFromDB();
  }, [syncStorefrontFromDB]);

  // Refresca el catálogo desde D1 cuando el usuario vuelve a la pestaña de la tienda (p. ej. tras editar en /admin en otra pestaña)
  useEffect(() => {
    if (route !== 'store') return;
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncStorefrontFromDB();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
    };
  }, [route, syncStorefrontFromDB]);

  useEffect(() => {
    const targetIso = storeSettings?.flashSaleEndsAt;
    if (!targetIso) return;
    setSecondsRemaining(computeSecondsRemaining(targetIso));
    const interval = window.setInterval(() => {
      setSecondsRemaining(computeSecondsRemaining(targetIso));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [storeSettings?.flashSaleEndsAt]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FAVORITES_STORAGE_KEY,
        JSON.stringify(favoriteIds)
      );
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  useEffect(() => {
    if (route !== 'store' || !storefront) return;
    const origin = window.location.origin;
    const pathname = window.location.pathname;
    const meta = buildSeoMetadata(activeTab, origin, pathname);
    const jsonLd = buildStructuredData(storefront.products, origin, {
      whatsappDisplay: storefront.settings.whatsappDisplay,
      minFloorPrice: storefront.stats.minFloorPrice,
      maxFloorPrice: storefront.stats.maxFloorPrice,
    });
    applyDocumentSeo(meta, jsonLd);
  }, [activeTab, route, storefront]);

  const countdown = formatCountdown(secondsRemaining);

  const notifications = useMemo(() => {
    const dbNotifs =
      storeStats && storeSettings
        ? buildDynamicNotifications(
            storeStats,
            storeSettings,
            storeCoupons,
            hasVaultAccess
          )
        : [];
    const readSet = new Set(readNotificationIds);
    return [...orderNotifications, ...dbNotifs].map((n) => ({
      ...n,
      read: n.read || readSet.has(n.id),
    }));
  }, [
    orderNotifications,
    storeStats,
    storeSettings,
    storeCoupons,
    hasVaultAccess,
    readNotificationIds,
  ]);

  const showToast = (message: string, showBagAction = true) => {
    setToastState({ message, showBagAction });
    window.setTimeout(() => {
      setToastState((curr) => (curr?.message === message ? null : curr));
    }, 3000);
  };

  const handleCopyCoupon = (code: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    showToast(`Cupón ${code} copiado — aplícalo en tu bolsa`, true);
  };

  const handleRevokeVaultAccess = () => {
    window.localStorage.removeItem(VAULT_STORAGE_KEY);
    setHasVaultAccess(false);
    setUniverse('floor');
    if (activeTab === 'boutique') {
      setActiveTab('inicio');
    }
    if (appliedCoupon?.requiresVault) {
      setAppliedCoupon(null);
    }
    if (window.location.search.includes('wa=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    void syncStorefrontFromDB(null);
    showToast('Vista privada de El Vault cerrada', false);
  };

  const handleOpenVault = () => {
    if (!hasVaultAccess) return;
    setUniverse('vault');
    setActiveTab('boutique');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (product: Product, variant?: string) => {
    if (product.universe === 'vault' && !hasVaultAccess) return;
    const chosenVariant = variant ?? product.variants?.[0];
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.productId === product.id && i.selectedVariant === chosenVariant
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        { productId: product.id, quantity: 1, selectedVariant: chosenVariant },
      ];
    });
    showToast(`Añadido a tu bolsa: ${product.title}`, true);
  };

  const handleAddComboToCart = (comboProducts: Product[]) => {
    const allowed = comboProducts.filter(
      (p) => hasVaultAccess || p.universe === 'floor'
    );
    if (allowed.length === 0) return;

    setCart((prev) => {
      const next = [...prev];
      for (const product of allowed) {
        const chosenVariant = product.variants?.[0];
        const idx = next.findIndex(
          (i) =>
            i.productId === product.id && i.selectedVariant === chosenVariant
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        } else {
          next.push({
            productId: product.id,
            quantity: 1,
            selectedVariant: chosenVariant,
          });
        }
      }
      return next;
    });
    showToast('Conjunto Ontario añadido a tu bolsa', true);
    setBagOpen(true);
  };

  const handleUpdateQty = (
    productId: string,
    variant: string | undefined,
    delta: number
  ) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (
            item.productId === productId &&
            item.selectedVariant === variant
          ) {
            return { ...item, quantity: item.quantity + delta };
          }
          return item;
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, variant: string | undefined) => {
    setCart((prev) =>
      prev.filter(
        (item) =>
          !(item.productId === productId && item.selectedVariant === variant)
      )
    );
  };

  const handleToggleFavorite = (productId: string) => {
    setFavoriteIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleCompleteOrder = (order: OrderRecord) => {
    setCart([]);
    setAppliedCoupon(null);
    const waLabel = storeSettings?.whatsappDisplay ?? '';
    setOrderNotifications((prev) => [
      {
        id: `order-${order.id}`,
        title: `PDF #${order.id} generado (${formatMXN(order.total)})`,
        detail: waLabel
          ? `Envía el archivo PDF por WhatsApp al ${waLabel} para confirmar tu pedido.`
          : 'Envía el archivo PDF por WhatsApp para confirmar tu pedido.',
        time: 'Ahora',
        universe: order.items.some((i) => i.universe === 'vault')
          ? 'vault'
          : 'floor',
        read: false,
      },
      ...prev,
    ]);
  };

  const handleNavigate = (
    tab: NavTab,
    presetUniverse?: Universe | 'all',
    presetCategory?: string
  ) => {
    if (tab === 'boutique' && !hasVaultAccess) {
      setActiveTab('inicio');
      return;
    }
    if (presetUniverse) {
      setExplorePreset(hasVaultAccess ? presetUniverse : 'floor');
    }
    if (presetCategory !== undefined) {
      setExploreCategoryPreset(presetCategory);
    } else if (tab === 'explorar') {
      setExploreCategoryPreset('Todas');
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyVoiceOrSearch = (query: string) => {
    setSearchQuery(query);
    setExplorePreset(hasVaultAccess ? 'all' : 'floor');
    setExploreCategoryPreset('Todas');
    setActiveTab('explorar');
  };

  const handleOwnerLogout = async () => {
    await logoutOwner();
    setOwnerUser(null);
    navigateRoute('login', true);
  };

  const visibleCart = useMemo(
    () =>
      cart.filter((ci) => {
        const product = catalogProducts.find((p) => p.id === ci.productId);
        if (!product) return false;
        return hasVaultAccess || product.universe === 'floor';
      }),
    [cart, catalogProducts, hasVaultAccess]
  );

  const cartSummary = useMemo(
    () => calculateCartTotals(visibleCart, catalogProducts, appliedCoupon),
    [visibleCart, catalogProducts, appliedCoupon]
  );

  const vaultProducts = useMemo(
    () => catalogProducts.filter((p) => p.universe === 'vault'),
    [catalogProducts]
  );

  // =========================================================================
  // RUTA OCULTA /login Y PANEL EXCLUSIVO /admin (SOLO PARA EL DUEÑO)
  // =========================================================================
  if (route === 'login' || route === 'admin') {
    if (checkingOwnerSession) {
      return (
        <div className="min-h-[100dvh] bg-obsidian text-inverse-on-surface flex items-center justify-center p-6">
          <div className="flex items-center gap-3 font-mono text-[12px] uppercase tracking-widest text-surface-variant/80">
            <MaterialIcon name="lock" className="text-secondary-fixed text-[20px]" />
            <span>Verificando acceso del dueño...</span>
          </div>
        </div>
      );
    }

    if (route === 'admin' && ownerUser && ownerUser.role === 'owner') {
      return (
        <Suspense
          fallback={
            <div className="min-h-[100dvh] bg-obsidian text-inverse-on-surface flex items-center justify-center p-6 font-mono text-[12px] uppercase tracking-widest">
              Cargando panel administrativo...
            </div>
          }
        >
          <AdminDashboardView
            owner={ownerUser}
            onLogout={handleOwnerLogout}
            onBackToStore={() => {
              navigateRoute('store');
              void syncStorefrontFromDB();
            }}
            onCatalogMutated={() => void syncStorefrontFromDB()}
          />
        </Suspense>
      );
    }

    return (
      <AdminLoginView
        onSuccess={(user) => {
          setOwnerUser(user);
          navigateRoute('admin', true);
        }}
        onBackToStore={() => navigateRoute('store')}
      />
    );
  }

  // =========================================================================
  // CARGA INICIAL / REINTENTO DESDE CLOUDFLARE D1 (CERO NÚMEROS PLANOS)
  // =========================================================================
  if (!storeSettings || !storeStats) {
    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-3xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] p-8 text-center flex flex-col items-center gap-4 shadow-sm">
          <span className="w-14 h-14 rounded-2xl bg-white ring-1 ring-on-surface/[0.08] overflow-hidden flex items-center justify-center">
            <img
              src="/favicon.png"
              alt="Importaciones Ontario"
              className="w-full h-full object-contain p-1.5"
            />
          </span>
          {storefrontLoading ? (
            <>
              <h1 className="font-serif text-[22px] font-bold">
                Importaciones Ontario
              </h1>
              <p className="font-body-sm text-on-surface-variant">
                Sincronizando catálogo y precios en tiempo real...
              </p>
              <div className="w-40 h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                <div className="w-1/2 h-full bg-primary rounded-full animate-pulse" />
              </div>
            </>
          ) : (
            <>
              <h1 className="font-serif text-[22px] font-bold">
                Catálogo temporalmente sin conexión
              </h1>
              <p className="font-body-sm text-on-surface-variant">
                {storefrontError ??
                  'No fue posible obtener los datos desde Cloudflare D1.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setStorefrontLoading(true);
                  void syncStorefrontFromDB();
                }}
                className="px-5 py-2.5 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-md uppercase font-bold transition-colors cursor-pointer"
              >
                Reintentar conexión
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // =========================================================================
  // TIENDA PÚBLICA (CERO ENLACES NI MENCIONES A /login O /admin)
  // =========================================================================
  return (
    <div className="flex flex-col min-h-[100dvh] bg-surface text-on-surface relative">
      {/* Textura editorial fija (sin costo de repintado al scroll) */}
      <div className="editorial-grain" aria-hidden="true" />

      <Header
        activeTab={activeTab}
        activeCategory={exploreCategoryPreset}
        onSelectTab={handleNavigate}
        universe={universe}
        hasVaultAccess={hasVaultAccess}
        onSelectUniverse={setUniverse}
        onOpenVault={handleOpenVault}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        cartCount={cartSummary.itemCount}
        cartSubtotal={cartSummary.subtotal}
        onOpenBag={() => setBagOpen(true)}
        onOpenVoiceSearch={() => setUtilityModal('voice')}
        onOpenQrScanner={() => setUtilityModal('qr')}
        notifications={notifications}
        onMarkAllRead={() =>
          setReadNotificationIds(notifications.map((n) => n.id))
        }
        onCopyCoupon={handleCopyCoupon}
        settings={storeSettings}
        stats={storeStats}
        coupons={storeCoupons}
      />

      <main
        id="contenido-principal"
        tabIndex={-1}
        className="flex-1 w-full bg-surface focus:outline-none"
      >
        {activeTab === 'inicio' && (
          <HomeDualHub
            universe={universe}
            hasVaultAccess={hasVaultAccess}
            onSelectUniverse={setUniverse}
            onOpenVault={handleOpenVault}
            countdown={countdown}
            products={catalogProducts}
            settings={storeSettings}
            stats={storeStats}
            onAddToCart={handleAddToCart}
            onAddComboToCart={handleAddComboToCart}
            onInspectProduct={setInspectedProduct}
            onNavigate={handleNavigate}
            onOpenCertificateModal={() => setUtilityModal('certificate')}
          />
        )}

        {activeTab === 'explorar' && (
          <ExploreView
            key={`${explorePreset}-${hasVaultAccess}`}
            products={catalogProducts}
            stats={storeStats}
            hasVaultAccess={hasVaultAccess}
            initialUniverseFilter={explorePreset}
            initialCategory={exploreCategoryPreset}
            onCategoryChange={setExploreCategoryPreset}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            countdown={countdown}
            onAddToCart={handleAddToCart}
            onInspectProduct={setInspectedProduct}
            favoriteIds={favoriteIds}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'boutique' && hasVaultAccess && (
          <BoutiqueView
            vaultProducts={vaultProducts}
            settings={storeSettings}
            stats={storeStats}
            onInspectProduct={setInspectedProduct}
            onAddToCart={handleAddToCart}
            onOpenCertificateModal={() => setUtilityModal('certificate')}
            onRevokeVaultAccess={handleRevokeVaultAccess}
          />
        )}
      </main>

      <Footer
        hasVaultAccess={hasVaultAccess}
        onSelectTab={handleNavigate}
        onOpenBag={() => setBagOpen(true)}
        onOpenQrScanner={() => setUtilityModal('qr')}
        onCopyCoupon={handleCopyCoupon}
        settings={storeSettings}
        stats={storeStats}
        coupons={storeCoupons}
      />

      {/* Modales y Bolsa */}
      <ProductModal
        product={inspectedProduct}
        settings={storeSettings}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={handleAddToCart}
        isFavorite={
          inspectedProduct ? favoriteIds.includes(inspectedProduct.id) : false
        }
        onToggleFavorite={handleToggleFavorite}
      />

      <BagDrawer
        open={bagOpen}
        onClose={() => setBagOpen(false)}
        cart={visibleCart}
        products={catalogProducts}
        settings={storeSettings}
        coupons={storeCoupons}
        hasVaultAccess={hasVaultAccess}
        appliedCoupon={appliedCoupon}
        onApplyCoupon={setAppliedCoupon}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onCompleteOrder={handleCompleteOrder}
      />

      <UtilityModals
        mode={utilityModal}
        hasVaultAccess={hasVaultAccess}
        settings={storeSettings}
        onClose={() => setUtilityModal(null)}
        onApplySearch={handleApplyVoiceOrSearch}
        products={catalogProducts}
        onInspectProduct={setInspectedProduct}
      />

      {/* Aviso rápido (Toast editorial) */}
      <AnimatePresence>
        {toastState && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed bottom-5 right-5 left-5 sm:left-auto z-50 bg-obsidian text-inverse-on-surface pl-4 pr-3 py-3 rounded-full shadow-[0_20px_48px_-12px_rgba(18,17,17,0.55)] ring-1 ring-white/[0.12] flex items-center justify-between sm:justify-start gap-3 max-w-md"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <MaterialIcon
                name="check_circle"
                className="text-secondary-fixed text-[19px] shrink-0"
              />
              <span className="font-label-md text-[12.5px] truncate">
                {toastState.message}
              </span>
            </span>
            {toastState.showBagAction && (
              <button
                type="button"
                onClick={() => setBagOpen(true)}
                className="px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-mono text-[10.5px] uppercase font-bold hover:bg-secondary-fixed-dim transition-colors cursor-pointer shrink-0"
              >
                Ver bolsa
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
