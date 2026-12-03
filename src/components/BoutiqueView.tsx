import React, { useMemo, useState } from 'react';
import { Product } from '../types/duality';
import { formatMXN } from '../utils/commerce';
import {
  OWNER_WHATSAPP_DISPLAY,
  buildOwnerInviteStoreUrl,
  buildOwnerWhatsAppLink,
} from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface BoutiqueViewProps {
  vaultProducts: Product[];
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product, variant?: string) => void;
  onOpenCertificateModal: () => void;
  onRevokeVaultAccess: () => void;
}

export const BoutiqueView: React.FC<BoutiqueViewProps> = ({
  vaultProducts,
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

  const filteredLuxury = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return vaultProducts.filter((p) => {
      if (selectedBrand !== 'Todas' && p.brand !== selectedBrand) return false;
      if (q) {
        const hay = `${p.title} ${p.brand} ${p.passport?.serial ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [vaultProducts, selectedBrand, skuSearch]);

  const vipConciergeUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, estoy dentro de El Vault y quiero asesoría personalizada sobre una marca de lujo.'
  );

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 flex flex-col gap-10">
      {/* Encabezado El Vault — Puras Marcas de Lujo */}
      <section className="relative rounded-2xl bg-inverse-surface text-inverse-on-surface p-8 md:p-12 overflow-hidden shadow-xl">
        <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-secondary-fixed/10 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 -bottom-24 w-72 h-72 rounded-full bg-tertiary/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="max-w-2xl flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-highest/20 text-secondary-fixed font-label-sm text-label-sm uppercase tracking-widest">
                <MaterialIcon name="diamond" className="text-[14px]" />
                El Vault · Invitado WhatsApp {OWNER_WHATSAPP_DISPLAY}
              </span>
              <span className="font-body-sm text-body-sm text-surface-variant">
                Importaciones Ontario · Puras Marcas de Lujo
              </span>
            </div>

            <h1 className="font-headline-xl text-headline-xl font-serif italic text-secondary-fixed">
              El Vault — Marcas de Lujo
            </h1>

            <p className="font-body-lg text-body-lg text-surface-variant/90 leading-relaxed">
              Acceso privado habilitado exclusivamente desde el WhatsApp del
              dueño. Catálogo completo de <strong>Christian Dior (CD001–CD036)</strong>{' '}
              y <strong>Prada (PD001–PD036)</strong> a precio de fábrica (todos
              por debajo de $3,000 MXN) con empaque y etiquetas originales.
              Orden mínima de 2 piezas de lujo, o sin mínimo al ordenar 12 pares
              de tenis.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href={vipConciergeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-3 px-5 rounded-xl bg-secondary-fixed text-on-secondary-fixed font-label-md text-label-md uppercase font-bold hover:bg-secondary-fixed-dim transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <MaterialIcon name="chat" className="text-[18px]" />
              <span>Asesor WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={onOpenCertificateModal}
              className="py-3 px-5 rounded-xl bg-surface-container-highest/20 text-secondary-fixed font-label-md text-label-md uppercase tracking-wider hover:bg-surface-container-highest/30 transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <MaterialIcon name="verified_user" className="text-[18px]" />
              <span>Garantía de Origen</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filtro por Casa de Lujo */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-8 rounded-full bg-tertiary" />
            <div>
              <h2 className="font-headline-lg text-headline-lg font-serif italic text-on-surface">
                Casas de Lujo Disponibles ({filteredLuxury.length})
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant">
                Selecciona una firma para filtrar piezas autenticadas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 flex-wrap">
            <button
              type="button"
              onClick={handleCopyInviteLink}
              className="text-body-sm text-tertiary hover:text-primary font-semibold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <MaterialIcon
                name={copiedInvite ? 'check' : 'content_copy'}
                className="text-[16px]"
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
              className="text-body-sm text-outline hover:text-primary transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <MaterialIcon name="lock" className="text-[16px]" />
              <span>Bloquear vista Vault</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-2 mb-6">
          <div className="flex items-center gap-2 overflow-x-auto">
            {luxuryBrands.map((brand) => {
              const active = selectedBrand === brand;
              return (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setSelectedBrand(brand)}
                  className={`px-4 py-2 rounded-full font-label-md text-label-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-inverse-surface text-secondary-fixed shadow-sm'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                >
                  {brand}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 bg-surface-container-low rounded-full px-4 py-2 w-full sm:w-64">
            <MaterialIcon name="search" className="text-[18px] text-outline" />
            <input
              type="text"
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
              `Hola Importaciones Ontario, me interesa reservar del Vault la pieza: ${item.brand} — ${item.title} (${formatMXN(item.price)}).`
            );
            return (
              <div
                key={item.id}
                className="rounded-2xl bg-inverse-surface text-inverse-on-surface p-5 flex flex-col justify-between shadow-md hover:-translate-y-0.5 transition-transform duration-200"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onInspectProduct(item)}
                    className="relative w-full h-64 rounded-xl overflow-hidden bg-surface-container-highest/10 mb-4 block cursor-pointer group focus:outline-none"
                  >
                    <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-inverse-surface/90 text-secondary-fixed font-label-sm text-[10px] uppercase font-bold tracking-wider backdrop-blur-sm">
                      {item.badgeText ?? 'LUJO AUTENTICADO'}
                    </span>
                    <SafeImage
                      src={item.image}
                      alt={item.imageAlt}
                      fallbackIcon={item.fallbackIcon}
                      fallbackLabel={item.title}
                      darkFallback
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </button>

                  <div className="flex items-center justify-between gap-2 text-body-sm text-surface-variant/80">
                    <span className="font-label-md uppercase tracking-wider text-secondary-fixed font-bold">
                      {item.brand}
                    </span>
                    <span className="tabular-nums text-body-sm">
                      {item.passport?.serial ?? 'ARCHIVO'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectProduct(item)}
                    className="block text-left font-headline-md text-headline-md font-serif text-inverse-on-surface mt-1 hover:text-secondary-fixed transition-colors cursor-pointer"
                  >
                    {item.title}
                  </button>

                  <p className="font-body-md text-body-md text-surface-variant/80 mt-2 line-clamp-2">
                    {item.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-surface-container-highest/15 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="tabular-nums">
                      <span className="font-headline-lg text-headline-lg font-serif text-secondary-fixed">
                        {formatMXN(item.price)}
                      </span>
                      <span className="block font-body-sm text-body-sm text-surface-variant/70">
                        {item.shippingTag}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Ver pasaporte de ${item.brand} ${item.title}`}
                        onClick={() => setSelectedPassportProduct(item)}
                        className="w-10 h-10 rounded-xl bg-surface-container-highest/15 text-secondary-fixed hover:bg-surface-container-highest/25 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <MaterialIcon name="qr_code_2" className="text-[20px]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAddToCart(item, item.variants?.[0])}
                        className="py-2.5 px-4 rounded-xl bg-secondary-fixed text-on-secondary-fixed font-label-md text-label-md uppercase font-bold hover:bg-secondary-fixed-dim active:scale-95 transition-all cursor-pointer whitespace-nowrap"
                      >
                        Añadir
                      </button>
                    </div>
                  </div>

                  <a
                    href={reserveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2 px-3 rounded-lg bg-surface-container-highest/10 hover:bg-surface-container-highest/20 text-surface-variant text-center font-label-sm text-label-sm uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <MaterialIcon name="chat" className="text-[15px] text-secondary-fixed" />
                    <span>Apartar por WhatsApp ({OWNER_WHATSAPP_DISPLAY})</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Inspector de Certificado de Autenticidad */}
      {selectedPassportProduct && selectedPassportProduct.passport && (
        <section className="rounded-2xl bg-surface-container p-6 md:p-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 mb-6 border-b border-surface-container-highest">
            <div>
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-tertiary">
                Inspector de Certificado · {selectedPassportProduct.brand}
              </span>
              <h3 className="font-headline-lg text-headline-lg font-serif italic text-on-surface mt-1">
                {selectedPassportProduct.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onInspectProduct(selectedPassportProduct)}
              className="py-2.5 px-5 rounded-xl bg-inverse-surface text-secondary-fixed font-label-md text-label-md uppercase font-bold cursor-pointer self-start md:self-auto whitespace-nowrap"
            >
              Abrir ficha completa
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-surface-container-lowest rounded-xl p-4">
              <span className="font-label-sm text-label-sm uppercase text-outline block">
                Código Certificado
              </span>
              <span className="font-label-lg text-label-lg font-bold text-on-surface mt-1 block tabular-nums">
                {selectedPassportProduct.passport.tokenId}
              </span>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-4">
              <span className="font-label-sm text-label-sm uppercase text-outline block">
                Procedencia
              </span>
              <span className="font-label-lg text-label-lg font-bold text-on-surface mt-1 block">
                {selectedPassportProduct.passport.origin}
              </span>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-4">
              <span className="font-label-sm text-label-sm uppercase text-outline block">
                Serie / Lote
              </span>
              <span className="font-label-lg text-label-lg font-bold text-on-surface mt-1 block tabular-nums">
                {selectedPassportProduct.passport.serial}
              </span>
            </div>
            <div className="bg-surface-container-lowest rounded-xl p-4">
              <span className="font-label-sm text-label-sm uppercase text-outline block">
                Entidad Verificadora
              </span>
              <span className="font-label-lg text-label-lg font-bold text-tertiary mt-1 block">
                {selectedPassportProduct.passport.verifier}
              </span>
            </div>
          </div>

          <p className="font-body-md text-body-md text-on-surface-variant mt-4">
            {selectedPassportProduct.passport.notes}
          </p>
        </section>
      )}
    </div>
  );
};
