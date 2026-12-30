import React, { useEffect, useMemo, useState } from 'react';
import { Product, StoreSettings, StorefrontStats } from '../types/duality';
import { formatMXN, getProductPromoChipLabel } from '../utils/commerce';
import {
  buildOwnerInviteStoreUrl,
  buildOwnerWhatsAppLink,
} from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { PopularBadge } from './PopularBadge';
import { SafeImage } from './SafeImage';

interface BoutiqueViewProps {
  vaultProducts: Product[];
  settings: StoreSettings;
  stats: StorefrontStats;
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product, variant?: string) => void;
  onOpenCertificateModal: () => void;
  onRevokeVaultAccess: () => void;
}

export const BoutiqueView: React.FC<BoutiqueViewProps> = ({
  vaultProducts,
  settings,
  stats,
  onInspectProduct,
  onAddToCart,
  onOpenCertificateModal,
  onRevokeVaultAccess,
}) => {
  const [selectedBrand, setSelectedBrand] = useState<string>('Todas');
  const [skuSearch, setSkuSearch] = useState<string>('');
  const [selectedPassportProduct, setSelectedPassportProduct] =
    useState<Product | null>(vaultProducts[0] ?? null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const handleCopyInviteLink = () => {
    const inviteUrl = buildOwnerInviteStoreUrl(window.location.origin);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(inviteUrl).catch(() => {});
    }
    setCopiedInvite(true);
    window.setTimeout(() => setCopiedInvite(false), 2400);
  };

  const luxuryBrands = useMemo(() => {
    const names = Array.from(new Set(vaultProducts.map((p) => p.brand)));
    return ['Todas', ...names];
  }, [vaultProducts]);

  useEffect(() => {
    if (
      !selectedPassportProduct ||
      !vaultProducts.some((p) => p.id === selectedPassportProduct.id)
    ) {
      setSelectedPassportProduct(vaultProducts[0] ?? null);
    }
  }, [vaultProducts, selectedPassportProduct]);

  const filteredLuxury = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return vaultProducts.filter((p) => {
      if (selectedBrand !== 'Todas' && p.brand !== selectedBrand) return false;
      if (q) {
        const hay =
          `${p.id} ${p.title} ${p.brand} ${p.category} ${p.description} ${p.passport?.serial ?? ''} ${p.passport?.tokenId ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vaultProducts, selectedBrand, skuSearch]);

  const vipConciergeUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, estoy dentro de El Vault y quiero asesoría personalizada sobre una marca de lujo.',
    settings.whatsappE164
  );

  const brandSummary = useMemo(() => {
    const counts = stats.vaultBrandCounts ?? [];
    if (counts.length === 0) return 'casas de lujo autenticadas';
    return counts.map((b) => `${b.brand} (${b.count})`).join(' y ');
  }, [stats.vaultBrandCounts]);

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 pt-6 sm:pt-10 pb-8 flex flex-col gap-12">
      {/* Encabezado El Vault — Puras Marcas de Lujo (Double-Bezel Obsidian) */}
      <section className="p-1.5 sm:p-2 rounded-[30px] bg-obsidian/10 ring-1 ring-on-surface/[0.1]">
        <div className="relative rounded-[24px] bg-obsidian text-inverse-on-surface p-7 sm:p-10 md:p-12 overflow-hidden">
          <div
            aria-hidden="true"
            className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-secondary-fixed/12 blur-[100px] pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="absolute left-1/3 -bottom-24 w-72 h-72 rounded-full bg-tertiary/20 blur-[90px] pointer-events-none"
          />

          <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl flex flex-col gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-fixed/12 ring-1 ring-secondary-fixed/25 text-secondary-fixed font-mono text-[10.5px] uppercase tracking-[0.16em]">
                  <MaterialIcon name="diamond" className="text-[14px]" />
                  <span>
                    El Vault · Invitado WhatsApp {settings.whatsappDisplay}
                  </span>
                </span>
                <span className="font-mono text-[11px] text-surface-variant/70">
                  Importaciones Ontario · Salón Privado
                </span>
              </div>

              <h1 className="font-serif italic text-headline-xl text-secondary-fixed">
                El Vault — Marcas de Lujo
              </h1>

              <p className="font-body-lg text-surface-variant/85 leading-relaxed">
                Acceso privado habilitado exclusivamente desde el WhatsApp del
                dueño. Catálogo completo de{' '}
                <strong className="text-inverse-on-surface">
                  {brandSummary}
                </strong>{' '}
                a precio de fábrica
                {stats.vaultMaxPrice && stats.vaultMaxPrice > 0
                  ? ` (hasta ${formatMXN(stats.vaultMaxPrice)})`
                  : ''}{' '}
                con empaque y etiquetas originales. Orden mínima de{' '}
                {settings.minLuxuryPieces} piezas de lujo, o sin mínimo al
                ordenar {settings.minWholesalePairs} pares de calzado.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href={vipConciergeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group py-2.5 pl-5 pr-2 rounded-full bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md uppercase font-bold transition-editorial inline-flex items-center gap-3 whitespace-nowrap"
              >
                <span className="flex items-center gap-2">
                  <MaterialIcon name="chat" className="text-[17px]" />
                  <span>Asesor WhatsApp</span>
                </span>
                <span className="w-8 h-8 rounded-full bg-obsidian/15 flex items-center justify-center group-hover:translate-x-0.5 transition-transform">
                  <MaterialIcon name="north_east" className="text-[15px]" />
                </span>
              </a>
              <button
                type="button"
                onClick={onOpenCertificateModal}
                className="py-3 px-5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] ring-1 ring-white/[0.12] text-secondary-fixed font-label-md uppercase tracking-wider transition-editorial flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <MaterialIcon name="verified_user" className="text-[17px]" />
                <span>Garantía de Origen</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Filtro por Casa de Lujo */}
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-tertiary font-semibold block mb-1">
              Archivo Autenticado
            </span>
            <h2 className="font-serif italic text-headline-lg text-on-surface">
              Casas de Lujo Disponibles ({filteredLuxury.length})
            </h2>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="px-3.5 py-2 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.09] text-body-sm text-tertiary hover:text-primary font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <MaterialIcon
                name={copiedInvite ? 'check' : 'content_copy'}
                className="text-[15px]"
              />
              <span>
                {copiedInvite
                  ? 'Enlace VIP copiado'
                  : 'Copiar enlace WhatsApp VIP'}
              </span>
            </button>
            <button
              type="button"
              onClick={onRevokeVaultAccess}
              className="px-3.5 py-2 rounded-full bg-surface-container-lowest ring-1 ring-on-surface/[0.09] text-body-sm text-outline hover:text-primary transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <MaterialIcon name="lock" className="text-[15px]" />
              <span>Bloquear vista Vault</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 mb-7">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {luxuryBrands.map((brand) => {
              const active = selectedBrand === brand;
              return (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setSelectedBrand(brand)}
                  className={`px-4 py-2 rounded-full font-label-md transition-editorial whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-obsidian text-secondary-fixed shadow-xs'
                      : 'bg-surface-container-lowest ring-1 ring-on-surface/[0.08] text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {brand}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 bg-surface-container-lowest ring-1 ring-on-surface/[0.09] focus-within:ring-tertiary rounded-full px-4 py-2 w-full sm:w-64 transition-editorial">
            <MaterialIcon name="search" className="text-[18px] text-outline" />
            <input
              type="search"
              aria-label="Buscar por SKU en El Vault"
              value={skuSearch}
              onChange={(e) => setSkuSearch(e.target.value)}
              placeholder="Buscar SKU (CD001, PD001)"
              className="bg-transparent w-full font-body-sm text-on-surface placeholder:text-outline focus:outline-none"
            />
          </div>
        </div>

        {/* Cuadrícula de Puras Marcas de Lujo */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredLuxury.map((item) => {
            const reserveUrl = buildOwnerWhatsAppLink(
              `Hola Importaciones Ontario, me interesa reservar del Vault la pieza: ${item.brand} — ${item.title} (${formatMXN(item.price)}).`,
              settings.whatsappE164
            );
            return (
              <article
                key={item.id}
                className="group p-1.5 rounded-[26px] bg-obsidian/[0.07] ring-1 ring-on-surface/[0.1] hover:ring-tertiary/40 transition-editorial"
              >
                <div className="h-full rounded-[20px] bg-obsidian text-inverse-on-surface p-5 flex flex-col justify-between">
                  <div>
                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="relative w-full aspect-[4/3] rounded-[14px] overflow-hidden bg-obsidian-elevated mb-4 block cursor-pointer"
                    >
                      {item.isPopular && (
                        <PopularBadge isVault className="top-3 left-3" />
                      )}
                      <SafeImage
                        src={item.image}
                        alt={item.imageAlt}
                        fallbackIcon={item.fallbackIcon}
                        fallbackLabel={item.title}
                        darkFallback
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      />
                    </button>

                    <div className="flex items-center justify-between gap-2 text-body-sm text-surface-variant/75">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-secondary-fixed font-semibold">
                        {item.brand}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums">
                        {item.passport?.serial ?? 'ARCHIVO'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="block text-left font-serif text-[20px] leading-snug text-inverse-on-surface mt-1.5 hover:text-secondary-fixed transition-colors cursor-pointer"
                    >
                      {item.title}
                    </button>

                    <p className="font-body-md text-surface-variant/75 mt-2 line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-white/[0.1] flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="tabular-nums min-w-0">
                        <span className="font-mono text-[20px] font-bold text-secondary-fixed block">
                          {formatMXN(item.price)}
                        </span>
                        {getProductPromoChipLabel(item) && (
                          <span className="mt-0.5 inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-300 leading-tight">
                            <MaterialIcon
                              name={
                                item.quantityPromo?.mode === 'gift'
                                  ? 'redeem'
                                  : 'sell'
                              }
                              className="text-[12px] shrink-0"
                            />
                            <span className="truncate">
                              {getProductPromoChipLabel(item)}
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Ver pasaporte de ${item.brand} ${item.title}`}
                          onClick={() => setSelectedPassportProduct(item)}
                          className="w-10 h-10 rounded-full bg-white/[0.08] text-secondary-fixed hover:bg-white/[0.16] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <MaterialIcon name="qr_code_2" className="text-[19px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(item, item.variants?.[0])}
                          className="py-2.5 px-4 rounded-full bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md uppercase font-bold active:scale-[0.98] transition-editorial cursor-pointer whitespace-nowrap"
                        >
                          Añadir
                        </button>
                      </div>
                    </div>

                    <a
                      href={reserveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2.5 px-3 rounded-full bg-white/[0.06] hover:bg-white/[0.13] ring-1 ring-white/[0.08] text-surface-variant text-center font-mono text-[10.5px] uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <MaterialIcon
                        name="chat"
                        className="text-[15px] text-secondary-fixed"
                      />
                      <span>Apartar por WhatsApp ({settings.whatsappDisplay})</span>
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Inspector de Certificado de Autenticidad */}
      {selectedPassportProduct && selectedPassportProduct.passport && (
        <section className="p-1.5 rounded-[28px] bg-on-surface/[0.035] ring-1 ring-on-surface/[0.09]">
          <div className="rounded-[22px] bg-surface-container-lowest p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-6 border-b border-on-surface/[0.08]">
              <div>
                <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-tertiary block">
                  Inspector de Certificado · {selectedPassportProduct.brand}
                </span>
                <h3 className="font-serif italic text-[26px] text-on-surface mt-1">
                  {selectedPassportProduct.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onInspectProduct(selectedPassportProduct)}
                className="py-2.5 px-5 rounded-full bg-obsidian hover:bg-primary text-secondary-fixed hover:text-white font-label-md uppercase font-bold transition-editorial cursor-pointer self-start md:self-auto whitespace-nowrap"
              >
                Abrir ficha completa
              </button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-surface-container-low/80 ring-1 ring-on-surface/[0.06] rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-outline block">
                  Código Certificado
                </span>
                <span className="font-mono text-[14px] font-semibold text-on-surface mt-1.5 block tabular-nums">
                  {selectedPassportProduct.passport.tokenId}
                </span>
              </div>
              <div className="bg-surface-container-low/80 ring-1 ring-on-surface/[0.06] rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-outline block">
                  Procedencia
                </span>
                <span className="font-label-lg font-bold text-on-surface mt-1.5 block">
                  {selectedPassportProduct.passport.origin}
                </span>
              </div>
              <div className="bg-surface-container-low/80 ring-1 ring-on-surface/[0.06] rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-outline block">
                  Serie / Lote
                </span>
                <span className="font-mono text-[14px] font-semibold text-on-surface mt-1.5 block tabular-nums">
                  {selectedPassportProduct.passport.serial}
                </span>
              </div>
              <div className="bg-surface-container-low/80 ring-1 ring-on-surface/[0.06] rounded-2xl p-4">
                <span className="font-mono text-[10px] uppercase text-outline block">
                  Entidad Verificadora
                </span>
                <span className="font-label-md font-bold text-tertiary mt-1.5 block">
                  {selectedPassportProduct.passport.verifier}
                </span>
              </div>
            </div>

            <p className="font-body-md text-on-surface-variant mt-5">
              {selectedPassportProduct.passport.notes}
            </p>
          </div>
        </section>
      )}
    </div>
  );
};
