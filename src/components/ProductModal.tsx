import React, { useEffect, useState } from 'react';
import { Product } from '../types/duality';
import {
  OWNER_WHATSAPP_DISPLAY,
  buildOwnerWhatsAppLink,
} from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, variant?: string) => void;
  isFavorite: boolean;
  onToggleFavorite: (productId: string) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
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

  if (!product) return null;

  const isVault = product.universe === 'vault';
  const whatsappProductUrl = buildOwnerWhatsAppLink(
    `Hola Importaciones Ontario, me interesa el artículo: ${product.brand} — ${product.title}${selectedVariant ? ` (${selectedVariant})` : ''} por $${isVault ? product.price.toLocaleString('en-US') : product.price.toFixed(2)}.`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
    >
      <div className="fixed inset-0" onClick={onClose} />
      <div
        className={`relative z-10 w-full max-w-3xl rounded-2xl overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-12 ${
          isVault
            ? 'bg-inverse-surface text-inverse-on-surface'
            : 'bg-surface-container-lowest text-on-surface'
        }`}
      >
        <button
          type="button"
          aria-label="Cerrar detalle del producto"
          onClick={onClose}
          className={`absolute top-4 right-4 z-20 w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            isVault
              ? 'bg-surface-container-highest/20 text-inverse-on-surface hover:bg-surface-container-highest/30'
              : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
          }`}
        >
          <MaterialIcon name="close" className="text-[20px]" />
        </button>

        {/* Imagen */}
        <div className="md:col-span-6 relative min-h-[280px] md:min-h-[440px] bg-surface-container">
          {product.badgeText && (
            <span
              className={`absolute top-4 left-4 z-10 px-3 py-1 rounded-full font-label-sm text-label-sm uppercase font-bold ${
                isVault
                  ? 'bg-inverse-surface text-secondary-fixed tracking-wider'
                  : 'bg-primary text-on-primary'
              }`}
            >
              {product.badgeText}
            </span>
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
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`font-label-sm text-label-sm uppercase tracking-wider font-bold ${
                  isVault ? 'text-secondary-fixed' : 'text-primary'
                }`}
              >
                {isVault ? product.brand : 'Importaciones Ontario'}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-body-sm text-body-sm ${
                  isVault ? 'text-surface-variant/80' : 'text-outline'
                }`}
              >
                {product.category}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-body-sm text-body-sm tabular-nums ${
                  isVault ? 'text-secondary-fixed' : 'text-on-surface-variant'
                }`}
              >
                ★ {product.rating.toFixed(1)} ({product.reviewCount})
              </span>
            </div>

            <h2
              id="pdp-title"
              className={`font-headline-lg text-headline-lg leading-tight ${
                isVault ? 'font-serif italic text-inverse-on-surface' : ''
              }`}
            >
              {product.title}
            </h2>

            <div className="flex items-baseline gap-3 tabular-nums">
              <span
                className={`font-headline-xl text-[32px] font-bold ${
                  isVault
                    ? 'font-serif text-secondary-fixed'
                    : 'text-primary'
                }`}
              >
                $
                {isVault
                  ? product.price.toLocaleString('en-US')
                  : product.price.toFixed(2)}
              </span>
              {product.originalPrice && (
                <span className="font-body-lg text-body-lg text-outline line-through">
                  ${product.originalPrice.toFixed(2)}
                </span>
              )}
            </div>

            <p
              className={`font-body-md text-body-md leading-relaxed ${
                isVault ? 'text-surface-variant/90' : 'text-on-surface-variant'
              }`}
            >
              {product.description}
            </p>

            {/* Variantes */}
            {product.variants && product.variants.length > 0 && (
              <div className="pt-2">
                <span
                  className={`font-label-sm text-label-sm uppercase block mb-2 ${
                    isVault ? 'text-surface-variant/80' : 'text-outline'
                  }`}
                >
                  Seleccionar presentación
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const active = selectedVariant === variant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => setSelectedVariant(variant)}
                        className={`px-3 py-1.5 rounded-lg font-label-md text-label-md transition-colors cursor-pointer ${
                          active
                            ? isVault
                              ? 'bg-secondary-fixed text-on-secondary-fixed'
                              : 'bg-primary text-on-primary'
                            : isVault
                            ? 'bg-surface-container-highest/15 text-inverse-on-surface hover:bg-surface-container-highest/25'
                            : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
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
              <div className="mt-2 p-4 rounded-xl bg-surface-container-highest/15 flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-secondary-fixed font-label-sm text-label-sm uppercase">
                  <MaterialIcon name="verified" className="text-[16px]" />
                  <span>Certificado {product.passport.tokenId}</span>
                </div>
                <p className="font-body-sm text-body-sm text-surface-variant/85">
                  {product.passport.origin} · {product.passport.year} ·{' '}
                  {product.passport.verifier}
                </p>
              </div>
            )}

            {/* Barra de inventario en Ofertas */}
            {!isVault && product.soldPercent && (
              <div className="pt-1">
                <div className="flex justify-between font-body-sm text-body-sm text-on-surface-variant mb-1 tabular-nums">
                  <span>{product.stockTag ?? 'Inventario limitado'}</span>
                  <span className="font-bold text-primary">
                    {product.soldPercent}% vendido
                  </span>
                </div>
                <div className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden">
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
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  onAddToCart(product, selectedVariant);
                  onClose();
                }}
                className={`flex-1 py-3 px-5 rounded-xl font-label-md text-label-md uppercase font-bold flex items-center justify-center gap-2 shadow transition-all active:scale-95 cursor-pointer ${
                  isVault
                    ? 'bg-secondary-fixed text-on-secondary-fixed hover:bg-secondary-fixed-dim'
                    : 'bg-primary text-on-primary hover:bg-primary-container'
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
                onClick={() => onToggleFavorite(product.id)}
                className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  isVault
                    ? 'bg-surface-container-highest/15 text-secondary-fixed hover:bg-surface-container-highest/25'
                    : 'bg-surface-container-low text-on-surface-variant hover:text-primary'
                }`}
              >
                <MaterialIcon
                  name="favorite"
                  filled={isFavorite}
                  className={`text-[22px] ${isFavorite ? 'text-primary' : ''}`}
                />
              </button>
            </div>

            <a
              href={whatsappProductUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`w-full py-2.5 px-4 rounded-xl font-label-sm text-label-sm uppercase font-bold flex items-center justify-center gap-2 transition-colors ${
                isVault
                  ? 'bg-surface-container-highest/15 text-secondary-fixed hover:bg-surface-container-highest/25'
                  : 'bg-surface-container-low text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <MaterialIcon name="chat" className="text-[16px]" />
              <span>
                Consultar por WhatsApp ({OWNER_WHATSAPP_DISPLAY})
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
