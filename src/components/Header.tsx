import React, { useState } from 'react';
import { NavTab, NotificationItem, Universe } from '../types/duality';
import { USER_AVATAR_URL } from '../data/catalog';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface HeaderProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  universe: Universe;
  hasVaultAccess: boolean;
  onSelectUniverse: (universe: Universe) => void;
  onOpenVault: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  cartCount: number;
  onOpenBag: () => void;
  onOpenVoiceSearch: () => void;
  onOpenQrScanner: () => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  universe,
  hasVaultAccess,
  onSelectUniverse,
  onOpenVault,
  searchQuery,
  onSearchChange,
  cartCount,
  onOpenBag,
  onOpenVoiceSearch,
  onOpenQrScanner,
  notifications,
  onMarkAllRead,
}) => {
  const [notifOpen, setNotifOpen] = useState(false);

  const visibleNotifications = hasVaultAccess
    ? notifications
    : notifications.filter((n) => n.universe !== 'vault');
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const navItems: { id: NavTab; label: string; icon: string }[] = [
    { id: 'inicio', label: 'Inicio', icon: 'storefront' },
    { id: 'explorar', label: 'Explorar', icon: 'explore' },
    ...(hasVaultAccess
      ? [{ id: 'boutique' as NavTab, label: 'El Vault', icon: 'diamond' }]
      : []),
    { id: 'perfil', label: 'Perfil', icon: 'person' },
  ];

  return (
    <header className="sticky top-0 inset-x-0 z-50 bg-surface/95 backdrop-blur-xl shadow-[0_1px_12px_rgba(0,0,0,0.05)]">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-20 flex items-center justify-between gap-4">
        {/* Marca + Navegación Principal */}
        <div className="flex items-center gap-5 shrink-0">
          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-inverse-surface flex items-center justify-center text-secondary-fixed shadow-sm shrink-0">
              <MaterialIcon name="contrast" className="text-[18px]" />
            </div>
            <span className="font-headline-lg text-[19px] xl:text-[21px] tracking-tight text-on-surface font-bold whitespace-nowrap">
              Importaciones Ontario
            </span>
          </button>

          <nav
            className="hidden lg:flex items-center gap-1 shrink-0"
            aria-label="Navegación principal"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              const isVaultTab = item.id === 'boutique';
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() =>
                    isVaultTab ? onOpenVault() : onSelectTab(item.id)
                  }
                  className={`px-3 py-1.5 rounded-full font-label-lg text-label-lg flex items-center gap-1.5 transition-colors shrink-0 whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? isVaultTab
                        ? 'bg-inverse-surface text-secondary-fixed font-bold'
                        : 'bg-primary/10 text-primary font-bold'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <MaterialIcon name={item.icon} className="text-[18px]" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Buscador + Selector de Universo (El botón VAULT SOLO existe con acceso desde WhatsApp 4651151163) */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex w-48 md:w-60 items-center h-10 px-3.5 rounded-full bg-surface-container-low">
            <MaterialIcon
              name="search"
              className="text-outline text-[18px] mr-2 shrink-0"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  searchQuery.trim() &&
                  activeTab === 'inicio'
                ) {
                  onSelectTab('explorar');
                }
              }}
              placeholder="Buscar en Ontario..."
              aria-label="Buscar en Importaciones Ontario"
              className="w-full min-w-0 bg-transparent font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none rounded"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => onSearchChange('')}
                className="w-6 h-6 flex items-center justify-center text-outline hover:text-primary shrink-0 cursor-pointer"
              >
                <MaterialIcon name="close" className="text-[16px]" />
              </button>
            )}
            <button
              type="button"
              aria-label="Búsqueda por voz"
              onClick={onOpenVoiceSearch}
              className="w-7 h-7 flex items-center justify-center text-on-surface-variant hover:text-primary shrink-0 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <MaterialIcon name="mic" className="text-[18px]" />
            </button>
            <button
              type="button"
              aria-label="Escanear código"
              onClick={onOpenQrScanner}
              className="w-7 h-7 flex items-center justify-center text-on-surface-variant hover:text-primary shrink-0 cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <MaterialIcon name="qr_code_scanner" className="text-[18px]" />
            </button>
          </div>

          {hasVaultAccess && (
            <div className="inline-flex p-1 rounded-full bg-surface-container-high shadow-inner shrink-0">
              <button
                type="button"
                onClick={() => {
                  onSelectUniverse('floor');
                  if (activeTab === 'boutique') {
                    onSelectTab('inicio');
                  }
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label-sm text-label-sm uppercase transition-all whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  universe === 'floor' && activeTab !== 'boutique'
                    ? 'bg-primary text-on-primary shadow-[0_2px_8px_rgba(188,0,10,0.25)]'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name="bolt" className="text-[14px]" />
                <span>OFERTAS</span>
              </button>
              <button
                type="button"
                onClick={onOpenVault}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label-sm text-label-sm uppercase transition-all whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  universe === 'vault' || activeTab === 'boutique'
                    ? 'bg-inverse-surface text-secondary-fixed shadow-[0_2px_8px_rgba(49,48,48,0.3)]'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name="diamond" className="text-[14px]" />
                <span>VAULT</span>
              </button>
            </div>
          )}
        </div>

        {/* Acciones de Utilidad */}
        <div className="flex items-center gap-2.5 shrink-0 relative">
          <button
            type="button"
            aria-label="Notificaciones"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative w-10 h-10 flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:text-primary transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <MaterialIcon name="notifications" className="text-[20px]" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-primary text-on-primary font-label-sm text-[9px] flex items-center justify-center leading-none font-bold tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setNotifOpen(false)}
              />
              <div className="absolute right-0 top-13 w-80 bg-surface-container-lowest rounded-2xl shadow-2xl p-4 z-50 border border-surface-container-high">
                <div className="flex items-center justify-between pb-3 mb-2 border-b border-surface-container">
                  <span className="font-label-lg text-label-lg text-on-surface font-bold">
                    Alertas Ontario
                  </span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={onMarkAllRead}
                      className="font-label-sm text-label-sm text-primary hover:underline cursor-pointer"
                    >
                      Marcar leídas
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-2 max-h-72 overflow-y-auto">
                  {visibleNotifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-3 rounded-xl transition-colors ${
                        n.read ? 'bg-surface-container-low/60' : 'bg-primary/5'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-label-sm text-label-sm uppercase ${
                            n.universe === 'floor'
                              ? 'text-primary'
                              : 'text-tertiary'
                          }`}
                        >
                          {n.universe === 'floor'
                            ? 'Ofertas Flash'
                            : 'El Vault'}
                        </span>
                        <span className="font-body-sm text-body-sm text-outline">
                          {n.time}
                        </span>
                      </div>
                      <p className="font-label-md text-label-md text-on-surface mt-1">
                        {n.title}
                      </p>
                      <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                        {n.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          <button
            type="button"
            aria-label="Bolsa de compras"
            onClick={onOpenBag}
            className="relative w-10 h-10 flex items-center justify-center rounded-full bg-surface-container-low text-on-surface-variant hover:text-primary transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <MaterialIcon name="shopping_bag" className="text-[20px]" />
            {cartCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-on-primary font-label-sm text-[10px] flex items-center justify-center leading-none font-bold tabular-nums">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="Ir a Perfil"
            onClick={() => onSelectTab('perfil')}
            className="w-10 h-10 flex items-center justify-center cursor-pointer rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="w-9 h-9 rounded-full overflow-hidden ring-2 ring-surface-container-high">
              <SafeImage
                src={USER_AVATAR_URL}
                alt="Perfil de cliente Importaciones Ontario"
                fallbackIcon="person"
              />
            </div>
          </button>
        </div>
      </div>

      {/* Navegación móvil */}
      <div className="lg:hidden border-t border-surface-container px-4 py-2 flex items-center justify-around gap-1 bg-surface">
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                item.id === 'boutique' ? onOpenVault() : onSelectTab(item.id)
              }
              className={`px-3 py-1.5 rounded-full font-label-md text-label-md flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                isActive
                  ? item.id === 'boutique'
                    ? 'bg-inverse-surface text-secondary-fixed font-bold'
                    : 'bg-primary/10 text-primary font-bold'
                  : 'text-on-surface-variant'
              }`}
            >
              <MaterialIcon name={item.icon} className="text-[16px]" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </header>
  );
};
