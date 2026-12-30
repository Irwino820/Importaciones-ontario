import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Product, StoreSettings } from '../types/duality';
import { formatMXN } from '../utils/commerce';
import { buildOwnerWhatsAppLink } from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { PopularBadge } from './PopularBadge';
import { SafeImage } from './SafeImage';

interface ProductModalProps {
  product: Product | null;
  settings: StoreSettings;
  onClose: () => void;
  onAddToCart: (product: Product, variant?: string, quantity?: number) => void;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  settings,
  onClose,
  onAddToCart,
  isFavorite,
  onToggleFavorite,
}) => {
  const [selectedVariant, setSelectedVariant] = useState<string | undefined>(
    undefined
  );

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants?.[0]);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  const isVault = product?.universe === 'vault';
  const whatsappProductUrl = product
    ? buildOwnerWhatsAppLink(
        `Hola Importaciones Ontario, me interesa el artículo: ${product.brand} — ${product.title}${selectedVariant ? ` (${selectedVariant})` : ''} por ${formatMXN(product.price)}.`,
        settings.whatsappE164
      )
    : '';

  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-obsidian/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`relative z-10 w-full max-w-3xl max-h-[92dvh] overflow-y-auto rounded-[28px] p-1.5 shadow-2xl ${
              isVault
                ? 'bg-white/[0.08] ring-1 ring-white/[0.15]'
                : 'bg-on-surface/[0.06] ring-1 ring-on-surface/[0.1]'
            }`}
          >
            <div
              className={`relative rounded-[22px] overflow-hidden grid grid-cols-1 md:grid-cols-12 ${
                isVault
                  ? 'bg-obsidian text-inverse-on-surface'
                  : 'bg-surface-container-lowest text-on-surface'
              }`}
            >
              <button
                type="button"
                aria-label="Cerrar detalle del producto"
                onClick={onClose}
                className={`absolute top-4 right-4 z-20 w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isVault
                    ? 'bg-white/[0.12] text-inverse-on-surface hover:bg-white/[0.2]'
                    : 'bg-surface-container-low/95 text-on-surface hover:bg-surface-container-high shadow-xs'
                }`}
              >
                <MaterialIcon name="close" className="text-[19px]" />
              </button>

              {/* Imagen */}
              <div className="md:col-span-6 relative min-h-[270px] md:min-h-[460px] bg-surface-container">
                {product.isPopular && (
                  <PopularBadge isVault={isVault} className="top-4 left-4" />
                )}
                <SafeImage
                  src={product.image}
                  alt={product.imageAlt}
                  fallbackIcon={product.fallbackIcon}
                  fallbackLabel={product.title}
                  darkFallback={isVault}
                />
              </div>

              {/* Detalles */}
              <div className="md:col-span-6 p-6 md:p-8 flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 flex-wrap pr-8">
                    <span
                      className={`font-mono text-[10.5px] uppercase tracking-wider font-semibold ${
                        isVault ? 'text-secondary-fixed' : 'text-primary'
                      }`}
                    >
                      {isVault ? product.brand : 'Importaciones Ontario'}
                    </span>
                    <span aria-hidden="true" className="opacity-40">
                      ·
                    </span>
                    <span
                      className={`font-body-sm ${
                        isVault ? 'text-surface-variant/80' : 'text-outline'
                      }`}
                    >
                      {product.category}
                    </span>
                    <span aria-hidden="true" className="opacity-40">
                      ·
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isVault
                          ? 'text-secondary-fixed'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      ★ {product.rating.toFixed(1)} ({product.reviewCount})
                    </span>
                  </div>

                  <h2
                    id="pdp-title"
                    className={`font-serif text-[26px] leading-tight font-bold ${
                      isVault ? 'italic text-inverse-on-surface' : ''
                    }`}
                  >
                    {product.title}
                  </h2>

                  <div className="flex items-baseline gap-3 tabular-nums">
                    <span
                      className={`font-mono text-[28px] font-bold ${
                        isVault ? 'text-secondary-fixed' : 'text-primary'
                      }`}
                    >
                      {formatMXN(product.price)}
                    </span>
                    {product.originalPrice && (
                      <span className="font-mono text-[15px] text-outline line-through">
                        {formatMXN(product.originalPrice)}
                      </span>
                    )}
                  </div>

                  <p
                    className={`font-body-md leading-relaxed ${
                      isVault
                        ? 'text-surface-variant/85'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {product.description}
                  </p>

                  {/* Precios escalonados o pieza de regalo del producto */}
                  {product.quantityPromo?.mode === 'tiered' &&
                    product.quantityPromo.tiers &&
                    product.quantityPromo.tiers.length > 0 && (
                      <div
                        className={`p-3.5 rounded-2xl ring-1 flex flex-col gap-2.5 ${
                          isVault
                            ? 'bg-white/[0.06] ring-secondary-fixed/25'
                            : 'bg-emerald-500/[0.06] ring-emerald-600/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider font-bold ${
                              isVault
                                ? 'text-secondary-fixed'
                                : 'text-emerald-800'
                            }`}
                          >
                            <MaterialIcon name="sell" className="text-[15px]" />
                            <span>Precios por cantidad</span>
                          </span>
                          <span
                            className={`font-mono text-[10px] ${
                              isVault
                                ? 'text-surface-variant/75'
                                : 'text-emerald-700/80'
                            }`}
                          >
                            Tallas combinables
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {[...product.quantityPromo.tiers]
                            .sort((a, b) => a.minQty - b.minQty)
                            .map((tier) => (
                              <button
                                key={tier.minQty}
                                type="button"
                                onClick={() => {
                                  onAddToCart(
                                    product,
                                    selectedVariant,
                                    tier.minQty
                                  );
                                  onClose();
                                }}
                                title={`Agregar ${tier.minQty} piezas a ${formatMXN(tier.unitPrice)} c/u`}
                                className={`px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ring-1 ${
                                  isVault
                                    ? 'bg-white/[0.06] hover:bg-white/[0.12] ring-white/[0.1]'
                                    : 'bg-surface-container-lowest hover:bg-emerald-500/10 ring-emerald-600/15'
                                }`}
                              >
                                <span
                                  className={`font-mono text-[10px] uppercase block ${
                                    isVault
                                      ? 'text-surface-variant/80'
                                      : 'text-outline'
                                  }`}
                                >
                                  Desde {tier.minQty} pzas
                                </span>
                                <span
                                  className={`font-mono text-[14px] font-bold block tabular-nums ${
                                    isVault
                                      ? 'text-secondary-fixed'
                                      : 'text-emerald-800'
                                  }`}
                                >
                                  {formatMXN(tier.unitPrice)}
                                  <span className="text-[10px] font-normal opacity-80">
                                    {' '}
                                    c/u
                                  </span>
                                </span>
                              </button>
                            ))}
                        </div>
                      </div>
                    )}

                  {product.quantityPromo?.mode === 'gift' &&
                    product.quantityPromo.buyQty &&
                    product.quantityPromo.freeQty && (
                      <div
                        className={`p-3.5 rounded-2xl ring-1 flex items-center justify-between gap-3 ${
                          isVault
                            ? 'bg-white/[0.06] ring-secondary-fixed/25'
                            : 'bg-emerald-500/[0.08] ring-emerald-600/20'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                              isVault
                                ? 'bg-secondary-fixed/15 text-secondary-fixed'
                                : 'bg-emerald-600 text-white'
                            }`}
                          >
                            <MaterialIcon
                              name="redeem"
                              className="text-[18px]"
                            />
                          </span>
                          <div>
                            <p
                              className={`font-label-md font-bold ${
                                isVault
                                  ? 'text-secondary-fixed'
                                  : 'text-emerald-900'
                              }`}
                            >
                              Compra {product.quantityPromo.buyQty} y lleva +
                              {product.quantityPromo.freeQty} DE REGALO
                            </p>
                            <p
                              className={`text-[11.5px] ${
                                isVault
                                  ? 'text-surface-variant/80'
                                  : 'text-emerald-800/80'
                              }`}
                            >
                              Aplica combinando tallas de este modelo.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onAddToCart(
                              product,
                              selectedVariant,
                              product.quantityPromo?.buyQty ?? 1
                            );
                            onClose();
                          }}
                          className={`px-3 py-1.5 rounded-full font-mono text-[10.5px] uppercase font-bold shrink-0 cursor-pointer transition-colors ${
                            isVault
                              ? 'bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim'
                              : 'bg-emerald-700 hover:bg-emerald-800 text-white'
                          }`}
                        >
                          +{product.quantityPromo.buyQty} pzas
                        </button>
                      </div>
                    )}

                  {/* Banner sutil de promoción global por piezas surtidas */}
                  {settings.globalQuantityPromo?.enabled && (
                    <div
                      className={`px-3.5 py-2.5 rounded-xl ring-1 flex items-center gap-2 text-[12px] ${
                        isVault
                          ? 'bg-white/[0.04] ring-white/[0.09] text-surface-variant/85'
                          : 'bg-surface-container-low ring-on-surface/[0.07] text-on-surface-variant'
                      }`}
                    >
                      <MaterialIcon
                        name={
                          settings.globalQuantityPromo.mode === 'gift'
                            ? 'redeem'
                            : 'percent'
                        }
                        className={`text-[16px] shrink-0 ${
                          isVault ? 'text-secondary-fixed' : 'text-primary'
                        }`}
                      />
                      <span>
                        {settings.globalQuantityPromo.mode === 'gift' &&
                        settings.globalQuantityPromo.buyQty &&
                        settings.globalQuantityPromo.freeQty
                          ? `Promo surtida en bolsa: compra ${settings.globalQuantityPromo.buyQty} piezas surtidas y lleva +${settings.globalQuantityPromo.freeQty} de regalo.`
                          : settings.globalQuantityPromo.tiers?.length
                          ? `Promo surtida en bolsa: ${[...settings.globalQuantityPromo.tiers]
                              .sort((a, b) => a.minQty - b.minQty)
                              .map((t) => `${t.minQty}+ pzas (-${t.discountPercent}%)`)
                              .join(' · ')}.`
                          : null}
                      </span>
                    </div>
                  )}

                  {/* Variantes */}
                  {product.variants && product.variants.length > 0 && (
                    <div className="pt-2">
                      <span
                        className={`font-mono text-[10px] uppercase tracking-wider block mb-2 ${
                          isVault ? 'text-surface-variant/75' : 'text-outline'
                        }`}
                      >
                        Seleccionar talla / presentación
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {product.variants.map((variant) => {
                          const active = selectedVariant === variant;
                          return (
                            <button
                              key={variant}
                              type="button"
                              onClick={() => setSelectedVariant(variant)}
                              className={`px-3 py-1.5 rounded-full font-label-md transition-editorial cursor-pointer ${
                                active
                                  ? isVault
                                    ? 'bg-secondary-fixed text-on-secondary-fixed'
                                    : 'bg-obsidian text-inverse-on-surface'
                                  : isVault
                                  ? 'bg-white/[0.08] text-inverse-on-surface hover:bg-white/[0.15]'
                                  : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high ring-1 ring-on-surface/[0.07]'
                              }`}
                            >
                              {variant}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Certificado de El Vault */}
                  {isVault && product.passport && (
                    <div className="mt-2 p-4 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.1] flex flex-col gap-1.5">
                      <div className="flex items-center gap-2 text-secondary-fixed font-mono text-[10.5px] uppercase">
                        <MaterialIcon name="verified" className="text-[16px]" />
                        <span>Certificado {product.passport.tokenId}</span>
                      </div>
                      <p className="font-body-sm text-surface-variant/80">
                        {product.passport.origin} · {product.passport.year} ·{' '}
                        {product.passport.verifier}
                      </p>
                    </div>
                  )}

                  {/* Barra de inventario en Ofertas */}
                  {!isVault && product.soldPercent && (
                    <div className="pt-1">
                      <div className="flex justify-between text-[12px] text-on-surface-variant mb-1.5 tabular-nums">
                        <span>{product.stockTag ?? 'Inventario limitado'}</span>
                        <span className="font-mono font-semibold text-primary">
                          {product.soldPercent}% reservado
                        </span>
                      </div>
                      <div className="w-full bg-surface-container-high h-1.5 rounded-full overflow-hidden">
                        <div
                          className="bg-primary h-full rounded-full"
                          style={{ width: `${product.soldPercent}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Acciones */}
                <div className="flex flex-col gap-2.5 pt-2">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onAddToCart(product, selectedVariant);
                        onClose();
                      }}
                      className={`flex-1 py-3 px-5 rounded-full font-label-md uppercase font-bold flex items-center justify-center gap-2 shadow-md transition-editorial active:scale-[0.98] cursor-pointer ${
                        isVault
                          ? 'bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim'
                          : 'bg-obsidian text-inverse-on-surface hover:bg-primary'
                      }`}
                    >
                      <MaterialIcon
                        name={isVault ? 'verified_user' : 'add_shopping_cart'}
                        className="text-[18px]"
                      />
                      <span>Añadir a la Bolsa</span>
                    </button>

                    <button
                      type="button"
                      aria-label={
                        isFavorite ? 'Quitar de guardados' : 'Guardar artículo'
                      }
                      aria-pressed={isFavorite}
                      onClick={() => onToggleFavorite(product.id)}
                      className={`w-11 h-11 rounded-full flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        isVault
                          ? 'bg-white/[0.08] text-secondary-fixed hover:bg-white/[0.16]'
                          : 'bg-surface-container-low ring-1 ring-on-surface/[0.08] text-on-surface-variant hover:text-primary'
                      }`}
                    >
                      <MaterialIcon
                        name="favorite"
                        filled={isFavorite}
                        className={`text-[21px] ${
                          isFavorite ? 'text-primary' : ''
                        }`}
                      />
                    </button>
                  </div>

                  <a
                    href={whatsappProductUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full py-2.5 px-4 rounded-full font-label-sm uppercase font-bold flex items-center justify-center gap-2 transition-colors ${
                      isVault
                        ? 'bg-white/[0.07] text-secondary-fixed hover:bg-white/[0.14]'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high ring-1 ring-on-surface/[0.07]'
                    }`}
                  >
                    <MaterialIcon name="chat" className="text-[16px]" />
                    <span>
                      Consultar por WhatsApp ({settings.whatsappDisplay})
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
