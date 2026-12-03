import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
  CATALOG,
  INITIAL_CART,
  INITIAL_NOTIFICATIONS,
} from './data/catalog';
import {
  CartItem,
  CouponDefinition,
  NavTab,
  NotificationItem,
  OrderRecord,
  Product,
  Universe,
} from './types/duality';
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

const CART_STORAGE_KEY = 'ontario_cart_v3';
const FAVORITES_STORAGE_KEY = 'ontario_favorites_v3';

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return INITIAL_CART;
    const parsed = JSON.parse(raw) as CartItem[];
    if (!Array.isArray(parsed)) return INITIAL_CART;
    return parsed.filter(
      (ci) =>
        ci &&
        typeof ci.productId === 'string' &&
        ci.quantity > 0 &&
        CATALOG.some((p) => p.id === ci.productId)
    );
  } catch {
    return INITIAL_CART;
  }
}

function readStoredFavorites(): string[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return ['sku-001', 'sku-004'];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed)
      ? parsed.filter((id) => CATALOG.some((p) => p.id === id))
      : ['sku-001', 'sku-004'];
  } catch {
    return ['sku-001', 'sku-004'];
  }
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

export default function App() {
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
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [toastState, setToastState] = useState<{
    message: string;
    showBagAction?: boolean;
  } | null>(null);

  // Temporizador de venta flash en vivo
  const [secondsRemaining, setSecondsRemaining] = useState(
    3 * 3600 + 42 * 60 + 15
  );

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsRemaining((prev) =>
        prev > 0 ? prev - 1 : 3 * 3600 + 42 * 60 + 15
      );
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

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
    const origin = window.location.origin;
    const pathname = window.location.pathname;
    const meta = buildSeoMetadata(activeTab, origin, pathname);
    const jsonLd = buildStructuredData(CATALOG, origin);
    applyDocumentSeo(meta, jsonLd);
  }, [activeTab]);

  const countdown = formatCountdown(secondsRemaining);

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
    setNotifications((prev) => [
      {
        id: `order-${order.id}`,
        title: `PDF #${order.id} generado (${formatMXN(order.total)})`,
        detail:
          'Envía el archivo PDF por WhatsApp al 465 115 1163 para confirmar tu pedido.',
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

  const visibleCart = useMemo(
    () =>
      cart.filter((ci) => {
        const product = CATALOG.find((p) => p.id === ci.productId);
        if (!product) return false;
        return hasVaultAccess || product.universe === 'floor';
      }),
    [cart, hasVaultAccess]
  );

  const cartSummary = useMemo(
    () => calculateCartTotals(visibleCart, CATALOG, appliedCoupon),
    [visibleCart, appliedCoupon]
  );

  const vaultProducts = useMemo(
    () => CATALOG.filter((p) => p.universe === 'vault'),
    []
  );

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
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onCopyCoupon={handleCopyCoupon}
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
            products={CATALOG}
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
            products={CATALOG}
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
      />

      {/* Modales y Bolsa */}
      <ProductModal
        product={inspectedProduct}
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
        products={CATALOG}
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
        onClose={() => setUtilityModal(null)}
        onApplySearch={handleApplyVoiceOrSearch}
        products={CATALOG}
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
