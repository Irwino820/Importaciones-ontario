import { useEffect, useState } from 'react';
import { BagDrawer } from './components/BagDrawer';
import { BoutiqueView } from './components/BoutiqueView';
import { ExploreView } from './components/ExploreView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeDualHub } from './components/HomeDualHub';
import { MaterialIcon } from './components/MaterialIcon';
import { ProductModal } from './components/ProductModal';
import { ProfileView } from './components/ProfileView';
import { UtilityModals } from './components/UtilityModals';
import {
  CATALOG,
  INITIAL_CART,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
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
import { formatCountdown } from './utils/commerce';
import {
  OWNER_WHATSAPP_NUMBER,
  VAULT_STORAGE_KEY,
  evaluateVaultAccess,
} from './utils/vaultAccess';

const CART_STORAGE_KEY = 'ontario_cart_v1';
const ORDERS_STORAGE_KEY = 'ontario_orders_v1';
const FAVORITES_STORAGE_KEY = 'ontario_favorites_v1';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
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
  const [searchQuery, setSearchQuery] = useState('');

  const [cart, setCart] = useState<CartItem[]>(() =>
    readStoredJson<CartItem[]>(CART_STORAGE_KEY, INITIAL_CART)
  );
  const [appliedCoupon, setAppliedCoupon] = useState<CouponDefinition | null>(
    null
  );
  const [bagOpen, setBagOpen] = useState(false);
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [utilityModal, setUtilityModal] = useState<
    'voice' | 'qr' | 'certificate' | null
  >(null);

  const [favoriteIds, setFavoriteIds] = useState<string[]>(() =>
    readStoredJson<string[]>(FAVORITES_STORAGE_KEY, [
      'mini-buds-tws',
      'rinonera-cross-tech',
    ])
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() =>
    readStoredJson<OrderRecord[]>(ORDERS_STORAGE_KEY, INITIAL_ORDERS)
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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
    try {
      window.localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  const countdown = formatCountdown(secondsRemaining);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleUnlockVaultFromWhatsApp = () => {
    window.localStorage.setItem(VAULT_STORAGE_KEY, OWNER_WHATSAPP_NUMBER);
    setHasVaultAccess(true);
    setUniverse('vault');
    setActiveTab('boutique');
    showToast('Acceso a El Vault habilitado desde WhatsApp 465 115 1163');
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
    // Limpiar URL si tenía parámetro wa=
    if (window.location.search.includes('wa=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
    showToast('Vista privada de El Vault cerrada');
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
    showToast(`Añadido a tu bolsa: ${product.title}`);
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
    showToast('Combo Ontario añadido a tu bolsa');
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
    setOrders((prev) => [order, ...prev]);
    setCart([]);
    setAppliedCoupon(null);
    setNotifications((prev) => [
      {
        id: `order-${order.id}`,
        title: `Pedido #${order.id} confirmado`,
        detail: order.status,
        time: 'Ahora',
        universe: order.items.some((i) => i.universe === 'vault')
          ? 'vault'
          : 'floor',
        read: false,
      },
      ...prev,
    ]);
  };

  const handleNavigate = (tab: NavTab, presetUniverse?: Universe | 'all') => {
    if (tab === 'boutique' && !hasVaultAccess) {
      setActiveTab('inicio');
      return;
    }
    if (presetUniverse) {
      setExplorePreset(
        hasVaultAccess ? presetUniverse : 'floor'
      );
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyVoiceOrSearch = (query: string) => {
    setSearchQuery(query);
    setExplorePreset(hasVaultAccess ? 'all' : 'floor');
    setActiveTab('explorar');
  };

  const visibleCart = cart.filter((ci) => {
    const product = CATALOG.find((p) => p.id === ci.productId);
    if (!product) return false;
    return hasVaultAccess || product.universe === 'floor';
  });
  const cartCount = visibleCart.reduce((sum, item) => sum + item.quantity, 0);
  const vaultProducts = CATALOG.filter((p) => p.universe === 'vault');
  const favoriteProducts = CATALOG.filter((p) => favoriteIds.includes(p.id));

  return (
    <div className="flex flex-col min-h-screen bg-surface text-on-surface">
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => handleNavigate(tab)}
        universe={universe}
        hasVaultAccess={hasVaultAccess}
        onSelectUniverse={setUniverse}
        onOpenVault={handleOpenVault}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        cartCount={cartCount}
        onOpenBag={() => setBagOpen(true)}
        onOpenVoiceSearch={() => setUtilityModal('voice')}
        onOpenQrScanner={() => setUtilityModal('qr')}
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
      />

      <main className="flex-1 w-full bg-surface">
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

        {activeTab === 'perfil' && (
          <ProfileView
            preferredUniverse={universe}
            hasVaultAccess={hasVaultAccess}
            onSelectUniverse={setUniverse}
            onUnlockVaultFromWhatsApp={handleUnlockVaultFromWhatsApp}
            onRevokeVaultAccess={handleRevokeVaultAccess}
            favorites={favoriteProducts}
            orders={orders}
            onInspectProduct={setInspectedProduct}
            onAddToCart={handleAddToCart}
            onToggleFavorite={handleToggleFavorite}
            onNavigate={(tab) => handleNavigate(tab)}
          />
        )}
      </main>

      <Footer
        hasVaultAccess={hasVaultAccess}
        onSelectTab={(tab) => handleNavigate(tab)}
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

      {/* Aviso rápido (Toast) */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 bg-inverse-surface text-inverse-on-surface px-5 py-3 rounded-xl shadow-xl flex items-center gap-3"
        >
          <MaterialIcon
            name="check_circle"
            className="text-secondary-fixed text-[20px]"
          />
          <span className="font-label-md text-label-md">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setBagOpen(true)}
            className="ml-2 text-secondary-fixed font-label-sm uppercase font-bold hover:underline cursor-pointer"
          >
            Ver bolsa
          </button>
        </div>
      )}
    </div>
  );
}
