import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  NavTab,
  Product,
  StoreSettings,
  StorefrontStats,
  Universe,
} from '../types/duality';
import { formatMXN } from '../utils/commerce';
import { buildOwnerWhatsAppLink } from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface HomeDualHubProps {
  universe: Universe;
  hasVaultAccess: boolean;
  onSelectUniverse: (u: Universe) => void;
  onOpenVault: () => void;
  countdown: { hours: string; minutes: string; seconds: string };
  products: Product[];
  settings: StoreSettings;
  stats: StorefrontStats;
  onAddToCart: (product: Product, variant?: string) => void;
  onAddComboToCart: (comboProducts: Product[]) => void;
  onInspectProduct: (product: Product) => void;
  onNavigate: (
    tab: NavTab,
    presetUniverse?: Universe | 'all',
    presetCategory?: string
  ) => void;
  onOpenCertificateModal: () => void;
}

const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

export const HomeDualHub: React.FC<HomeDualHubProps> = ({
  universe,
  hasVaultAccess,
  onSelectUniverse,
  onOpenVault,
  countdown,
  products,
  settings,
  stats,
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
  const [showAllDiscovery, setShowAllDiscovery] = useState(false);
  const [comboIndex, setComboIndex] = useState(0);

  const floorProducts = useMemo(
    () => products.filter((p) => p.universe === 'floor'),
    [products]
  );
  const vaultProducts = useMemo(
    () => products.filter((p) => p.universe === 'vault'),
    [products]
  );

  const flashGridProducts = useMemo(() => {
    const tagged = floorProducts.filter((p) =>
      p.placement.includes('flash-grid')
    );
    return tagged.length > 0 ? tagged.slice(0, 3) : floorProducts.slice(0, 3);
  }, [floorProducts]);

  // Strictly exclude Vault items when visitor does NOT have Vault access.
  // Includes 100% of accessible products from D1 (newest / discovery-tagged first, zero hard cap).
  const allDiscoveryProducts = useMemo(() => {
    const accessible = hasVaultAccess
      ? [...floorProducts, ...vaultProducts]
      : floorProducts;
    const taggedDiscovery = accessible.filter((p) =>
      p.placement.includes('discovery')
    );
    const taggedIds = new Set(taggedDiscovery.map((p) => p.id));
    const remaining = accessible.filter((p) => !taggedIds.has(p.id));
    return [...taggedDiscovery, ...remaining];
  }, [floorProducts, vaultProducts, hasVaultAccess]);

  const effectiveDiscoveryFilter = hasVaultAccess ? discoveryFilter : 'all';
  const filteredDiscovery = useMemo(() => {
    if (effectiveDiscoveryFilter === 'all') return allDiscoveryProducts;
    return allDiscoveryProducts.filter(
      (p) => p.universe === effectiveDiscoveryFilter
    );
  }, [allDiscoveryProducts, effectiveDiscoveryFilter]);

  const visibleDiscoveryProducts = useMemo(
    () =>
      showAllDiscovery ? filteredDiscovery : filteredDiscovery.slice(0, 8),
    [filteredDiscovery, showAllDiscovery]
  );

  // Build combos dynamically from live D1 products (totals always sum live DB prices!)
  const dynamicCombos = useMemo(() => {
    const footwear = floorProducts.filter((p) =>
      p.category.toLowerCase().includes('calzado')
    );
    const apparel = floorProducts.filter(
      (p) => !p.category.toLowerCase().includes('calzado')
    );

    const list: {
      id: string;
      title: string;
      subtitle: string;
      tag: string;
      savingsLabel: string;
      primary: Product;
      secondary: Product;
      totalPrice: number;
    }[] = [];

    if (footwear.length >= 2) {
      const a = footwear[0];
      const b = footwear[1];
      list.push({
        id: `combo-${a.id}-${b.id}`,
        title: '"Dúo de Calzado"',
        subtitle: `${a.title} + ${b.title}`,
        tag: 'Catálogo en vivo',
        savingsLabel: `Desde ${formatMXN(Math.min(a.price, b.price))} c/u`,
        primary: a,
        secondary: b,
        totalPrice: a.price + b.price,
      });
    }

    if (footwear.length >= 1 && apparel.length >= 1) {
      const a = footwear[0];
      const b = apparel[0];
      list.push({
        id: `combo-${a.id}-${b.id}`,
        title: '"Conjunto Urbano Completo"',
        subtitle: `${a.title} + ${b.title}`,
        tag: 'Más Pedido',
        savingsLabel: 'Ropa + Calzado',
        primary: a,
        secondary: b,
        totalPrice: a.price + b.price,
      });
    }

    if (hasVaultAccess && vaultProducts.length >= 2) {
      const a = vaultProducts[0];
      const b =
        vaultProducts.find((v) => v.brand !== a.brand) ?? vaultProducts[1];
      list.push({
        id: `combo-${a.id}-${b.id}`,
        title: '"Dúo Sección de Lujo"',
        subtitle: `${a.title} + ${b.title}`,
        tag: 'Exclusivo Vault',
        savingsLabel: `Mín. ${settings.minLuxuryPieces} piezas de lujo`,
        primary: a,
        secondary: b,
        totalPrice: a.price + b.price,
      });
    }

    return list;
  }, [floorProducts, vaultProducts, hasVaultAccess, settings.minLuxuryPieces]);

  const activeCombo =
    dynamicCombos.length > 0
      ? dynamicCombos[comboIndex % dynamicCombos.length]
      : null;

  const vaultSpotlightItems = useMemo(() => {
    const uniqueBrands: Product[] = [];
    for (const vp of vaultProducts) {
      if (uniqueBrands.length >= 3) break;
      uniqueBrands.push(vp);
    }
    return uniqueBrands;
  }, [vaultProducts]);

  const featuredFootwear = useMemo(
    () =>
      floorProducts.find((p) => p.category.toLowerCase().includes('calzado')) ??
      floorProducts[0],
    [floorProducts]
  );

  const secondaryFootwear = useMemo(
    () =>
      floorProducts.find(
        (p) =>
          p.id !== featuredFootwear?.id &&
          p.category.toLowerCase().includes('calzado')
      ) ?? floorProducts[1],
    [floorProducts, featuredFootwear]
  );

  const vaultBrandsSummary = useMemo(() => {
    const counts = stats.vaultBrandCounts ?? [];
    if (counts.length === 0) return 'marcas exclusivas de lujo';
    return counts.map((b) => `${b.count} ${b.brand}`).join(' y ');
  }, [stats.vaultBrandCounts]);

  const ownerChatUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, quiero consultar tallas y disponibilidad del catálogo vigente.',
    settings.whatsappE164
  );

  const orderSteps = [
    {
      step: '01',
      title: 'Elige modelos y tallas',
      detail:
        stats.footwearMinPrice > 0
          ? `Calzado desde ${formatMXN(stats.footwearMinPrice)} y ropa urbana con inventario en vivo.`
          : 'Calzado y ropa urbana con inventario sincronizado en tiempo real.',
    },
    {
      step: '02',
      title: 'Genera tu nota PDF',
      detail: 'Descarga al instante tu cotización con fotos, SKUs y total MXN.',
    },
    {
      step: '03',
      title: 'Confirma por WhatsApp',
      detail: `Envía tu folio al ${settings.whatsappDisplay} para coordinar envío nacional.`,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 sm:pt-10 pb-8 flex flex-col gap-16 sm:gap-20">
      {/* HERO EDITORIAL + BARRA DE ESTADO */}
      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
          {hasVaultAccess ? (
            <div className="bg-surface-container-high/90 p-1 rounded-full inline-flex items-center ring-1 ring-on-surface/[0.08]">
              <button
                type="button"
                onClick={() => onSelectUniverse('floor')}
                className={`flex items-center justify-center gap-2 py-2 px-4 sm:px-5 rounded-full font-label-md uppercase transition-editorial active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                  universe === 'floor'
                    ? 'bg-primary text-on-primary shadow-[0_6px_16px_-4px_rgba(188,0,10,0.4)]'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon name="bolt" className="text-[16px]" />
                <span>
                  Ropa y Calzado
                  {stats.maxDiscountPercent > 0
                    ? ` (-${stats.maxDiscountPercent}%)`
                    : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenVault}
                className={`flex items-center justify-center gap-2 py-2 px-4 sm:px-5 rounded-full font-label-md uppercase transition-editorial active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                  universe === 'vault'
                    ? 'bg-obsidian text-secondary-fixed shadow-md'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <MaterialIcon
                  name="diamond"
                  className={`text-[16px] ${
                    universe === 'vault'
                      ? 'text-secondary-fixed'
                      : 'text-tertiary'
                  }`}
                />
                <span>El Vault (Lujo)</span>
              </button>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2.5 py-1.5 pl-2.5 pr-4 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.09] shadow-2xs">
              <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                <MaterialIcon name="verified" className="text-[14px]" />
              </span>
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-on-surface font-medium">
                Catálogo en Vivo · Importación Directa México
              </span>
            </div>
          )}

          {/* Temporizador Flash Dinámico desde D1 */}
          <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-surface-container-lowest ring-1 ring-primary/15 shadow-2xs">
            <span className="inline-flex items-center gap-2 text-primary">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="live-beacon absolute inline-flex h-full w-full rounded-full bg-primary opacity-70" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
              </span>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] font-semibold whitespace-nowrap">
                Lote Flash
              </span>
            </span>
            <div className="flex items-center gap-1 font-mono text-[12px] font-semibold text-on-surface tabular-nums">
              <span className="bg-obsidian text-inverse-on-surface px-2 py-0.5 rounded-md">
                {countdown.hours}
              </span>
              <span className="text-outline">:</span>
              <span className="bg-obsidian text-inverse-on-surface px-2 py-0.5 rounded-md">
                {countdown.minutes}
              </span>
              <span className="text-outline">:</span>
              <span className="bg-obsidian text-inverse-on-surface px-2 py-0.5 rounded-md">
                {countdown.seconds}
              </span>
            </div>
          </div>
        </div>

        {/* BANNER PRINCIPAL (DOUBLE-BEZEL EDITORIAL) */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EDITORIAL_EASE }}
          className="p-1.5 sm:p-2 rounded-[30px] bg-on-surface/[0.04] ring-1 ring-on-surface/[0.09] shadow-[0_24px_60px_-24px_rgba(26,24,24,0.22)]"
        >
          {hasVaultAccess ? (
            <div className="relative w-full rounded-[24px] overflow-hidden bg-obsidian text-inverse-on-surface">
              <div className="grid grid-cols-1 md:grid-cols-2 min-h-[390px]">
                {/* Izquierda: Ropa y Calzado */}
                <div className="relative p-7 sm:p-10 md:p-12 flex flex-col justify-between bg-gradient-to-br from-[#a30008] via-primary to-[#6a0206] text-on-primary overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-24 -top-24 w-72 h-72 rounded-full bg-secondary-fixed/15 blur-3xl"
                  />
                  <div className="relative z-10 flex flex-col items-start gap-3.5 max-w-md">
                    {stats.maxDiscountPercent > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-secondary-fixed font-mono text-[10.5px] uppercase tracking-[0.16em] font-semibold ring-1 ring-white/15">
                        <MaterialIcon name="bolt" className="text-[13px]" />
                        <span>Hasta {stats.maxDiscountPercent}% de descuento</span>
                      </span>
                    )}
                    <h1 className="font-serif text-[34px] sm:text-[42px] leading-[1.06] tracking-[-0.025em] font-bold">
                      Ropa Urbana y Calzado
                    </h1>
                    <p className="font-body-lg text-white/85 max-w-sm">
                      {stats.footwearCount > 0 && stats.footwearMinPrice > 0
                        ? `${stats.footwearCount} modelos de calzado desde ${formatMXN(stats.footwearMinPrice)} y prendas urbanas con envío a todo el país.`
                        : 'Calzado y prendas urbanas de importación directa en pesos mexicanos con envío a todo el país.'}
                    </p>
                  </div>

                  <div className="relative z-10 pt-8 flex flex-col sm:flex-row sm:items-end justify-between gap-5">
                    {stats.avgSoldPercent > 0 && (
                      <div className="flex-1 max-w-[220px]">
                        <div className="flex items-center justify-between text-[12px] mb-1.5 text-white/85">
                          <span>Lote de temporada</span>
                          <span className="font-mono font-semibold text-secondary-fixed tabular-nums">
                            {stats.avgSoldPercent}%
                          </span>
                        </div>
                        <div className="w-full bg-black/25 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-secondary-fixed h-full rounded-full"
                            style={{ width: `${stats.avgSoldPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectUniverse('floor');
                        onNavigate('explorar', 'floor', 'Todas');
                      }}
                      className="group py-2.5 pl-5 pr-2 bg-on-primary text-primary font-label-md uppercase font-bold rounded-full shadow-lg hover:bg-surface active:scale-[0.98] transition-editorial inline-flex items-center gap-3 shrink-0 cursor-pointer whitespace-nowrap w-fit"
                    >
                      <span>Ver catálogo</span>
                      <span className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                        <MaterialIcon
                          name="arrow_forward"
                          className="text-[15px]"
                        />
                      </span>
                    </button>
                  </div>
                </div>

                {/* Derecha: El Vault */}
                <div className="relative p-7 sm:p-10 md:p-12 flex flex-col justify-between bg-obsidian text-inverse-on-surface overflow-hidden border-t md:border-t-0 md:border-l border-white/[0.08]">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-20 -bottom-24 w-72 h-72 rounded-full bg-secondary-fixed/10 blur-3xl"
                  />
                  <div className="relative z-10 flex flex-col items-start gap-3.5 max-w-md">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-fixed/12 text-secondary-fixed font-mono text-[10.5px] uppercase tracking-[0.16em] font-semibold ring-1 ring-secondary-fixed/25">
                      <MaterialIcon name="verified" className="text-[13px]" />
                      <span>Invitación WhatsApp Activa</span>
                    </span>
                    <h2 className="font-serif italic text-[34px] sm:text-[42px] leading-[1.06] tracking-[-0.02em] text-secondary-fixed font-semibold">
                      El Vault · Lujo
                    </h2>
                    <p className="font-body-lg text-surface-variant/80">
                      Salón privado a precio de fábrica: {vaultBrandsSummary}
                      {stats.vaultMaxPrice && stats.vaultMaxPrice > 0
                        ? ` hasta ${formatMXN(stats.vaultMaxPrice)}.`
                        : '.'}
                    </p>
                  </div>

                  <div className="relative z-10 pt-8 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-secondary-fixed/90 font-mono text-[11px] uppercase tracking-wider">
                      <MaterialIcon name="verified_user" className="text-[17px]" />
                      <span>
                        {stats.vaultCount ?? vaultProducts.length} piezas
                        autenticadas
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenVault}
                      className="group py-2.5 pl-5 pr-2 bg-secondary-fixed text-on-secondary-fixed font-label-md uppercase font-bold rounded-full shadow-lg hover:bg-secondary-fixed-dim active:scale-[0.98] transition-editorial inline-flex items-center gap-3 shrink-0 cursor-pointer whitespace-nowrap"
                    >
                      <span>Entrar al Vault</span>
                      <span className="w-7 h-7 rounded-full bg-obsidian/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                        <MaterialIcon name="lock_open" className="text-[15px]" />
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Banner Público Editorial */
            <div className="relative w-full rounded-[24px] overflow-hidden bg-obsidian text-on-primary">
              <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[430px]">
                <div className="lg:col-span-7 relative p-7 sm:p-10 md:p-12 flex flex-col justify-between bg-gradient-to-br from-[#9e0008] via-primary to-[#5a0105] overflow-hidden">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-28 -right-24 w-80 h-80 rounded-full bg-secondary-fixed/15 blur-[90px]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
                  />

                  <div className="relative z-10 flex flex-col items-start gap-4 max-w-xl">
                    {stats.maxDiscountPercent > 0 && (
                      <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/25 backdrop-blur-md text-secondary-fixed font-mono text-[10.5px] uppercase tracking-[0.16em] font-semibold ring-1 ring-white/15">
                        <MaterialIcon name="bolt" className="text-[14px]" />
                        <span>
                          Liquidación directa · Hasta {stats.maxDiscountPercent}%
                          desc.
                        </span>
                      </span>
                    )}

                    <h1 className="font-serif text-[34px] sm:text-[46px] lg:text-[50px] leading-[1.04] tracking-[-0.025em] font-bold text-white">
                      Calzado y Ropa de Importación Directa
                    </h1>

                    <p className="font-body-lg text-white/85 max-w-lg leading-relaxed">
                      {stats.footwearCount > 0 && stats.footwearMinPrice > 0
                        ? `Descubre ${stats.footwearCount} modelos de calzado desde ${formatMXN(stats.footwearMinPrice)} y prendas urbanas en pesos mexicanos. Genera tu nota en PDF y pídelo por WhatsApp.`
                        : 'Descubre nuestro catálogo de calzado y ropa urbana en pesos mexicanos. Genera tu nota en PDF y pídelo por WhatsApp.'}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => onNavigate('explorar', 'floor', 'Todas')}
                        className="group py-2.5 pl-6 pr-2 bg-white text-obsidian hover:bg-secondary-fixed font-label-md uppercase font-bold rounded-full shadow-[0_12px_30px_-8px_rgba(0,0,0,0.45)] active:scale-[0.98] transition-editorial inline-flex items-center gap-3 cursor-pointer whitespace-nowrap"
                      >
                        <span>Explorar Catálogo</span>
                        <span className="w-8 h-8 rounded-full bg-obsidian/10 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                          <MaterialIcon
                            name="arrow_forward"
                            className="text-[16px]"
                          />
                        </span>
                      </button>

                      <a
                        href={ownerChatUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="py-3 px-5 rounded-full bg-white/12 hover:bg-white/20 ring-1 ring-white/20 text-white font-label-md uppercase tracking-wide inline-flex items-center gap-2 transition-editorial whitespace-nowrap"
                      >
                        <MaterialIcon
                          name="chat"
                          className="text-[17px] text-secondary-fixed"
                        />
                        <span>WhatsApp Directo</span>
                      </a>
                    </div>
                  </div>

                  {/* Métricas Dinámicas desde D1 */}
                  <div className="relative z-10 pt-8 mt-8 border-t border-white/15 grid grid-cols-3 gap-4 max-w-lg">
                    <div>
                      <span className="font-mono text-[20px] sm:text-[24px] font-semibold text-secondary-fixed block leading-none tabular-nums">
                        {stats.footwearMinPrice > 0
                          ? `$${stats.footwearMinPrice}`
                          : 'MXN'}
                      </span>
                      <span className="text-[11.5px] text-white/75 mt-1 block">
                        Desde ({stats.footwearCount} modelos)
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-[20px] sm:text-[24px] font-semibold text-white block leading-none tabular-nums">
                        {settings.minWholesalePairs} pares
                      </span>
                      <span className="text-[11.5px] text-white/75 mt-1 block">
                        Mínimo mayoreo surtido
                      </span>
                    </div>
                    <div>
                      <span className="font-mono text-[20px] sm:text-[24px] font-semibold text-white block leading-none tabular-nums">
                        {stats.totalFloorCount}
                      </span>
                      <span className="text-[11.5px] text-white/75 mt-1 block">
                        Artículos disponibles
                      </span>
                    </div>
                  </div>
                </div>

                {/* Vitrina Fotográfica Destacada (100% desde D1) */}
                <div className="lg:col-span-5 bg-obsidian text-inverse-on-surface p-6 sm:p-8 flex flex-col justify-between gap-5 border-t lg:border-t-0 lg:border-l border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-secondary-fixed block">
                        Destacado de Temporada
                      </span>
                      <h2 className="font-serif italic text-[22px] text-inverse-on-surface mt-0.5">
                        {featuredFootwear
                          ? `Calzado desde ${formatMXN(featuredFootwear.price)}`
                          : 'Selección Ontario'}
                      </h2>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.07] ring-1 ring-white/[0.1] font-mono text-[10.5px] text-surface-variant">
                      Mín. {settings.minWholesalePairs} pares
                    </span>
                  </div>

                  {featuredFootwear && (
                    <button
                      type="button"
                      onClick={() => onInspectProduct(featuredFootwear)}
                      className="group relative w-full aspect-[16/10] lg:aspect-[4/3] rounded-[18px] overflow-hidden bg-obsidian-elevated ring-1 ring-white/[0.1] text-left cursor-pointer"
                    >
                      <SafeImage
                        src={featuredFootwear.image}
                        alt={featuredFootwear.imageAlt}
                        fallbackIcon={featuredFootwear.fallbackIcon}
                        fallbackLabel={featuredFootwear.title}
                        darkFallback
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/20 to-transparent" />
                      {featuredFootwear.badgeText && (
                        <div className="absolute top-3 left-3 flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-full bg-obsidian/85 text-secondary-fixed font-mono text-[10px] font-semibold tracking-wider ring-1 ring-white/15">
                            {featuredFootwear.badgeText}
                          </span>
                        </div>
                      )}
                      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-3">
                        <div>
                          <p className="font-label-lg text-white font-bold leading-snug">
                            {featuredFootwear.title}
                          </p>
                          <p className="font-mono text-[11px] text-surface-variant/80">
                            {featuredFootwear.shippingTag ??
                              `Mínimo ${settings.minWholesalePairs} pares surtidos`}
                          </p>
                        </div>
                        <span className="px-3 py-1.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-mono text-[12px] font-bold shrink-0 tabular-nums">
                          {formatMXN(featuredFootwear.price)}
                        </span>
                      </div>
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2.5">
                    {secondaryFootwear && (
                      <button
                        type="button"
                        onClick={() => onInspectProduct(secondaryFootwear)}
                        className="py-2.5 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-white/[0.09] text-inverse-on-surface font-label-sm uppercase tracking-wider flex items-center justify-center gap-1.5 transition-editorial cursor-pointer truncate"
                      >
                        <MaterialIcon
                          name="visibility"
                          className="text-[16px] text-secondary-fixed shrink-0"
                        />
                        <span className="truncate">
                          Ver {secondaryFootwear.badgeText || 'modelo'}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate('explorar', 'floor', stats.footwearCategory)
                      }
                      className="py-2.5 px-3.5 rounded-xl bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-sm uppercase tracking-wider font-bold flex items-center justify-center gap-1.5 transition-editorial cursor-pointer"
                    >
                      <span>Ver los {stats.footwearCount}</span>
                      <MaterialIcon name="arrow_forward" className="text-[15px]" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </motion.div>

        {/* Proceso de Compra */}
        <div className="rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.07] px-5 py-5 sm:px-7 sm:py-6 shadow-[0_8px_30px_-18px_rgba(26,24,24,0.12)]">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-0 md:divide-x md:divide-on-surface/[0.08]">
            {orderSteps.map((item) => (
              <div
                key={item.step}
                className="flex items-start gap-3.5 md:px-6 first:md:pl-0 last:md:pr-0"
              >
                <span className="font-mono text-[12px] font-semibold text-primary bg-primary/[0.08] px-2.5 py-1 rounded-lg shrink-0">
                  {item.step}
                </span>
                <div>
                  <h2 className="font-label-lg text-[14px] text-on-surface font-bold">
                    {item.title}
                  </h2>
                  <p className="font-body-sm text-on-surface-variant mt-0.5">
                    {item.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SECCIÓN 1: OFERTAS EN ROPA Y CALZADO */}
      {flashGridProducts.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-primary font-semibold block mb-1.5">
                Selección Destacada · Precio Directo
              </span>
              <h2 className="font-serif text-headline-lg text-on-surface tracking-tight">
                Ofertas en Ropa y Calzado
              </h2>
              <p className="font-body-md text-on-surface-variant mt-1">
                Últimas tallas y pares de mayor demanda con envío a todo México.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('explorar', 'floor', 'Todas')}
              className="group inline-flex items-center gap-2 pl-4 pr-1.5 py-1.5 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] hover:ring-primary/40 text-on-surface font-label-md transition-editorial cursor-pointer whitespace-nowrap"
            >
              <span>Ver todo el catálogo</span>
              <span className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                <MaterialIcon name="arrow_forward" className="text-[15px]" />
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {flashGridProducts.map((item, idx) => (
              <motion.article
                key={item.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{
                  duration: 0.45,
                  delay: idx * 0.06,
                  ease: EDITORIAL_EASE,
                }}
                className="group p-1.5 rounded-[26px] bg-on-surface/[0.03] ring-1 ring-on-surface/[0.07] hover:ring-on-surface/[0.14] hover:shadow-[0_20px_48px_-24px_rgba(26,24,24,0.2)] transition-editorial"
              >
                <div className="h-full rounded-[20px] bg-surface-container-lowest p-4 flex flex-col justify-between">
                  <div>
                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="relative w-full aspect-[4/3] rounded-[14px] overflow-hidden bg-surface-container mb-4 cursor-pointer text-left block"
                    >
                      {item.badgeText && (
                        <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-obsidian/92 text-inverse-on-surface font-mono text-[10px] font-semibold tracking-wider shadow-xs">
                          {item.badgeText}
                        </span>
                      )}
                      {item.stockTag && (
                        <span
                          className={`absolute top-3 right-3 z-10 px-2.5 py-1 rounded-full font-label-sm font-bold ${
                            item.stockTag === 'Más Vendida'
                              ? 'bg-primary text-on-primary'
                              : 'bg-secondary-fixed text-on-secondary-fixed'
                          }`}
                        >
                          {item.stockTag}
                        </span>
                      )}
                      <SafeImage
                        src={item.image}
                        alt={item.imageAlt}
                        fallbackIcon={item.fallbackIcon}
                        fallbackLabel={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                      <span className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-surface-container-lowest/95 text-on-surface font-label-sm uppercase opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-editorial shadow-sm">
                        Vista rápida
                      </span>
                    </button>

                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[10.5px] text-outline uppercase tracking-wider">
                        {item.category}
                      </span>
                      <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        ★ {item.rating.toFixed(1)} ({item.reviewCount})
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="block text-left font-label-lg text-[16px] text-on-surface font-bold hover:text-primary transition-colors cursor-pointer"
                    >
                      {item.title}
                    </button>

                    <div className="flex items-baseline gap-2.5 my-3 tabular-nums">
                      <span className="font-mono text-[22px] leading-none font-bold text-primary">
                        {formatMXN(item.price)}
                      </span>
                      {item.originalPrice && (
                        <span className="font-mono text-[12px] text-outline line-through">
                          {formatMXN(item.originalPrice)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2">
                    {typeof item.soldPercent === 'number' &&
                      item.soldPercent > 0 && (
                        <>
                          <div className="flex items-center justify-between text-[11px] text-on-surface-variant mb-1.5">
                            <span>Disponibilidad de lote</span>
                            <span className="font-mono font-semibold text-on-surface tabular-nums">
                              {item.soldPercent}% reservado
                            </span>
                          </div>
                          <div className="w-full bg-surface-container-high h-1.5 rounded-full overflow-hidden mb-4">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${item.soldPercent}%` }}
                            />
                          </div>
                        </>
                      )}
                    <button
                      type="button"
                      onClick={() => onAddToCart(item, item.variants?.[0])}
                      className="w-full py-2.5 px-4 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-md uppercase tracking-wider flex items-center justify-center gap-2 active:scale-[0.98] transition-editorial cursor-pointer"
                    >
                      <MaterialIcon
                        name="add_shopping_cart"
                        className="text-[17px]"
                      />
                      <span>Añadir a la bolsa</span>
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </div>
        </section>
      )}

      {/* SECCIÓN 2: EL VAULT PRIVADO */}
      {hasVaultAccess && vaultProducts.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.15 }}
          transition={{ duration: 0.5, ease: EDITORIAL_EASE }}
        >
          <div className="p-1.5 sm:p-2 rounded-[30px] bg-obsidian/10 ring-1 ring-on-surface/[0.1]">
            <div className="relative w-full rounded-[24px] bg-obsidian text-inverse-on-surface p-7 sm:p-10 overflow-hidden">
              <div
                aria-hidden="true"
                className="absolute -right-16 -top-16 w-72 h-72 rounded-full bg-secondary-fixed/10 blur-[90px] pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute left-1/3 -bottom-20 w-64 h-64 rounded-full bg-tertiary/20 blur-[80px] pointer-events-none"
              />

              <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-6 flex flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-fixed/15 text-secondary-fixed font-mono text-[10px] uppercase tracking-[0.16em] ring-1 ring-secondary-fixed/25">
                      <MaterialIcon
                        name="workspace_premium"
                        className="text-[14px]"
                      />
                      <span>
                        Salón Privado · WhatsApp {settings.whatsappDisplay}
                      </span>
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-mono text-[10px] font-bold uppercase tracking-wider">
                      VIP
                    </span>
                  </div>

                  <h3 className="font-serif italic text-[30px] sm:text-[36px] leading-tight text-inverse-on-surface">
                    El Vault de Marcas de Lujo
                  </h3>

                  <p className="font-body-lg text-surface-variant/85 leading-relaxed max-w-xl">
                    Catálogo reservado con {stats.vaultCount ?? vaultProducts.length}{' '}
                    piezas reales ({vaultBrandsSummary}) con empaque y etiquetas
                    originales a precio de fábrica.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onOpenVault}
                      className="group py-2.5 pl-6 pr-2 bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md uppercase tracking-wider font-bold rounded-full shadow-lg active:scale-[0.98] transition-editorial inline-flex items-center gap-3 cursor-pointer whitespace-nowrap"
                    >
                      <span>Abrir El Vault</span>
                      <span className="w-8 h-8 rounded-full bg-obsidian/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                        <MaterialIcon name="key" className="text-[16px]" />
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label="Ver garantía de autenticidad"
                      onClick={onOpenCertificateModal}
                      className="py-3 px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.14] ring-1 ring-white/[0.12] text-secondary-fixed font-label-sm uppercase tracking-wider inline-flex items-center gap-2 transition-editorial cursor-pointer"
                    >
                      <MaterialIcon
                        name="verified_user"
                        className="text-[17px]"
                      />
                      <span>Garantía</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-6 grid grid-cols-3 gap-3 sm:gap-4">
                  {vaultSpotlightItems.map((vaultItem) => (
                    <button
                      key={vaultItem.id}
                      type="button"
                      onClick={() => onInspectProduct(vaultItem)}
                      className="group rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] ring-1 ring-white/[0.1] p-2.5 sm:p-3 text-left flex flex-col gap-2.5 transition-editorial cursor-pointer"
                    >
                      <div className="w-full aspect-square rounded-xl overflow-hidden bg-obsidian-elevated">
                        <SafeImage
                          src={vaultItem.image}
                          alt={vaultItem.imageAlt}
                          fallbackIcon={vaultItem.fallbackIcon}
                          darkFallback
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div>
                        <span className="font-mono text-[9.5px] text-secondary-fixed uppercase tracking-wider block truncate">
                          {vaultItem.brand}
                        </span>
                        <span className="font-mono text-[12px] text-inverse-on-surface font-semibold block mt-0.5 truncate">
                          {vaultItem.badgeText || vaultItem.passport?.serial || 'VIP'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      )}

      {/* SECCIÓN 3: CONJUNTOS ONTARIO (PRECIO CALCULADO EN VIVO DESDE D1) */}
      {activeCombo && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-tertiary font-semibold block mb-1.5">
                Curaduría de Combinación
              </span>
              <h2 className="font-serif text-headline-lg text-on-surface tracking-tight">
                Conjuntos Ontario
              </h2>
              <p className="font-body-md text-on-surface-variant mt-1">
                {activeCombo.subtitle}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              {dynamicCombos.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    setComboIndex((prev) => (prev + 1) % dynamicCombos.length)
                  }
                  className="px-4 py-2 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] hover:ring-on-surface/25 text-on-surface font-label-sm uppercase tracking-wider cursor-pointer transition-editorial inline-flex items-center gap-1.5"
                >
                  <MaterialIcon name="autorenew" className="text-[15px]" />
                  <span>Siguiente conjunto</span>
                </button>
              )}
              <span className="px-3.5 py-2 rounded-full bg-tertiary-fixed/80 text-on-tertiary-fixed font-mono text-[11px] font-semibold uppercase tracking-wider">
                {activeCombo.tag}
              </span>
            </div>
          </div>

          <div className="p-1.5 sm:p-2 rounded-[28px] bg-on-surface/[0.035] ring-1 ring-on-surface/[0.08]">
            <div className="bg-surface-container-lowest rounded-[22px] p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-on-surface/[0.07]">
                <span className="font-serif italic text-[22px] sm:text-[26px] text-on-surface">
                  {activeCombo.title}
                </span>
                <span className="px-3 py-1 rounded-full bg-tertiary/[0.08] font-mono text-[11px] text-tertiary font-semibold uppercase tracking-wider">
                  {activeCombo.savingsLabel}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4 relative">
                  {[activeCombo.primary, activeCombo.secondary].map(
                    (comboProduct, idx) => (
                      <button
                        key={comboProduct.id}
                        type="button"
                        onClick={() => onInspectProduct(comboProduct)}
                        className="group bg-surface-container-low/80 hover:bg-surface-container rounded-[18px] p-4 flex gap-4 items-center ring-1 ring-on-surface/[0.06] text-left transition-editorial cursor-pointer"
                      >
                        <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-surface-container shrink-0">
                          <span
                            className={`absolute top-1.5 ${
                              idx === 0 ? 'left-1.5' : 'right-1.5'
                            } px-2 py-0.5 rounded-md font-mono text-[9px] uppercase font-semibold z-10 ${
                              comboProduct.universe === 'vault'
                                ? 'bg-obsidian text-secondary-fixed'
                                : 'bg-obsidian/85 text-inverse-on-surface'
                            }`}
                          >
                            {comboProduct.universe === 'vault'
                              ? comboProduct.brand
                              : comboProduct.category}
                          </span>
                          <SafeImage
                            src={comboProduct.image}
                            alt={comboProduct.imageAlt}
                            fallbackIcon={comboProduct.fallbackIcon}
                            darkFallback={comboProduct.universe === 'vault'}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                        <div className="flex flex-col gap-1 min-w-0">
                          <span className="font-mono text-[10px] text-outline uppercase tracking-wider truncate">
                            {comboProduct.subtitle ?? comboProduct.category}
                          </span>
                          <p className="font-label-lg text-[15px] font-bold text-on-surface group-hover:text-primary transition-colors">
                            {comboProduct.title}
                          </p>
                          <span
                            className={`font-mono text-[16px] font-bold mt-1 tabular-nums ${
                              comboProduct.universe === 'vault'
                                ? 'text-tertiary'
                                : 'text-primary'
                            }`}
                          >
                            {formatMXN(comboProduct.price)}
                          </span>
                        </div>
                      </button>
                    )
                  )}

                  <div className="hidden sm:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-obsidian text-secondary-fixed items-center justify-center shadow-lg ring-4 ring-surface-container-lowest z-10 pointer-events-none">
                    <MaterialIcon name="add" className="text-[19px]" />
                  </div>
                </div>

                <div className="lg:col-span-4 bg-obsidian text-inverse-on-surface rounded-[18px] p-6 flex flex-col justify-between gap-5">
                  <div>
                    <span className="font-mono text-[10px] text-secondary-fixed uppercase tracking-[0.16em] block">
                      Total del Conjunto
                    </span>
                    <span className="font-mono text-[28px] font-bold text-inverse-on-surface mt-1.5 block tabular-nums">
                      {formatMXN(activeCombo.totalPrice)}
                    </span>
                    <p className="text-[12px] text-surface-variant/70 mt-1">
                      Listo para incluir en tu nota PDF de pedido.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onAddComboToCart([
                        activeCombo.primary,
                        activeCombo.secondary,
                      ])
                    }
                    className="group w-full py-2.5 pl-5 pr-2 rounded-full bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md uppercase font-bold tracking-wider active:scale-[0.98] transition-editorial flex items-center justify-between shadow-md cursor-pointer whitespace-nowrap"
                  >
                    <span>Agregar Conjunto</span>
                    <span className="w-8 h-8 rounded-full bg-obsidian/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                      <MaterialIcon name="auto_awesome" className="text-[16px]" />
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECCIÓN 4: RECIÉN LLEGADOS */}
      {filteredDiscovery.length > 0 && (
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-secondary font-semibold block mb-1.5">
                Catálogo en Vivo · {filteredDiscovery.length} artículos
              </span>
              <h2 className="font-serif text-headline-lg text-on-surface tracking-tight">
                Recién Llegados y Catálogo Completo
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDiscoveryFilter('all')}
                className={`px-4 py-2 rounded-full font-label-md transition-editorial cursor-pointer whitespace-nowrap ${
                  effectiveDiscoveryFilter === 'all'
                    ? 'bg-obsidian text-inverse-on-surface'
                    : 'bg-surface-container-lowest ring-1 ring-on-surface/[0.08] text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Todos
              </button>
              {hasVaultAccess ? (
                <button
                  type="button"
                  onClick={() => setShowFiltersPanel((prev) => !prev)}
                  className={`px-4 py-2 rounded-full font-label-md transition-editorial cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                    showFiltersPanel || discoveryFilter !== 'all'
                      ? 'bg-primary/10 text-primary ring-1 ring-primary/20'
                      : 'bg-surface-container-lowest ring-1 ring-on-surface/[0.08] text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span>Filtros</span>
                  <MaterialIcon name="tune" className="text-[16px]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigate('explorar', 'floor', 'Todas')}
                  className="px-4 py-2 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.08] hover:ring-primary/35 text-on-surface-variant hover:text-primary font-label-md transition-editorial cursor-pointer whitespace-nowrap flex items-center gap-1"
                >
                  <span>Ver catálogo</span>
                  <MaterialIcon name="chevron_right" className="text-[18px]" />
                </button>
              )}
            </div>
          </div>

          {hasVaultAccess && showFiltersPanel && (
            <div className="mb-6 p-4 rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10.5px] uppercase text-outline mr-1">
                  Sección:
                </span>
                <button
                  type="button"
                  onClick={() => setDiscoveryFilter('all')}
                  className={`px-3.5 py-1.5 rounded-full font-label-sm cursor-pointer transition-colors ${
                    discoveryFilter === 'all'
                      ? 'bg-obsidian text-inverse-on-surface'
                      : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  Todos ({allDiscoveryProducts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDiscoveryFilter('floor')}
                  className={`px-3.5 py-1.5 rounded-full font-label-sm cursor-pointer transition-colors ${
                    discoveryFilter === 'floor'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  Solo Ropa y Calzado
                </button>
                <button
                  type="button"
                  onClick={() => setDiscoveryFilter('vault')}
                  className={`px-3.5 py-1.5 rounded-full font-label-sm cursor-pointer transition-colors ${
                    discoveryFilter === 'vault'
                      ? 'bg-obsidian text-secondary-fixed'
                      : 'bg-surface-container-low text-on-surface-variant'
                  }`}
                >
                  Solo El Vault (Lujo)
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('explorar', 'all', 'Todas')}
                className="font-label-md text-primary hover:underline cursor-pointer flex items-center gap-1"
              >
                <span>Abrir catálogo completo</span>
                <MaterialIcon name="arrow_forward" className="text-[16px]" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {visibleDiscoveryProducts.map((item, idx) => {
              const isVault = item.universe === 'vault';
              const pillLabel = isVault ? item.brand : item.badgeText;
              return (
                <motion.article
                  key={item.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{
                    duration: 0.36,
                    delay: Math.min(idx, 7) * 0.04,
                    ease: EDITORIAL_EASE,
                  }}
                  className="group p-1.5 rounded-[24px] bg-on-surface/[0.03] ring-1 ring-on-surface/[0.07] hover:ring-on-surface/[0.15] hover:shadow-[0_18px_40px_-22px_rgba(26,24,24,0.2)] transition-editorial"
                >
                  <div className="h-full rounded-[18px] bg-surface-container-lowest p-3.5 flex flex-col justify-between">
                    <div>
                      <button
                        type="button"
                        onClick={() => onInspectProduct(item)}
                        className="relative w-full aspect-[4/3] rounded-[13px] overflow-hidden bg-surface-container mb-3.5 block cursor-pointer text-left"
                      >
                        {pillLabel && (
                          <span
                            className={`absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full font-mono text-[9.5px] font-semibold uppercase ${
                              isVault
                                ? 'bg-obsidian/90 text-secondary-fixed tracking-wider'
                                : 'bg-obsidian/85 text-inverse-on-surface'
                            }`}
                          >
                            {pillLabel}
                          </span>
                        )}
                        <SafeImage
                          src={item.image}
                          alt={item.imageAlt}
                          fallbackIcon={item.fallbackIcon}
                          fallbackLabel={item.title}
                          darkFallback={isVault}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                      </button>

                      <span
                        className={`inline-block px-2 py-0.5 rounded-md font-mono text-[10px] uppercase font-medium mb-1.5 ${
                          isVault
                            ? 'bg-tertiary-fixed/70 text-on-tertiary-fixed'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {item.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => onInspectProduct(item)}
                        className="block text-left font-label-lg text-[15px] text-on-surface font-bold line-clamp-2 hover:text-primary transition-colors cursor-pointer"
                      >
                        {item.title}
                      </button>
                    </div>

                    <div className="mt-4 pt-3 border-t border-on-surface/[0.06] flex items-center justify-between gap-2">
                      <div className="tabular-nums min-w-0">
                        <span
                          className={`font-mono text-[17px] font-bold block ${
                            isVault ? 'text-tertiary' : 'text-primary'
                          }`}
                        >
                          {formatMXN(item.price)}
                        </span>
                        <span
                          className={`block font-mono text-[11px] text-outline ${
                            item.originalPrice ? 'line-through' : ''
                          }`}
                        >
                          {item.originalPrice
                            ? formatMXN(item.originalPrice)
                            : 'Certificado Oficial'}
                        </span>
                      </div>

                      {isVault ? (
                        <button
                          type="button"
                          aria-label={`Inspeccionar ${item.title}`}
                          onClick={() => onInspectProduct(item)}
                          className="w-10 h-10 rounded-full bg-obsidian text-secondary-fixed hover:bg-tertiary hover:text-white flex items-center justify-center shadow-sm active:scale-95 transition-editorial cursor-pointer shrink-0"
                        >
                          <MaterialIcon name="diamond" className="text-[18px]" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Añadir ${item.title} a la bolsa`}
                          onClick={() => onAddToCart(item, item.variants?.[0])}
                          className="w-10 h-10 rounded-full bg-obsidian text-inverse-on-surface hover:bg-primary flex items-center justify-center shadow-sm active:scale-95 transition-editorial cursor-pointer shrink-0"
                        >
                          <MaterialIcon
                            name="add_shopping_cart"
                            className="text-[18px]"
                          />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {filteredDiscovery.length > 8 && (
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowAllDiscovery((prev) => !prev)}
                className="px-6 py-3 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-md uppercase font-bold tracking-wider transition-editorial cursor-pointer inline-flex items-center gap-2 shadow-sm"
              >
                <MaterialIcon
                  name={showAllDiscovery ? 'expand_less' : 'grid_view'}
                  className="text-[18px]"
                />
                <span>
                  {showAllDiscovery
                    ? 'Mostrar vista resumida'
                    : `Mostrar todos los ${filteredDiscovery.length} artículos`}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    'explorar',
                    hasVaultAccess ? effectiveDiscoveryFilter : 'floor',
                    'Todas'
                  )
                }
                className="px-5 py-3 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.1] hover:ring-primary/40 text-on-surface hover:text-primary font-label-md transition-editorial cursor-pointer inline-flex items-center gap-1.5"
              >
                <span>Abrir catálogo con filtros</span>
                <MaterialIcon name="arrow_forward" className="text-[17px]" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
