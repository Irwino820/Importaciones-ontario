import React, { useState } from 'react';
import { ONTARIO_COMBOS } from '../data/catalog';
import { NavTab, Product, Universe } from '../types/duality';
import {
  OWNER_WHATSAPP_DISPLAY,
  buildOwnerWhatsAppLink,
} from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface HomeDualHubProps {
  universe: Universe;
  hasVaultAccess: boolean;
  onSelectUniverse: (u: Universe) => void;
  onOpenVault: () => void;
  countdown: { hours: string; minutes: string; seconds: string };
  products: Product[];
  onAddToCart: (product: Product, variant?: string) => void;
  onAddComboToCart: (comboProducts: Product[]) => void;
  onInspectProduct: (product: Product) => void;
  onNavigate: (tab: NavTab, presetUniverse?: Universe | 'all') => void;
  onOpenCertificateModal: () => void;
}

export const HomeDualHub: React.FC<HomeDualHubProps> = ({
  universe,
  hasVaultAccess,
  onSelectUniverse,
  onOpenVault,
  countdown,
  products,
  onAddToCart,
  onAddComboToCart,
  onInspectProduct,
  onNavigate,
  onOpenCertificateModal,
}) => {
  const [discoveryFilter, setDiscoveryFilter] = useState<'all' | Universe>(
    'all'
  );
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [comboIndex, setComboIndex] = useState(0);

  const flashGridProducts = products.filter(
    (p) => p.universe === 'floor' && p.placement.includes('flash-grid')
  );

  // Strictly exclude Vault items when visitor did NOT come from owner's WhatsApp 4651151163
  const allDiscoveryProducts = hasVaultAccess
    ? [
        ...products.filter(
          (p) => p.universe === 'floor' && p.placement.includes('discovery')
        ).slice(0, 2),
        ...products.filter(
          (p) => p.universe === 'vault' && p.placement.includes('discovery')
        ).slice(0, 2),
      ].sort((a, b) => (a.id > b.id ? 1 : -1))
    : products.filter(
        (p) => p.universe === 'floor' && p.placement.includes('discovery')
      );

  const effectiveDiscoveryFilter = hasVaultAccess ? discoveryFilter : 'all';
  const filteredDiscovery =
    effectiveDiscoveryFilter === 'all'
      ? allDiscoveryProducts
      : products.filter(
          (p) =>
            p.placement.includes('discovery') &&
            p.universe === effectiveDiscoveryFilter
        );

  const availableCombos = hasVaultAccess
    ? ONTARIO_COMBOS
    : ONTARIO_COMBOS.filter((c) => !c.requiresVault);

  const safeComboIndex = comboIndex % availableCombos.length;
  const activeCombo = availableCombos[safeComboIndex] ?? availableCombos[0];
  const comboPrimaryProduct = products.find(
    (p) => p.id === activeCombo.primaryProductId
  );
  const comboSecondaryProduct = products.find(
    (p) => p.id === activeCombo.secondaryProductId
  );

  const audemarsProduct = products.find((p) => p.id === 'audemars-skeleton-1de1');
  const birkinProduct = products.find((p) => p.id === 'birkin-30-archival');
  const chanelProduct = products.find((p) => p.id === 'chanel-classic-flap');
  const mysteryBoxProduct = products.find(
    (p) => p.id === 'caja-sorpresa-ontario'
  );

  const ownerChatUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, quiero cotizar mayoreo y conocer novedades.'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 flex flex-col gap-10">
      {/* Fila Superior: Controlador (El botón de Vault SOLO aparece si vienes del WhatsApp 4651151163) + Temporizador */}
      <div className="flex flex-wrap items-center justify-between gap-4 md:gap-6">
        {hasVaultAccess ? (
          <div className="bg-surface-container-high p-1.5 rounded-full inline-flex items-center shadow-sm">
            <button
              type="button"
              onClick={() => onSelectUniverse('floor')}
              className={`flex items-center justify-center gap-2 py-2.5 px-5 md:px-6 rounded-full font-label-md text-label-md tracking-wider uppercase transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                universe === 'floor'
                  ? 'bg-primary text-on-primary shadow-md'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <MaterialIcon name="bolt" className="text-[18px]" />
              <span>Ofertas Flash (-80%)</span>
            </button>
            <button
              type="button"
              onClick={onOpenVault}
              className={`flex items-center justify-center gap-2 py-2.5 px-5 md:px-6 rounded-full font-label-md text-label-md tracking-wider uppercase transition-all active:scale-95 cursor-pointer whitespace-nowrap ${
                universe === 'vault'
                  ? 'bg-inverse-surface text-secondary-fixed shadow-md'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <MaterialIcon
                name="diamond"
                className={`text-[18px] ${
                  universe === 'vault'
                    ? 'text-secondary-fixed'
                    : 'text-tertiary'
                }`}
              />
              <span>El Vault (Lujo)</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 py-2.5 px-5 rounded-full bg-primary text-on-primary font-label-md text-label-md tracking-wider uppercase shadow-sm whitespace-nowrap">
              <MaterialIcon name="bolt" className="text-[18px]" />
              <span>Importaciones Ontario · Ofertas Flash</span>
            </span>
          </div>
        )}

        <div className="bg-primary/10 px-5 py-2.5 rounded-full flex items-center gap-4 text-on-surface-variant">
          <div className="flex items-center gap-2 text-primary">
            <MaterialIcon name="refresh" className="text-[18px] animate-spin" />
            <span className="font-label-md text-label-md uppercase font-bold whitespace-nowrap">
              VENTA FLASH EN VIVO
            </span>
          </div>
          <div className="flex items-center gap-1 font-label-md text-label-md font-bold text-on-surface tabular-nums">
            <span className="bg-primary text-on-primary px-2 py-0.5 rounded">
              {countdown.hours}
            </span>
            :
            <span className="bg-primary text-on-primary px-2 py-0.5 rounded">
              {countdown.minutes}
            </span>
            :
            <span className="bg-primary text-on-primary px-2 py-0.5 rounded">
              {countdown.seconds}
            </span>
          </div>
        </div>
      </div>

      {/* BANNER PRINCIPAL */}
      <section>
        {hasVaultAccess ? (
          /* Banner Dividido VIP: Ofertas Flash + El Vault Marcas de Lujo */
          <div className="relative w-full rounded-2xl overflow-hidden shadow-xl bg-inverse-surface text-inverse-on-surface">
            <div className="grid grid-cols-1 md:grid-cols-2 min-h-[340px]">
              {/* Izquierda: Ofertas Ontario */}
              <div className="relative p-8 md:p-10 flex flex-col justify-between bg-gradient-to-br from-primary-container/95 via-primary/85 to-tertiary-container/75 text-on-primary overflow-hidden">
                <div className="absolute -right-6 -bottom-6 opacity-15 pointer-events-none">
                  <MaterialIcon
                    name="local_fire_department"
                    className="text-[220px]"
                  />
                </div>
                <div className="relative z-10 flex flex-col items-start gap-2.5 max-w-md">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-md text-label-md uppercase font-bold tracking-wider shadow-sm">
                    <MaterialIcon name="flash_on" className="text-[14px]" />
                    HASTA 80% DESC.
                  </span>
                  <h1 className="font-headline-xl text-headline-xl leading-tight font-bold mt-1">
                    OFERTAS ONTARIO
                  </h1>
                  <p className="font-body-lg text-body-lg opacity-95">
                    Cajas sorpresa desde $2.99 y novedades virales de
                    importación por tiempo récord.
                  </p>
                </div>
                <div className="relative z-10 pt-6 flex items-end justify-between gap-6">
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-body-sm font-label-md mb-1.5 opacity-95">
                      <span>Inventario relámpago</span>
                      <span className="font-bold text-secondary-fixed tabular-nums">
                        87% vendido
                      </span>
                    </div>
                    <div className="w-full bg-surface-container-highest/40 h-2.5 rounded-full overflow-hidden">
                      <div className="bg-secondary-fixed h-full rounded-full w-[87%]" />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectUniverse('floor');
                      onNavigate('explorar', 'floor');
                    }}
                    className="py-2.5 px-6 bg-on-primary text-primary font-label-md text-label-md uppercase font-bold rounded-xl shadow hover:opacity-95 active:scale-95 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>Ver ofertas</span>
                    <MaterialIcon name="arrow_forward" className="text-[16px]" />
                  </button>
                </div>
              </div>

              {/* Derecha: El Vault — Puras Marcas de Lujo (Desbloqueado por WhatsApp 4651151163) */}
              <div className="relative p-8 md:p-10 flex flex-col justify-between bg-gradient-to-tl from-inverse-surface via-surface-container-highest/15 to-inverse-surface text-inverse-on-surface overflow-hidden">
                <div className="absolute -right-8 -top-8 opacity-10 pointer-events-none text-secondary-fixed">
                  <MaterialIcon name="shield" className="text-[240px]" />
                </div>
                <div className="relative z-10 flex flex-col items-start gap-2.5 max-w-md">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-highest/20 text-secondary-fixed font-label-md text-label-md uppercase tracking-widest font-semibold backdrop-blur-md">
                    <MaterialIcon name="verified" className="text-[14px]" />
                    Invitación WhatsApp Activa
                  </span>
                  <h2 className="font-headline-xl text-headline-xl font-serif italic text-secondary-fixed leading-tight mt-1">
                    EL VAULT · LUJO
                  </h2>
                  <p className="font-body-lg text-body-lg text-surface-container opacity-90">
                    Puras marcas de lujo: Audemars Piguet, Patek Philippe,
                    Hermès, Chanel, Louis Vuitton y Cartier.
                  </p>
                </div>
                <div className="relative z-10 pt-6 flex items-center justify-between gap-6">
                  <div className="flex items-center gap-2 text-secondary-fixed font-label-md text-label-md">
                    <MaterialIcon name="verified" className="text-[18px]" />
                    <span>100% Autenticadas</span>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenVault}
                    className="py-2.5 px-6 bg-secondary-fixed text-on-secondary-fixed font-label-md text-label-md uppercase font-bold rounded-xl shadow hover:bg-secondary-fixed-dim active:scale-95 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <span>Entrar al Vault</span>
                    <MaterialIcon name="lock_open" className="text-[16px]" />
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              aria-label="Ir directamente a El Vault de marcas de lujo"
              onClick={onOpenVault}
              className="hidden md:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-surface-container-lowest text-primary shadow-2xl items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
            >
              <MaterialIcon name="swap_horiz" className="text-[24px]" />
            </button>
          </div>
        ) : (
          /* Banner Público para Visitantes Generales (SIN botón ni mención del Vault) */
          <div className="relative w-full rounded-2xl overflow-hidden shadow-xl bg-gradient-to-br from-primary-container via-primary to-tertiary-container text-on-primary">
            <div className="grid grid-cols-1 md:grid-cols-12 min-h-[320px]">
              <div className="md:col-span-7 p-8 md:p-10 flex flex-col justify-between relative overflow-hidden">
                <div className="absolute -right-6 -bottom-6 opacity-15 pointer-events-none">
                  <MaterialIcon
                    name="local_fire_department"
                    className="text-[220px]"
                  />
                </div>
                <div className="relative z-10 flex flex-col items-start gap-3 max-w-lg">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-md text-label-md uppercase font-bold tracking-wider shadow-sm">
                    <MaterialIcon name="flash_on" className="text-[14px]" />
                    LIQUIDACIÓN HASTA 88% DESC.
                  </span>
                  <h1 className="font-headline-xl text-headline-xl leading-tight font-bold">
                    IMPORTACIONES ONTARIO
                  </h1>
                  <p className="font-body-lg text-body-lg opacity-95">
                    Tecnología, relojes inteligentes, moda urbana y cajas
                    sorpresa desde $2.99 directo de importación con envío rápido.
                  </p>
                </div>

                <div className="relative z-10 pt-6 flex flex-wrap items-end justify-between gap-6">
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center justify-between text-body-sm font-label-md mb-1.5 opacity-95">
                      <span>Lote relámpago de hoy</span>
                      <span className="font-bold text-secondary-fixed tabular-nums">
                        87% vendido
                      </span>
                    </div>
                    <div className="w-full bg-surface-container-highest/40 h-2.5 rounded-full overflow-hidden">
                      <div className="bg-secondary-fixed h-full rounded-full w-[87%]" />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('explorar', 'floor')}
                      className="py-2.5 px-6 bg-on-primary text-primary font-label-md text-label-md uppercase font-bold rounded-xl shadow hover:opacity-95 active:scale-95 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <span>Explorar Catálogo</span>
                      <MaterialIcon
                        name="arrow_forward"
                        className="text-[16px]"
                      />
                    </button>
                  </div>
                </div>
              </div>

              <div className="md:col-span-5 bg-inverse-surface/95 text-inverse-on-surface p-8 md:p-10 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-2">
                  <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary-fixed">
                    Destacado del Día
                  </span>
                  <h2 className="font-headline-lg text-headline-lg font-serif italic text-inverse-on-surface">
                    Caja Sorpresa Ontario $2.99
                  </h2>
                  <p className="font-body-md text-body-md text-surface-variant/90">
                    Cada caja incluye 2 a 3 artículos virales sellados de
                    nuestros contenedores recién llegados. Usa el cupón{' '}
                    <strong className="text-secondary-fixed">ONTARIO10</strong>{' '}
                    al pagar.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  {mysteryBoxProduct && (
                    <button
                      type="button"
                      onClick={() =>
                        onAddToCart(
                          mysteryBoxProduct,
                          mysteryBoxProduct.variants?.[0]
                        )
                      }
                      className="w-full py-3 px-5 rounded-xl bg-secondary-fixed text-on-secondary-fixed font-label-md text-label-md uppercase font-bold hover:bg-secondary-fixed-dim active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <MaterialIcon name="redeem" className="text-[18px]" />
                      <span>Añadir Caja Sorpresa ($2.99)</span>
                    </button>
                  )}
                  <a
                    href={ownerChatUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-5 rounded-xl bg-surface-container-highest/15 hover:bg-surface-container-highest/25 text-inverse-on-surface font-label-md text-label-md flex items-center justify-center gap-2 transition-colors"
                  >
                    <MaterialIcon name="chat" className="text-[18px] text-secondary-fixed" />
                    <span>WhatsApp Directo: {OWNER_WHATSAPP_DISPLAY}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* SECCIÓN 1: GANGAS RELÁMPAGO */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-8 rounded-full bg-primary" />
            <div>
              <h2 className="font-headline-lg text-headline-lg tracking-tight">
                Gangas Relámpago
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant">
                Liquidaciones extremas de Importaciones Ontario con inventario
                limitado
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explorar', 'floor')}
            className="font-label-lg text-label-lg text-primary font-bold flex items-center gap-1 hover:underline cursor-pointer whitespace-nowrap"
          >
            <span>Ver todas</span>
            <MaterialIcon name="chevron_right" className="text-[20px]" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {flashGridProducts.map((item) => (
            <div
              key={item.id}
              className="bg-surface-container-low rounded-2xl p-4 flex flex-col justify-between shadow-sm relative group hover:-translate-y-0.5 transition-transform duration-200"
            >
              {item.badgeText && (
                <span className="absolute top-4 left-4 z-10 px-2.5 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm font-bold shadow">
                  {item.badgeText}
                </span>
              )}
              {item.stockTag && (
                <span
                  className={`absolute top-4 right-4 z-10 px-2 py-1 rounded-full font-label-sm text-label-sm font-bold ${
                    item.stockTag === 'Más Viral'
                      ? 'bg-primary-fixed text-on-primary-fixed-variant'
                      : 'bg-secondary-container text-on-secondary-container'
                  }`}
                >
                  {item.stockTag}
                </span>
              )}

              <button
                type="button"
                onClick={() => onInspectProduct(item)}
                className="w-full h-56 rounded-xl overflow-hidden bg-surface-container relative mb-3 cursor-pointer text-left block focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <SafeImage
                  src={item.image}
                  alt={item.imageAlt}
                  fallbackIcon={item.fallbackIcon}
                  fallbackLabel={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </button>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label-sm text-label-sm text-outline uppercase font-semibold">
                    {item.category}
                  </span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant tabular-nums">
                    ★ {item.rating.toFixed(1)} ({item.reviewCount})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectProduct(item)}
                  className="block text-left font-label-lg text-label-lg text-on-surface font-bold mt-0.5 hover:text-primary transition-colors cursor-pointer"
                >
                  {item.title}
                </button>
                <div className="flex items-baseline gap-2 my-2 tabular-nums">
                  <span className="font-headline-lg text-headline-lg font-bold text-primary">
                    ${item.price.toFixed(2)}
                  </span>
                  {item.originalPrice && (
                    <span className="font-body-md text-body-md text-outline line-through">
                      ${item.originalPrice.toFixed(2)}
                    </span>
                  )}
                </div>
                <div className="w-full bg-surface-container-highest h-2 rounded-full overflow-hidden mb-3">
                  <div
                    className={`h-full rounded-full ${
                      item.id === 'anillo-smart-pulse'
                        ? 'bg-tertiary'
                        : 'bg-primary'
                    }`}
                    style={{ width: `${item.soldPercent ?? 85}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => onAddToCart(item, item.variants?.[0])}
                  className="w-full py-2.5 rounded-full bg-primary text-on-primary font-label-md text-label-md font-bold uppercase flex items-center justify-center gap-1.5 shadow-sm hover:bg-primary-container active:scale-95 transition-all cursor-pointer"
                >
                  <MaterialIcon
                    name="add_shopping_cart"
                    className="text-[18px]"
                  />
                  <span>Añadir</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECCIÓN 2: EL VAULT PRIVADO (SOLO VISIBLE SI VIENES DEL WHATSAPP 4651151163) */}
      {hasVaultAccess && (
        <section>
          <div className="relative w-full rounded-2xl bg-inverse-surface text-inverse-on-surface p-8 shadow-xl overflow-hidden">
            <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-secondary-fixed/10 blur-3xl pointer-events-none" />
            <div className="absolute left-1/3 -bottom-16 w-56 h-56 rounded-full bg-tertiary/20 blur-2xl pointer-events-none" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 flex flex-col gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-surface-container-highest/20 flex items-center justify-center text-secondary-fixed">
                    <MaterialIcon
                      name="workspace_premium"
                      className="text-[24px]"
                    />
                  </div>
                  <div>
                    <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary-fixed block">
                      SALÓN PRIVADO · WHATSAPP {OWNER_WHATSAPP_DISPLAY}
                    </span>
                    <h3 className="font-headline-lg text-headline-lg font-serif italic text-inverse-on-surface">
                      El Vault de Marcas de Lujo
                    </h3>
                  </div>
                  <span className="ml-2 px-3 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm font-bold uppercase tracking-wider shadow">
                    Acceso VIP
                  </span>
                </div>
                <p className="font-body-lg text-body-lg text-surface-variant/90 leading-relaxed">
                  Catálogo reservado con puras marcas de lujo: Audemars Piguet,
                  Patek Philippe, Hermès, Chanel, Louis Vuitton, Cartier y Loro
                  Piana.
                </p>
                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onOpenVault}
                    className="py-3 px-6 bg-gradient-to-r from-secondary-fixed to-secondary-fixed-dim text-on-secondary-fixed font-label-md text-label-md uppercase tracking-wider font-bold rounded-xl shadow transition-transform active:scale-95 flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <MaterialIcon name="key" className="text-[18px]" />
                    <span>Abrir El Vault</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Ver certificado de autenticidad"
                    onClick={onOpenCertificateModal}
                    className="w-12 h-12 rounded-xl bg-surface-container-highest/20 text-secondary-fixed flex items-center justify-center backdrop-blur-sm hover:bg-surface-container-highest/30 active:scale-95 transition-all cursor-pointer"
                  >
                    <MaterialIcon name="verified_user" className="text-[22px]" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() =>
                    audemarsProduct && onInspectProduct(audemarsProduct)
                  }
                  className="bg-surface-container-highest/15 hover:bg-surface-container-highest/25 rounded-xl p-5 text-center backdrop-blur-sm flex flex-col items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MaterialIcon
                    name="watch"
                    className="text-secondary-fixed text-[28px]"
                  />
                  <span className="font-label-sm text-label-sm text-surface-variant uppercase mt-1">
                    Audemars
                  </span>
                  <span className="font-label-lg text-label-lg text-inverse-on-surface font-semibold">
                    1 de 1
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    birkinProduct && onInspectProduct(birkinProduct)
                  }
                  className="bg-surface-container-highest/15 hover:bg-surface-container-highest/25 rounded-xl p-5 text-center backdrop-blur-sm flex flex-col items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MaterialIcon
                    name="shopping_basket"
                    className="text-secondary-fixed text-[28px]"
                  />
                  <span className="font-label-sm text-label-sm text-surface-variant uppercase mt-1">
                    Hermès
                  </span>
                  <span className="font-label-lg text-label-lg text-inverse-on-surface font-semibold">
                    Birkin 30
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    chanelProduct && onInspectProduct(chanelProduct)
                  }
                  className="bg-surface-container-highest/15 hover:bg-surface-container-highest/25 rounded-xl p-5 text-center backdrop-blur-sm flex flex-col items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MaterialIcon
                    name="diamond"
                    className="text-secondary-fixed text-[28px]"
                  />
                  <span className="font-label-sm text-label-sm text-surface-variant uppercase mt-1">
                    Chanel
                  </span>
                  <span className="font-label-lg text-label-lg text-inverse-on-surface font-semibold">
                    Flap 2.55
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECCIÓN 3: COMBOS ONTARIO */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-8 rounded-full bg-tertiary" />
            <div>
              <h2 className="font-headline-lg text-headline-lg tracking-tight">
                Combos Ontario
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant">
                {activeCombo.subtitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {availableCombos.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setComboIndex((prev) => (prev + 1) % availableCombos.length)
                }
                className="px-3 py-1 rounded-full bg-surface-container-high text-on-surface-variant hover:text-on-surface font-label-sm text-label-sm font-bold cursor-pointer transition-colors"
              >
                Siguiente combo
              </button>
            )}
            <span className="px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-md text-label-md font-bold">
              {activeCombo.tag}
            </span>
          </div>
        </div>

        <div className="bg-surface-container rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between pb-4 mb-4">
            <span className="font-headline-lg text-headline-lg font-serif italic text-on-surface">
              {activeCombo.title}
            </span>
            <span className="font-label-md text-label-md text-tertiary font-bold uppercase tracking-wider">
              {activeCombo.savingsLabel}
            </span>
          </div>

          {comboPrimaryProduct && comboSecondaryProduct && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 relative">
                {/* Elemento 1 */}
                <button
                  type="button"
                  onClick={() => onInspectProduct(comboPrimaryProduct)}
                  className="bg-surface-container-lowest rounded-xl p-4 flex gap-4 items-center shadow-xs text-left hover:shadow-md transition-shadow cursor-pointer"
                >
                  <div className="relative w-28 h-28 md:w-32 md:h-32 rounded-lg overflow-hidden bg-surface-container-low shrink-0">
                    <span
                      className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded font-label-sm text-[9px] uppercase font-bold z-10 ${
                        comboPrimaryProduct.universe === 'vault'
                          ? 'bg-inverse-surface text-secondary-fixed'
                          : 'bg-primary text-on-primary'
                      }`}
                    >
                      {comboPrimaryProduct.universe === 'vault'
                        ? comboPrimaryProduct.brand
                        : 'OFERTA'}
                    </span>
                    <SafeImage
                      src={comboPrimaryProduct.image}
                      alt={comboPrimaryProduct.imageAlt}
                      fallbackIcon={comboPrimaryProduct.fallbackIcon}
                      darkFallback={comboPrimaryProduct.universe === 'vault'}
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label-sm text-label-sm text-outline uppercase font-semibold">
                      {comboPrimaryProduct.subtitle ??
                        comboPrimaryProduct.category}
                    </span>
                    <p className="font-label-lg text-label-lg font-bold text-on-surface">
                      {comboPrimaryProduct.title}
                    </p>
                    <span
                      className={`font-headline-md text-headline-md font-bold mt-1 tabular-nums ${
                        comboPrimaryProduct.universe === 'vault'
                          ? 'font-serif text-tertiary'
                          : 'text-primary'
                      }`}
                    >
                      $
                      {comboPrimaryProduct.universe === 'vault'
                        ? comboPrimaryProduct.price.toLocaleString('en-US')
                        : comboPrimaryProduct.price.toFixed(2)}
                    </span>
                  </div>
                </button>

                {/* Conector + */}
                <div className="hidden sm:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-primary text-on-primary items-center justify-center shadow-md z-10 pointer-events-none">
                  <MaterialIcon name="add" className="text-[20px]" />
                </div>

                {/* Elemento 2 */}
                <button
                  type="button"
                  onClick={() => onInspectProduct(comboSecondaryProduct)}
                  className="bg-surface-container-lowest rounded-xl p-4 flex gap-4 items-center shadow-xs text-left hover:shadow-md transition-shadow cursor-pointer"
                >
                  <div className="relative w-28 h-28 md:w-32 md:h-32 rounded-lg overflow-hidden bg-surface-container-low shrink-0">
                    <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded bg-primary text-on-primary font-label-sm text-[9px] uppercase font-bold z-10">
                      ONTARIO
                    </span>
                    <SafeImage
                      src={comboSecondaryProduct.image}
                      alt={comboSecondaryProduct.imageAlt}
                      fallbackIcon={comboSecondaryProduct.fallbackIcon}
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label-sm text-label-sm text-outline uppercase font-semibold">
                      {comboSecondaryProduct.subtitle ??
                        comboSecondaryProduct.category}
                    </span>
                    <p className="font-label-lg text-label-lg font-bold text-on-surface">
                      {comboSecondaryProduct.title}
                    </p>
                    <span className="font-headline-md text-headline-md font-bold text-primary mt-1 tabular-nums">
                      ${comboSecondaryProduct.price.toFixed(2)}
                    </span>
                  </div>
                </button>
              </div>

              {/* Resumen del Combo */}
              <div className="lg:col-span-4 bg-surface-container-high rounded-xl p-5 flex flex-col justify-between gap-4 h-full">
                <div className="flex flex-col">
                  <span className="font-label-md text-label-md text-outline uppercase">
                    Total del Paquete
                  </span>
                  <span className="font-headline-lg text-headline-lg font-bold text-on-surface mt-1 tabular-nums">
                    $
                    {activeCombo.totalPrice.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onAddComboToCart([
                      comboPrimaryProduct,
                      comboSecondaryProduct,
                    ])
                  }
                  className="w-full py-3 px-5 rounded-xl bg-inverse-surface text-inverse-on-surface font-label-md text-label-md uppercase font-bold tracking-wider hover:opacity-95 active:scale-95 transition-all flex items-center justify-center gap-2 shadow cursor-pointer whitespace-nowrap"
                >
                  <span>Comprar Paquete</span>
                  <MaterialIcon name="auto_awesome" className="text-[18px]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* SECCIÓN 4: DESCUBRIMIENTOS HOY */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-8 rounded-full bg-secondary" />
            <h2 className="font-headline-lg text-headline-lg tracking-tight">
              Descubrimientos Hoy
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDiscoveryFilter('all')}
              className={`px-4 py-1.5 rounded-full font-label-md text-label-md transition-colors cursor-pointer whitespace-nowrap ${
                effectiveDiscoveryFilter === 'all'
                  ? 'bg-surface-container-high text-on-surface font-semibold'
                  : 'text-on-surface-variant hover:bg-surface-container-low'
              }`}
            >
              Todos
            </button>
            {hasVaultAccess ? (
              <button
                type="button"
                onClick={() => setShowFiltersPanel((prev) => !prev)}
                className={`px-4 py-1.5 rounded-full font-label-md text-label-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                  showFiltersPanel || discoveryFilter !== 'all'
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                <span>Filtros</span>
                <MaterialIcon name="tune" className="text-[16px]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onNavigate('explorar', 'floor')}
                className="px-4 py-1.5 rounded-full text-on-surface-variant hover:bg-surface-container-low font-label-md text-label-md transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
              >
                <span>Ver catálogo</span>
                <MaterialIcon name="chevron_right" className="text-[18px]" />
              </button>
            )}
          </div>
        </div>

        {hasVaultAccess && showFiltersPanel && (
          <div className="mb-5 p-4 rounded-2xl bg-surface-container-low flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-label-sm text-label-sm uppercase text-outline mr-1">
                Sección:
              </span>
              <button
                type="button"
                onClick={() => setDiscoveryFilter('all')}
                className={`px-3 py-1 rounded-full font-label-sm text-label-sm cursor-pointer ${
                  discoveryFilter === 'all'
                    ? 'bg-inverse-surface text-inverse-on-surface'
                    : 'bg-surface-container-lowest text-on-surface-variant'
                }`}
              >
                Todos ({allDiscoveryProducts.length})
              </button>
              <button
                type="button"
                onClick={() => setDiscoveryFilter('floor')}
                className={`px-3 py-1 rounded-full font-label-sm text-label-sm cursor-pointer ${
                  discoveryFilter === 'floor'
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest text-on-surface-variant'
                }`}
              >
                Solo Ofertas Flash
              </button>
              <button
                type="button"
                onClick={() => setDiscoveryFilter('vault')}
                className={`px-3 py-1 rounded-full font-label-sm text-label-sm cursor-pointer ${
                  discoveryFilter === 'vault'
                    ? 'bg-inverse-surface text-secondary-fixed'
                    : 'bg-surface-container-lowest text-on-surface-variant'
                }`}
              >
                Solo El Vault (Lujo)
              </button>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explorar', 'all')}
              className="font-label-md text-label-md text-primary hover:underline cursor-pointer flex items-center gap-1"
            >
              <span>Abrir catálogo completo</span>
              <MaterialIcon name="arrow_forward" className="text-[16px]" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {filteredDiscovery.slice(0, 4).map((item) => {
            const isVault = item.universe === 'vault';
            return (
              <div
                key={item.id}
                className="bg-surface-container-low rounded-2xl p-4 flex flex-col justify-between shadow-xs hover:-translate-y-0.5 transition-transform duration-200"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onInspectProduct(item)}
                    className="relative w-full h-48 rounded-xl overflow-hidden bg-surface-container mb-3 block cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span
                      className={`absolute top-2 left-2 z-10 px-2.5 py-0.5 rounded-full font-label-sm text-[10px] font-bold uppercase ${
                        isVault
                          ? 'bg-inverse-surface text-secondary-fixed tracking-wider'
                          : 'bg-primary text-on-primary'
                      }`}
                    >
                      {isVault ? item.brand : item.badgeText}
                    </span>
                    <SafeImage
                      src={item.image}
                      alt={item.imageAlt}
                      fallbackIcon={item.fallbackIcon}
                      fallbackLabel={item.title}
                      darkFallback={isVault}
                    />
                  </button>

                  <span
                    className={`inline-block px-2 py-0.5 rounded font-label-sm text-[10px] uppercase font-bold mb-1.5 ${
                      isVault
                        ? 'bg-tertiary-fixed text-on-tertiary-fixed'
                        : 'bg-surface-container-highest text-on-surface-variant'
                    }`}
                  >
                    {item.shippingTag}
                  </span>
                  <button
                    type="button"
                    onClick={() => onInspectProduct(item)}
                    className="block text-left font-label-lg text-label-lg text-on-surface font-semibold line-clamp-2 hover:text-primary transition-colors cursor-pointer"
                  >
                    {item.title}
                  </button>
                </div>

                <div className="mt-3 pt-2 flex items-center justify-between">
                  <div className="tabular-nums">
                    <span
                      className={`font-headline-md text-headline-md font-bold ${
                        isVault ? 'font-serif text-tertiary' : 'text-primary'
                      }`}
                    >
                      $
                      {isVault
                        ? item.price.toLocaleString('en-US')
                        : item.price.toFixed(2)}
                    </span>
                    <span
                      className={`block font-body-sm text-body-sm text-outline ${
                        item.originalPrice ? 'line-through' : ''
                      }`}
                    >
                      {item.originalPrice
                        ? `$${item.originalPrice.toFixed(2)}`
                        : 'Certificado Oficial'}
                    </span>
                  </div>

                  {isVault ? (
                    <button
                      type="button"
                      aria-label={`Inspeccionar ${item.title}`}
                      onClick={() => onInspectProduct(item)}
                      className="w-10 h-10 rounded-full bg-inverse-surface text-secondary-fixed flex items-center justify-center shadow active:scale-90 transition-transform cursor-pointer"
                    >
                      <MaterialIcon name="diamond" className="text-[18px]" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Añadir ${item.title} a la bolsa`}
                      onClick={() => onAddToCart(item, item.variants?.[0])}
                      className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shadow hover:bg-primary-container active:scale-90 transition-all cursor-pointer"
                    >
                      <MaterialIcon name="bolt" className="text-[18px]" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
