import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CouponDefinition,
  NavTab,
  NotificationItem,
  StoreSettings,
  StorefrontStats,
  Universe,
} from '../types/duality';
import { formatMXN } from '../utils/commerce';
import { LOGO_PATH } from '../utils/seo';
import { buildOwnerWhatsAppLink } from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';

interface HeaderProps {
  activeTab: NavTab;
  activeCategory?: string;
  onSelectTab: (
    tab: NavTab,
    presetUniverse?: Universe | 'all',
    presetCategory?: string
  ) => void;
  universe: Universe;
  hasVaultAccess: boolean;
  onSelectUniverse: (universe: Universe) => void;
  onOpenVault: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartCount: number;
  cartSubtotal?: number;
  onOpenBag: () => void;
  onOpenVoiceSearch: () => void;
  onOpenQrScanner: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onCopyCoupon?: (code: string) => void;
  settings: StoreSettings;
  stats: StorefrontStats;
  coupons: CouponDefinition[];
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  activeCategory = 'Todas',
  onSelectTab,
  universe,
  hasVaultAccess,
  onSelectUniverse,
  onOpenVault,
  searchQuery,
  onSearchChange,
  cartCount,
  cartSubtotal = 0,
  onOpenBag,
  onOpenVoiceSearch,
  onOpenQrScanner,
  notifications,
  onMarkAllRead,
  onCopyCoupon,
  settings,
  stats,
  coupons,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  const visibleNotifications = hasVaultAccess
    ? notifications
    : notifications.filter((n) => n.universe !== 'vault');
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const featuredCoupon = coupons.find(
    (c) => c.active !== false && !c.requiresVault && c.value > 0
  );

  const whatsappDirectUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, necesito asesoría para hacer un pedido.',
    settings.whatsappE164
  );

  // Passive scroll fallback for browsers without native CSS scroll-driven animations
  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 18;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close overlays on Escape key
  useEffect(() => {
    if (!notifOpen && !mobileMenuOpen && !mobileSearchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setNotifOpen(false);
        setMobileMenuOpen(false);
        setMobileSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notifOpen, mobileMenuOpen, mobileSearchOpen]);

  useEffect(() => {
    if (mobileSearchOpen) {
      mobileSearchInputRef.current?.focus();
    }
  }, [mobileSearchOpen]);

  // Prevent background scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const handleNavAction = (
    tab: NavTab,
    presetUniverse?: Universe | 'all',
    presetCategory?: string
  ) => {
    setMobileMenuOpen(false);
    setNotifOpen(false);
    if (tab === 'boutique') {
      onOpenVault();
    } else {
      onSelectTab(tab, presetUniverse, presetCategory);
    }
  };

  const navLinks: {
    id: string;
    label: string;
    tab: NavTab;
    presetUniverse?: Universe | 'all';
    presetCategory?: string;
    isVault?: boolean;
    badge?: string;
    active: boolean;
  }[] = [
    {
      id: 'inicio',
      label: 'Inicio',
      tab: 'inicio',
      active: activeTab === 'inicio',
    },
    {
      id: 'catalogo',
      label: 'Catálogo',
      tab: 'explorar',
      presetUniverse: hasVaultAccess ? 'all' : 'floor',
      presetCategory: 'Todas',
      active: activeTab === 'explorar' && activeCategory === 'Todas',
    },
    ...(stats.footwearCount > 0
      ? [
          {
            id: 'tenis',
            label:
              stats.footwearMinPrice > 0
                ? `Tenis $${stats.footwearMinPrice}`
                : 'Calzado',
            tab: 'explorar' as NavTab,
            presetUniverse: 'floor' as const,
            presetCategory: stats.footwearCategory,
            badge: String(stats.footwearCount),
            active:
              activeTab === 'explorar' &&
              activeCategory === stats.footwearCategory,
          },
        ]
      : []),
    ...(stats.apparelCount > 0
      ? [
          {
            id: 'ropa',
            label: hasVaultAccess ? 'Ropa' : 'Ropa Urbana',
            tab: 'explorar' as NavTab,
            presetUniverse: 'floor' as const,
            presetCategory: stats.apparelCategory ?? 'Ropa',
            active:
              activeTab === 'explorar' &&
              activeCategory === (stats.apparelCategory ?? 'Ropa'),
          },
        ]
      : []),
    ...(hasVaultAccess
      ? [
          {
            id: 'vault',
            label: 'El Vault',
            tab: 'boutique' as NavTab,
            isVault: true,
            active: activeTab === 'boutique',
          },
        ]
      : []),
  ];

  return (
    <>
      {/* Skip to content link (WCAG 2.4.1) */}
      <a
        href="#contenido-principal"
        className="visually-hidden fixed top-3 left-3 z-[60] px-4 py-2.5 rounded-full bg-obsidian text-inverse-on-surface font-label-md shadow-xl"
      >
        Ir al contenido principal
      </a>

      {/* Barra Editorial Superior Animada (Marquee continuo con pausa al pasar cursor) */}
      <div className="bg-obsidian text-inverse-on-surface border-b border-white/[0.08]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 md:px-8 h-9 flex items-center gap-3 text-[11px] leading-none">
          <div className="ontario-marquee-viewport flex-1 min-w-0">
            <div
              className="ontario-marquee-track"
              data-paused={marqueePaused ? 'true' : 'false'}
            >
              {[0, 1].map((copyIdx) => {
                const isClone = copyIdx === 1;
                return (
                  <div
                    key={copyIdx}
                    aria-hidden={isClone || undefined}
                    className="flex items-center shrink-0"
                  >
                    {[0, 1].map((segIdx) => {
                      const hideFromA11y = isClone || segIdx > 0;
                      return (
                        <div
                          key={`${copyIdx}-${segIdx}`}
                          aria-hidden={hideFromA11y || undefined}
                          className="flex items-center gap-5 sm:gap-7 pr-5 sm:pr-7 shrink-0 whitespace-nowrap"
                        >
                          <span className="inline-flex items-center gap-2 text-surface-variant/90 font-medium tracking-wide">
                            <span
                              className="relative flex h-2 w-2 shrink-0"
                              aria-hidden="true"
                            >
                              <span className="live-beacon absolute inline-flex h-full w-full rounded-full bg-secondary-fixed opacity-75" />
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary-fixed" />
                            </span>
                            <span>
                              Envíos asegurados a todo México ·{' '}
                              <strong className="text-inverse-on-surface font-semibold">
                                Precios directos en MXN
                              </strong>
                            </span>
                          </span>

                          {featuredCoupon && (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-secondary-fixed/40 text-[9px]"
                              >
                                ◆
                              </span>
                              <span className="inline-flex items-center gap-2 text-surface-variant/85">
                                <span>Cupón:</span>
                                <button
                                  type="button"
                                  tabIndex={hideFromA11y ? -1 : 0}
                                  onClick={() =>
                                    onCopyCoupon?.(featuredCoupon.code)
                                  }
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-secondary-fixed font-mono text-[10px] font-semibold tracking-wider transition-colors cursor-pointer"
                                  aria-label={`Copiar cupón ${featuredCoupon.code}`}
                                >
                                  <span>{featuredCoupon.code}</span>
                                  <span className="text-surface-variant/60">
                                    ·
                                  </span>
                                  <span>-{featuredCoupon.value}%</span>
                                  <MaterialIcon
                                    name="content_copy"
                                    className="text-[12px]"
                                  />
                                </button>
                              </span>
                            </>
                          )}

                          <span
                            aria-hidden="true"
                            className="text-secondary-fixed/40 text-[9px]"
                          >
                            ◆
                          </span>

                          <a
                            href={whatsappDirectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            tabIndex={hideFromA11y ? -1 : 0}
                            className="inline-flex items-center gap-1.5 text-surface-variant/90 hover:text-secondary-fixed transition-colors font-medium"
                          >
                            <MaterialIcon
                              name="chat"
                              className="text-[14px] text-secondary-fixed"
                            />
                            <span>WhatsApp</span>
                            <span className="font-mono tracking-tight">
                              {settings.whatsappDisplay}
                            </span>
                          </a>

                          <span
                            aria-hidden="true"
                            className="text-secondary-fixed/40 text-[9px]"
                          >
                            ◆
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasVaultAccess && (
              <div className="hidden sm:inline-flex items-center p-0.5 rounded-full bg-white/[0.08] ring-1 ring-white/[0.1]">
                <button
                  type="button"
                  onClick={() => {
                    onSelectUniverse('floor');
                    if (activeTab === 'boutique') {
                      onSelectTab('inicio');
                    }
                  }}
                  className={`px-2 py-0.5 rounded-full font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                    universe === 'floor' && activeTab !== 'boutique'
                      ? 'bg-primary text-on-primary font-semibold'
                      : 'text-surface-variant/75 hover:text-inverse-on-surface'
                  }`}
                >
                  Ofertas
                </button>
                <button
                  type="button"
                  onClick={onOpenVault}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-mono text-[9.5px] uppercase tracking-wider transition-colors cursor-pointer ${
                    universe === 'vault' || activeTab === 'boutique'
                      ? 'bg-secondary-fixed text-on-secondary-fixed font-semibold'
                      : 'text-secondary-fixed/85 hover:text-secondary-fixed'
                  }`}
                >
                  <MaterialIcon name="diamond" className="text-[11px]" />
                  <span>VIP Vault</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMarqueePaused((prev) => !prev)}
              aria-label={
                marqueePaused
                  ? 'Reanudar cinta de anuncios'
                  : 'Pausar cinta de anuncios'
              }
              title={marqueePaused ? 'Reanudar' : 'Pausar'}
              className="w-6 h-6 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-surface-variant/75 hover:text-secondary-fixed flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <MaterialIcon
                name={marqueePaused ? 'play_arrow' : 'pause'}
                className="text-[14px]"
              />
            </button>
          </div>
        </div>
      </div>

      {/* Header Principal Sticky con Glassmorphism y Elevación al Scroll */}
      <header
        className={`header-scroll-elevate sticky top-0 inset-x-0 z-50 transition-editorial border-b ${
          scrolled
            ? 'bg-surface/92 backdrop-blur-2xl border-on-surface/[0.09] shadow-[0_12px_32px_-14px_rgba(26,24,24,0.14)]'
            : 'bg-surface/96 backdrop-blur-xl border-on-surface/[0.06]'
        }`}
      >
        <div
          className={`max-w-7xl mx-auto px-4 md:px-8 flex items-center justify-between gap-3 xl:gap-5 transition-[height] duration-300 ${
            scrolled ? 'h-16 sm:h-[68px]' : 'h-[72px] sm:h-20'
          }`}
        >
          {/* Marca (Double-Bezel logo + tipografía editorial) */}
          <div className="flex items-center gap-4 xl:gap-5 shrink-0">
            <button
              type="button"
              onClick={() => handleNavAction('inicio')}
              aria-label="Importaciones Ontario — Ir al inicio"
              className="group flex items-center gap-2.5 sm:gap-3 min-w-0 sm:shrink-0 cursor-pointer rounded-2xl text-left"
            >
              <span className="p-0.5 rounded-[14px] bg-on-surface/[0.04] ring-1 ring-on-surface/[0.09] group-hover:ring-primary/35 transition-editorial shrink-0">
                <span className="w-9 h-9 sm:w-10 sm:h-10 xl:w-11 xl:h-11 rounded-[12px] bg-white overflow-hidden flex items-center justify-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)]">
                  <img
                    src={LOGO_PATH}
                    alt="Logo de Importaciones Ontario"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  />
                </span>
              </span>
              <span className="flex flex-col min-w-0">
                <span className="sm:hidden font-mono text-[8.5px] tracking-[0.2em] text-outline uppercase leading-none">
                  Importaciones
                </span>
                <span className="sm:hidden font-serif text-[19px] leading-none tracking-[-0.02em] text-on-surface font-bold mt-0.5">
                  Ontario
                </span>
                <span className="hidden sm:block font-serif text-[17px] xl:text-[19px] leading-tight tracking-[-0.02em] text-on-surface font-bold whitespace-nowrap">
                  Importaciones Ontario
                </span>
              </span>
            </button>

            {/* Navegación Principal Desktop */}
            <nav
              className="hidden lg:flex items-center gap-0.5 xl:gap-1 shrink-0"
              aria-label="Principal"
            >
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-current={item.active ? 'page' : undefined}
                  onClick={() =>
                    handleNavAction(
                      item.tab,
                      item.presetUniverse,
                      item.presetCategory
                    )
                  }
                  className={`relative px-2.5 xl:px-3 py-2 rounded-full font-label-lg text-[13px] flex items-center gap-1.5 transition-editorial shrink-0 whitespace-nowrap cursor-pointer ${
                    item.active
                      ? item.isVault
                        ? 'bg-obsidian text-secondary-fixed shadow-xs ring-1 ring-secondary-fixed/25'
                        : 'bg-on-surface/[0.07] text-on-surface font-bold'
                      : item.isVault
                      ? 'bg-tertiary-fixed/40 text-on-tertiary-fixed ring-1 ring-tertiary/20 hover:bg-obsidian hover:text-secondary-fixed'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-on-surface/[0.04]'
                  }`}
                >
                  {item.isVault && (
                    <MaterialIcon name="diamond" className="text-[14px]" />
                  )}
                  <span>{item.label}</span>
                  {item.badge && (
                    <span
                      className={`hidden xl:inline-flex font-mono text-[10px] px-1.5 py-0.5 rounded-full leading-none ${
                        item.active
                          ? 'bg-primary text-on-primary'
                          : 'bg-primary/10 text-primary'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  {item.active && !item.isVault && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-4 h-[2px] rounded-full bg-primary"
                    />
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Buscador + Acciones */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Buscador Inline (Tablet md y Desktop xl+) */}
            <div
              className={`hidden md:flex lg:hidden xl:flex items-center h-10 pl-3.5 pr-3 rounded-full bg-surface-container-low/90 ring-1 ring-on-surface/[0.08] focus-within:ring-primary/45 focus-within:bg-surface-container-lowest transition-editorial ${
                hasVaultAccess ? 'w-56 xl:w-60' : 'w-56 xl:w-64'
              }`}
            >
              <MaterialIcon
                name="search"
                className="text-outline text-[18px] mr-2 shrink-0"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    e.key === 'Enter' &&
                    searchQuery.trim() &&
                    activeTab === 'inicio'
                  ) {
                    onSelectTab(
                      'explorar',
                      hasVaultAccess ? 'all' : 'floor',
                      'Todas'
                    );
                  }
                }}
                placeholder="Buscar SKU o prenda..."
                aria-label="Buscar ropa, tenis o SKU en Importaciones Ontario"
                className="w-full min-w-0 bg-transparent text-[13px] text-on-surface placeholder:text-outline/85 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Limpiar búsqueda"
                  onClick={() => onSearchChange('')}
                  className="w-6 h-6 flex items-center justify-center text-outline hover:text-primary shrink-0 cursor-pointer rounded-full"
                >
                  <MaterialIcon name="close" className="text-[15px]" />
                </button>
              )}
            </div>

            {/* Botón de búsqueda compacto (Móvil <768px y Laptop 1024-1279px) */}
            <button
              type="button"
              aria-label={mobileSearchOpen ? 'Cerrar buscador' : 'Abrir buscador'}
              aria-expanded={mobileSearchOpen}
              onClick={() => {
                setMobileSearchOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className={`flex md:hidden lg:flex xl:hidden w-10 h-10 items-center justify-center rounded-full transition-editorial cursor-pointer ${
                mobileSearchOpen
                  ? 'bg-obsidian text-inverse-on-surface'
                  : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface ring-1 ring-on-surface/[0.07]'
              }`}
            >
              <MaterialIcon
                name={mobileSearchOpen ? 'close' : 'search'}
                className="text-[20px]"
              />
            </button>

            {/* Notificaciones */}
            <div className="relative">
              <button
                type="button"
                aria-label="Avisos y notificaciones"
                aria-expanded={notifOpen}
                aria-haspopup="true"
                onClick={() => setNotifOpen((prev) => !prev)}
                className={`relative w-10 h-10 flex items-center justify-center rounded-full transition-editorial cursor-pointer ${
                  notifOpen
                    ? 'bg-obsidian text-inverse-on-surface'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-primary ring-1 ring-on-surface/[0.07]'
                }`}
              >
                <MaterialIcon name="notifications" className="text-[20px]" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-primary text-on-primary font-mono text-[9.5px] flex items-center justify-center leading-none font-semibold tabular-nums ring-2 ring-surface">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setNotifOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.97 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute right-0 top-12 w-[320px] sm:w-[356px] bg-surface-container-lowest rounded-2xl shadow-[0_24px_60px_-15px_rgba(26,24,24,0.22)] p-4 z-50 ring-1 ring-on-surface/[0.09]"
                    >
                      <div className="flex items-center justify-between pb-3 mb-2.5 border-b border-on-surface/[0.07]">
                        <div>
                          <span className="font-label-lg text-on-surface font-bold block">
                            Avisos Ontario
                          </span>
                          <span className="text-[11px] text-outline">
                            Actualizaciones de catálogo y pedidos
                          </span>
                        </div>
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={onMarkAllRead}
                            className="font-label-sm text-primary hover:underline cursor-pointer"
                          >
                            Marcar leídos
                          </button>
                        )}
                      </div>
                      <div className="flex flex-col gap-2 max-h-72 overflow-y-auto pr-0.5">
                        {visibleNotifications.map((n) => (
                          <div
                            key={n.id}
                            className={`p-3 rounded-xl transition-colors border ${
                              n.read
                                ? 'bg-surface-container-low/55 border-transparent'
                                : 'bg-primary/[0.04] border-primary/15'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 font-label-sm uppercase ${
                                  n.universe === 'floor'
                                    ? 'text-primary'
                                    : 'text-tertiary'
                                }`}
                              >
                                {!n.read && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-current" />
                                )}
                                {n.universe === 'floor'
                                  ? 'Catálogo Ontario'
                                  : 'El Vault'}
                              </span>
                              <span className="font-mono text-[10px] text-outline">
                                {n.time}
                              </span>
                            </div>
                            <p className="font-label-md text-on-surface mt-1.5">
                              {n.title}
                            </p>
                            <p className="font-body-sm text-on-surface-variant mt-0.5">
                              {n.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Botón Bolsa de Compras */}
            <button
              type="button"
              aria-label={`Bolsa de compras (${cartCount} artículos)`}
              onClick={onOpenBag}
              className="group relative h-10 pl-3 sm:pl-3.5 pr-2 sm:pr-2.5 flex items-center justify-center gap-2 rounded-full bg-obsidian text-inverse-on-surface hover:bg-primary active:scale-[0.98] transition-editorial shadow-[0_6px_18px_-6px_rgba(26,24,24,0.35)] cursor-pointer shrink-0"
            >
              <MaterialIcon name="shopping_bag" className="text-[19px]" />
              <span className="hidden sm:inline font-label-md text-[12.5px] tracking-wide whitespace-nowrap">
                {!hasVaultAccess && cartCount > 0 && cartSubtotal > 0 ? (
                  <>
                    <span className="hidden xl:inline font-mono font-medium">
                      {formatMXN(cartSubtotal)}
                    </span>
                    <span className="xl:hidden">Bolsa</span>
                  </>
                ) : (
                  <span>Bolsa</span>
                )}
              </span>
              <span
                className={`min-w-[22px] h-[22px] px-1.5 rounded-full font-mono text-[11px] flex items-center justify-center leading-none font-semibold tabular-nums transition-colors ${
                  cartCount > 0
                    ? 'bg-secondary-fixed text-on-secondary-fixed'
                    : 'bg-white/15 text-inverse-on-surface'
                }`}
              >
                {cartCount}
              </span>
            </button>

            {/* Botón Menú Móvil con Morph Animado */}
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú de navegación'}
              aria-expanded={mobileMenuOpen}
              onClick={() => {
                setMobileMenuOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="lg:hidden w-10 h-10 rounded-full bg-surface-container-low ring-1 ring-on-surface/[0.08] flex items-center justify-center text-on-surface cursor-pointer transition-editorial hover:bg-surface-container-high"
            >
              <span className="relative w-4 h-3.5 flex flex-col justify-between items-center">
                <span
                  className={`block h-[1.75px] w-4 rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    mobileMenuOpen ? 'translate-y-[6px] rotate-45' : ''
                  }`}
                />
                <span
                  className={`block h-[1.75px] w-4 rounded-full bg-current transition-opacity duration-200 ${
                    mobileMenuOpen ? 'opacity-0' : 'opacity-100'
                  }`}
                />
                <span
                  className={`block h-[1.75px] w-4 rounded-full bg-current transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
                    mobileMenuOpen ? '-translate-y-[6px] -rotate-45' : ''
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Barra de Búsqueda Expandible (Móvil y Laptop compacta) */}
        <AnimatePresence>
          {mobileSearchOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="md:hidden lg:block xl:hidden overflow-hidden border-t border-on-surface/[0.07] bg-surface"
            >
              <div className="max-w-7xl mx-auto px-4 md:px-8 py-3 flex items-center gap-2">
                <div className="flex-1 flex items-center h-11 px-3.5 rounded-full bg-surface-container-low ring-1 ring-on-surface/[0.09] focus-within:ring-primary/45 focus-within:bg-surface-container-lowest">
                  <MaterialIcon
                    name="search"
                    className="text-outline text-[18px] mr-2 shrink-0"
                  />
                  <input
                    ref={mobileSearchInputRef}
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && searchQuery.trim()) {
                        onSelectTab(
                          'explorar',
                          hasVaultAccess ? 'all' : 'floor',
                          'Todas'
                        );
                        setMobileSearchOpen(false);
                      }
                    }}
                    placeholder="Buscar SKU 001, tenis, sudadera..."
                    aria-label="Buscar en catálogo móvil"
                    className="w-full min-w-0 bg-transparent text-[14px] text-on-surface placeholder:text-outline focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Limpiar búsqueda"
                      onClick={() => onSearchChange('')}
                      className="w-7 h-7 flex items-center justify-center text-outline"
                    >
                      <MaterialIcon name="close" className="text-[16px]" />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Menú Lateral Móvil (Slide-Over Editorial) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div
            className="fixed inset-0 z-50 lg:hidden flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label="Menú de navegación Importaciones Ontario"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-obsidian/60 backdrop-blur-md"
            />

            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-[86vw] max-w-sm h-[100dvh] bg-surface flex flex-col justify-between shadow-2xl border-l border-on-surface/[0.08]"
            >
              <div>
                <div className="px-6 py-5 border-b border-on-surface/[0.07] flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-xl overflow-hidden ring-1 ring-on-surface/10 bg-white">
                      <img
                        src={LOGO_PATH}
                        alt="Importaciones Ontario"
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <div>
                      <span className="font-serif font-bold text-[16px] text-on-surface block leading-tight">
                        Importaciones Ontario
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-outline">
                        Catálogo 2026
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar menú"
                    onClick={() => setMobileMenuOpen(false)}
                    className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface cursor-pointer"
                  >
                    <MaterialIcon name="close" className="text-[20px]" />
                  </button>
                </div>

                <nav className="p-5 flex flex-col gap-1.5" aria-label="Navegación móvil">
                  <span className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-outline">
                    Explorar tienda
                  </span>
                  {navLinks.map((item, idx) => (
                    <motion.button
                      key={item.id}
                      type="button"
                      initial={{ opacity: 0, x: 16 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        delay: 0.05 + idx * 0.04,
                        duration: 0.3,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      onClick={() =>
                        handleNavAction(
                          item.tab,
                          item.presetUniverse,
                          item.presetCategory
                        )
                      }
                      className={`w-full px-4 py-3.5 rounded-2xl flex items-center justify-between font-label-lg text-[15px] transition-editorial cursor-pointer ${
                        item.active
                          ? item.isVault
                            ? 'bg-obsidian text-secondary-fixed'
                            : 'bg-primary text-on-primary shadow-sm'
                          : 'bg-surface-container-low/60 text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {item.isVault && (
                          <MaterialIcon name="diamond" className="text-[18px]" />
                        )}
                        <span>{item.label}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        {item.badge && (
                          <span
                            className={`font-mono text-[11px] px-2 py-0.5 rounded-full ${
                              item.active
                                ? 'bg-white/20 text-on-primary'
                                : 'bg-primary/10 text-primary'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        <MaterialIcon
                          name="arrow_forward"
                          className="text-[17px] opacity-70"
                        />
                      </span>
                    </motion.button>
                  ))}
                </nav>

                {/* Herramientas Rápidas */}
                <div className="px-5 pt-2">
                  <span className="px-3 pb-2 block font-mono text-[10px] uppercase tracking-[0.16em] text-outline">
                    Herramientas rápidas
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenQrScanner();
                      }}
                      className="p-3.5 rounded-2xl bg-surface-container-low hover:bg-surface-container text-left flex flex-col gap-1.5 cursor-pointer transition-colors"
                    >
                      <MaterialIcon
                        name="qr_code_scanner"
                        className="text-[20px] text-primary"
                      />
                      <span className="font-label-md text-on-surface">
                        Buscar SKU
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenVoiceSearch();
                      }}
                      className="p-3.5 rounded-2xl bg-surface-container-low hover:bg-surface-container text-left flex flex-col gap-1.5 cursor-pointer transition-colors"
                    >
                      <MaterialIcon
                        name="mic"
                        className="text-[20px] text-primary"
                      />
                      <span className="font-label-md text-on-surface">
                        Sugerencias
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Pie del Menú Móvil */}
              <div className="p-5 border-t border-on-surface/[0.07] bg-surface-container-low/70 flex flex-col gap-3">
                <a
                  href={whatsappDirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-4 rounded-full bg-obsidian text-inverse-on-surface font-label-md uppercase flex items-center justify-between shadow-md"
                >
                  <span className="flex items-center gap-2 pl-1">
                    <MaterialIcon
                      name="chat"
                      className="text-[18px] text-secondary-fixed"
                    />
                    <span>WhatsApp {settings.whatsappDisplay}</span>
                  </span>
                  <span className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center">
                    <MaterialIcon name="north_east" className="text-[15px]" />
                  </span>
                </a>
                <p className="text-center font-mono text-[10.5px] text-outline">
                  Pesos Mexicanos (MXN) · Envíos a todo México
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
