import React, { useState } from 'react';
import { USER_AVATAR_URL } from '../data/catalog';
import { NavTab, OrderRecord, Product, Universe } from '../types/duality';
import {
  OWNER_WHATSAPP_DISPLAY,
  OWNER_WHATSAPP_NUMBER,
  buildOwnerInviteStoreUrl,
  buildOwnerWhatsAppLink,
  verifyManualWhatsAppInvite,
} from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface ProfileViewProps {
  preferredUniverse: Universe;
  hasVaultAccess: boolean;
  onSelectUniverse: (u: Universe) => void;
  onUnlockVaultFromWhatsApp: () => void;
  onRevokeVaultAccess: () => void;
  favorites: Product[];
  orders: OrderRecord[];
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product, variant?: string) => void;
  onToggleFavorite: (productId: string) => void;
  onNavigate: (tab: NavTab) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  preferredUniverse,
  hasVaultAccess,
  onSelectUniverse,
  onUnlockVaultFromWhatsApp,
  onRevokeVaultAccess,
  favorites,
  orders,
  onInspectProduct,
  onAddToCart,
  onToggleFavorite,
  onNavigate,
}) => {
  const [inviteInput, setInviteInput] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const shareableInviteUrl =
    typeof window !== 'undefined'
      ? buildOwnerInviteStoreUrl(window.location.origin)
      : `/?wa=${OWNER_WHATSAPP_NUMBER}`;

  const requestInviteWhatsAppUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, solicito mi enlace de invitación para acceder al catálogo privado.'
  );

  const visibleFavorites = hasVaultAccess
    ? favorites
    : favorites.filter((f) => f.universe === 'floor');

  const handleVerifyInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (verifyManualWhatsAppInvite(inviteInput)) {
      setInviteError(null);
      setInviteInput('');
      onUnlockVaultFromWhatsApp();
    } else {
      setInviteError(
        'Acceso denegado. Solo se habilita con un enlace o invitación oficial del WhatsApp del dueño.'
      );
    }
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(shareableInviteUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 md:px-8 py-8 flex flex-col gap-10">
      {/* Tarjeta de Cliente Importaciones Ontario */}
      <section className="rounded-2xl bg-inverse-surface text-inverse-on-surface p-8 shadow-xl relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-secondary-fixed/10 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 rounded-full overflow-hidden ring-4 ring-secondary-fixed/40 shrink-0">
              <SafeImage
                src={USER_AVATAR_URL}
                alt="Camila Mendoza"
                fallbackIcon="person"
                darkFallback
              />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-headline-lg text-headline-lg font-serif text-inverse-on-surface">
                  Camila Mendoza
                </h1>
                <span className="px-3 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm text-label-sm uppercase font-bold">
                  {hasVaultAccess ? 'Cliente VIP WhatsApp' : 'Cliente Ontario'}
                </span>
              </div>
              <p className="font-body-md text-body-md text-surface-variant/85 mt-1">
                Importaciones Ontario · Envíos a todo México · WhatsApp{' '}
                {OWNER_WHATSAPP_DISPLAY}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 shrink-0">
            <div className="bg-surface-container-highest/15 rounded-xl px-4 py-3 text-center">
              <span className="font-headline-md text-headline-md text-secondary-fixed tabular-nums block">
                {orders.length}
              </span>
              <span className="font-label-sm text-label-sm text-surface-variant uppercase">
                Pedidos
              </span>
            </div>
            <div className="bg-surface-container-highest/15 rounded-xl px-4 py-3 text-center">
              <span className="font-headline-md text-headline-md text-secondary-fixed tabular-nums block">
                {visibleFavorites.length}
              </span>
              <span className="font-label-sm text-label-sm text-surface-variant uppercase">
                Guardados
              </span>
            </div>
            <div className="bg-surface-container-highest/15 rounded-xl px-4 py-3 text-center">
              <span className="font-headline-md text-headline-md text-secondary-fixed tabular-nums block">
                $142
              </span>
              <span className="font-label-sm text-label-sm text-surface-variant uppercase">
                Ahorro Flash
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Atención Directa y Gestión de Invitación por WhatsApp (465 115 1163) */}
      <section className="rounded-2xl bg-surface-container-low p-6 md:p-8 flex flex-col gap-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary block">
              Atención Personalizada · Importaciones Ontario
            </span>
            <h2 className="font-headline-md text-headline-md text-on-surface mt-1">
              WhatsApp Oficial del Dueño ({OWNER_WHATSAPP_DISPLAY})
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant mt-1 max-w-2xl">
              {hasVaultAccess
                ? 'Tu sesión proviene del WhatsApp oficial 465 115 1163. El acceso exclusivo a El Vault de marcas de lujo está activo.'
                : 'Contacta directamente al dueño por WhatsApp para pedidos especiales, cotizaciones de mayoreo o enlaces de invitación directa.'}
            </p>
          </div>

          <a
            href={requestInviteWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="py-3 px-5 rounded-xl bg-inverse-surface text-secondary-fixed font-label-md text-label-md uppercase font-bold flex items-center justify-center gap-2 hover:opacity-95 transition-opacity shrink-0 whitespace-nowrap"
          >
            <MaterialIcon name="chat" className="text-[18px]" />
            <span>Escribir al {OWNER_WHATSAPP_DISPLAY}</span>
          </a>
        </div>

        {hasVaultAccess ? (
          <div className="rounded-xl bg-surface-container-lowest p-5 flex flex-col gap-4 border border-surface-container-high">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-tertiary font-label-md text-label-md">
                <MaterialIcon name="verified" className="text-[20px]" />
                <span>Enlace exclusivo para compartir desde WhatsApp</span>
              </div>
              <button
                type="button"
                onClick={onRevokeVaultAccess}
                className="px-3.5 py-1.5 rounded-lg bg-error-container text-on-error-container font-label-sm uppercase font-bold cursor-pointer hover:opacity-90"
              >
                Cerrar acceso privado
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <code className="flex-1 px-4 py-2.5 rounded-xl bg-surface-container-low text-body-sm text-on-surface overflow-x-auto">
                {shareableInviteUrl}
              </code>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="px-4 py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-label-md uppercase font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              >
                <MaterialIcon
                  name={copiedLink ? 'check' : 'content_copy'}
                  className="text-[16px]"
                />
                <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace'}</span>
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleVerifyInvite}
            className="rounded-xl bg-surface-container-lowest p-5 flex flex-col gap-3 border border-surface-container-high"
          >
            <label
              htmlFor="wa-invite-input"
              className="font-label-md text-label-md text-on-surface"
            >
              ¿Recibiste un enlace o número de invitación desde WhatsApp?
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="wa-invite-input"
                type="text"
                value={inviteInput}
                onChange={(e) => {
                  setInviteInput(e.target.value);
                  if (inviteError) setInviteError(null);
                }}
                placeholder="Pega tu enlace de invitación o número autorizado..."
                className="flex-1 px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-primary text-on-primary font-label-md text-label-md uppercase font-bold cursor-pointer shrink-0 whitespace-nowrap"
              >
                Validar invitación
              </button>
            </div>
            {inviteError && (
              <p role="alert" className="font-body-sm text-body-sm text-error">
                {inviteError}
              </p>
            )}
          </form>
        )}
      </section>

      {/* Preferencia de Vista (Solo cuando tiene acceso VIP) */}
      {hasVaultAccess && (
        <section className="rounded-2xl bg-surface-container-low p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-headline-md text-headline-md text-on-surface">
              Sección Preferida al Iniciar
            </h2>
            <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
              Elige si prefieres ver primero las ofertas relámpago o el catálogo
              de marcas de lujo.
            </p>
          </div>

          <div className="bg-surface-container-high p-1 rounded-full inline-flex items-center self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onSelectUniverse('floor')}
              className={`px-4 py-2 rounded-full font-label-md text-label-md flex items-center gap-1.5 cursor-pointer transition-all ${
                preferredUniverse === 'floor'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'text-on-surface-variant'
              }`}
            >
              <MaterialIcon name="bolt" className="text-[16px]" />
              <span>Ofertas Flash</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectUniverse('vault')}
              className={`px-4 py-2 rounded-full font-label-md text-label-md flex items-center gap-1.5 cursor-pointer transition-all ${
                preferredUniverse === 'vault'
                  ? 'bg-inverse-surface text-secondary-fixed shadow-sm'
                  : 'text-on-surface-variant'
              }`}
            >
              <MaterialIcon name="diamond" className="text-[16px]" />
              <span>El Vault</span>
            </button>
          </div>
        </section>
      )}

      {/* Artículos Guardados */}
      <section>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-8 rounded-full bg-primary" />
            <h2 className="font-headline-lg text-headline-lg text-on-surface">
              Artículos Guardados
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('explorar')}
            className="font-label-lg text-label-lg text-primary font-bold hover:underline cursor-pointer"
          >
            Explorar más
          </button>
        </div>

        {visibleFavorites.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-low p-8 text-center">
            <p className="font-body-md text-body-md text-on-surface-variant">
              Aún no has guardado artículos en tu lista personal. Pulsa el icono
              de corazón en cualquier producto para seguir su disponibilidad.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleFavorites.map((item) => {
              const isVault = item.universe === 'vault';
              return (
                <div
                  key={item.id}
                  className="bg-surface-container-low rounded-2xl p-4 flex gap-4 items-center"
                >
                  <button
                    type="button"
                    onClick={() => onInspectProduct(item)}
                    className="w-24 h-24 rounded-xl overflow-hidden bg-surface-container shrink-0 cursor-pointer"
                  >
                    <SafeImage
                      src={item.image}
                      alt={item.imageAlt}
                      fallbackIcon={item.fallbackIcon}
                      darkFallback={isVault}
                    />
                  </button>
                  <div className="flex-1 min-w-0">
                    <span className="font-label-sm text-label-sm uppercase text-outline">
                      {isVault ? item.brand : item.category}
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectProduct(item)}
                      className="block text-left font-label-lg text-label-lg font-bold text-on-surface truncate hover:text-primary cursor-pointer w-full"
                    >
                      {item.title}
                    </button>
                    <span
                      className={`font-headline-md text-headline-md font-bold tabular-nums block mt-0.5 ${
                        isVault ? 'font-serif text-tertiary' : 'text-primary'
                      }`}
                    >
                      $
                      {isVault
                        ? item.price.toLocaleString('en-US')
                        : item.price.toFixed(2)}
                    </span>
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={() => onAddToCart(item, item.variants?.[0])}
                        className="px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm uppercase cursor-pointer"
                      >
                        Añadir
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item.id)}
                        className="px-2 py-1 rounded-full text-outline hover:text-primary font-label-sm text-label-sm cursor-pointer"
                      >
                        Quitar
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Historial de Pedidos */}
      <section>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-2.5 h-8 rounded-full bg-tertiary" />
          <h2 className="font-headline-lg text-headline-lg text-on-surface">
            Historial de Pedidos
          </h2>
        </div>

        <div className="flex flex-col gap-4">
          {orders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl bg-surface-container-low p-6 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-surface-container">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-label-lg text-label-lg font-bold text-on-surface tabular-nums">
                    Pedido #{order.id}
                  </span>
                  <span className="text-body-sm text-outline">
                    {order.date}
                  </span>
                  <span className="text-body-sm text-on-surface-variant">
                    · Pago: {order.paymentMethod}
                  </span>
                </div>
                <span className="px-3 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-sm text-label-sm font-bold uppercase">
                  {order.status}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {order.items.map((line, idx) => (
                  <div
                    key={`${order.id}-${line.productId}-${idx}`}
                    className="flex items-center justify-between text-body-md gap-2"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-label-sm uppercase px-2 py-0.5 rounded bg-surface-container-high text-on-surface-variant">
                        {line.universe === 'vault' ? line.brand : 'Ofertas'}
                      </span>
                      <span className="text-on-surface font-medium">
                        {line.quantity} × {line.title}
                      </span>
                      {line.variant && (
                        <span className="text-outline text-body-sm">
                          ({line.variant})
                        </span>
                      )}
                    </div>
                    <span className="font-label-lg font-bold text-on-surface tabular-nums shrink-0">
                      $
                      {(line.price * line.quantity).toLocaleString('en-US', {
                        minimumFractionDigits: line.universe === 'floor' ? 2 : 0,
                      })}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-surface-container flex flex-wrap items-center justify-between gap-2 text-body-sm text-on-surface-variant">
                <span>Envío: {order.shippingAddress}</span>
                <div className="flex items-center gap-3">
                  {order.discount > 0 && (
                    <span className="text-primary font-semibold tabular-nums">
                      Ahorro cupón: -${order.discount.toFixed(2)}
                    </span>
                  )}
                  <span className="font-headline-md text-headline-md text-on-surface tabular-nums">
                    Total: $
                    {order.total.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
