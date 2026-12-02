import React, { useMemo, useState } from 'react';
import {
  CartItem,
  CouponDefinition,
  OrderRecord,
  Product,
} from '../types/duality';
import {
  FREE_SHIPPING_THRESHOLD,
  buildWhatsAppOrderMessage,
  calculateCartTotals,
  findCoupon,
  validateCheckoutForm,
} from '../utils/commerce';
import {
  OWNER_WHATSAPP_DISPLAY,
  buildOwnerWhatsAppLink,
} from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface BagDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: Product[];
  hasVaultAccess: boolean;
  appliedCoupon: CouponDefinition | null;
  onApplyCoupon: (coupon: CouponDefinition | null) => void;
  onUpdateQty: (
    productId: string,
    variant: string | undefined,
    delta: number
  ) => void;
  onRemoveItem: (productId: string, variant: string | undefined) => void;
  onCompleteOrder: (order: OrderRecord) => void;
}

const PAYMENT_LABELS: Record<'card' | 'spei' | 'cod', string> = {
  card: 'Tarjeta',
  spei: 'Transferencia SPEI',
  cod: 'Pago al recibir',
};

export const BagDrawer: React.FC<BagDrawerProps> = ({
  open,
  onClose,
  cart,
  products,
  hasVaultAccess,
  appliedCoupon,
  onApplyCoupon,
  onUpdateQty,
  onRemoveItem,
  onCompleteOrder,
}) => {
  const [step, setStep] = useState<'bag' | 'checkout' | 'confirmed'>('bag');
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('Camila Mendoza');
  const [shippingAddress, setShippingAddress] = useState(
    'Av. Universidad 412, Aguascalientes'
  );
  const [phone, setPhone] = useState('4651151163');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'spei' | 'cod'>(
    'card'
  );
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [lastOrder, setLastOrder] = useState<OrderRecord | null>(null);

  const detailedItems = useMemo(
    () =>
      cart
        .map((ci) => {
          const product = products.find((p) => p.id === ci.productId);
          if (!product) return null;
          if (product.universe === 'vault' && !hasVaultAccess) return null;
          return { ...ci, product };
        })
        .filter((item): item is CartItem & { product: Product } => item !== null),
    [cart, products, hasVaultAccess]
  );

  const totals = useMemo(
    () =>
      calculateCartTotals(
        detailedItems.map(({ productId, quantity, selectedVariant }) => ({
          productId,
          quantity,
          selectedVariant,
        })),
        products,
        appliedCoupon
      ),
    [detailedItems, products, appliedCoupon]
  );

  if (!open) return null;

  const whatsappOrderUrl = buildOwnerWhatsAppLink(
    buildWhatsAppOrderMessage(detailedItems, totals, customerName)
  );

  const handleApplyCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { coupon, error } = findCoupon(couponInput, hasVaultAccess);
    if (error || !coupon) {
      setCouponError(error ?? 'Cupón inválido.');
      return;
    }
    setCouponError(null);
    onApplyCoupon(coupon);
    setCouponInput('');
  };

  const handleConfirmCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (detailedItems.length === 0) return;

    const errors = validateCheckoutForm({
      customerName,
      phone,
      shippingAddress,
    });
    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }
    setFormErrors({});

    const newOrder: OrderRecord = {
      id: `ONT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
      date: 'Hoy',
      items: detailedItems.map((i) => ({
        productId: i.product.id,
        title: i.product.title,
        brand: i.product.brand,
        universe: i.product.universe,
        price: i.product.price,
        quantity: i.quantity,
        variant: i.selectedVariant,
      })),
      subtotal: totals.subtotal,
      discount: totals.discount,
      shipping: totals.shipping,
      total: totals.total,
      couponCode: appliedCoupon?.code,
      paymentMethod: PAYMENT_LABELS[paymentMethod],
      status: totals.hasVaultItems
        ? 'Autenticado · Preparando custodia privada'
        : 'Confirmado · Envío 24h en preparación',
      shippingAddress: `${customerName.trim()} · ${shippingAddress.trim()}`,
    };

    setLastOrder(newOrder);
    onCompleteOrder(newOrder);
    setStep('confirmed');
  };

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('bag');
    }
    onClose();
  };

  const shippingProgress = Math.min(
    100,
    Math.round((totals.subtotal / FREE_SHIPPING_THRESHOLD) * 100)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Bolsa de compras Importaciones Ontario"
    >
      <div className="fixed inset-0" onClick={handleClose} />

      <aside className="relative z-10 w-full max-w-md bg-surface h-full flex flex-col shadow-2xl">
        {/* Encabezado */}
        <div className="px-6 py-5 border-b border-surface-container flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MaterialIcon
              name="shopping_bag"
              className="text-primary text-[22px]"
            />
            <h2 className="font-headline-md text-headline-md text-on-surface">
              {step === 'bag'
                ? 'Tu Bolsa Ontario'
                : step === 'checkout'
                ? 'Finalizar Pedido'
                : 'Pedido Confirmado'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Cerrar bolsa"
            onClick={handleClose}
            className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        {/* Barra de envío gratis */}
        {step === 'bag' && detailedItems.length > 0 && (
          <div className="px-6 py-3 bg-surface-container-low border-b border-surface-container">
            <div className="flex items-center justify-between text-body-sm mb-1.5">
              {totals.shipping === 0 ? (
                <span className="text-tertiary font-semibold flex items-center gap-1.5">
                  <MaterialIcon name="local_shipping" className="text-[16px]" />
                  <span>¡Tienes envío asegurado gratis!</span>
                </span>
              ) : (
                <span className="text-on-surface-variant tabular-nums">
                  Te faltan{' '}
                  <strong className="text-primary">
                    ${totals.freeShippingRemaining.toFixed(2)}
                  </strong>{' '}
                  para envío gratis (o usa <strong>ENVIOGRATIS</strong>)
                </span>
              )}
            </div>
            <div className="w-full h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{
                  width: `${totals.shipping === 0 ? 100 : shippingProgress}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto p-6">
          {step === 'confirmed' && lastOrder ? (
            <div className="flex flex-col items-center text-center gap-4 py-6">
              <div className="w-16 h-16 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shadow">
                <MaterialIcon name="verified" className="text-[32px]" />
              </div>
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-tertiary">
                Recibo Verificado · Importaciones Ontario
              </span>
              <h3 className="font-headline-lg text-headline-lg text-on-surface">
                Pedido #{lastOrder.id}
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant">
                {lastOrder.status}
              </p>

              <div className="w-full bg-surface-container-low rounded-2xl p-4 text-left flex flex-col gap-2.5 mt-2">
                {lastOrder.items.map((line, i) => (
                  <div
                    key={`${line.productId}-${i}`}
                    className="flex items-center justify-between text-body-sm gap-2"
                  >
                    <span className="text-on-surface font-medium">
                      {line.quantity} × {line.title}
                    </span>
                    <span className="font-bold tabular-nums shrink-0">
                      $
                      {(line.price * line.quantity).toLocaleString('en-US', {
                        minimumFractionDigits: line.universe === 'floor' ? 2 : 0,
                      })}
                    </span>
                  </div>
                ))}
                {lastOrder.discount > 0 && (
                  <div className="flex justify-between text-body-sm text-primary tabular-nums">
                    <span>Cupón {lastOrder.couponCode}</span>
                    <span>-${lastOrder.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="pt-2 border-t border-surface-container flex justify-between font-label-lg text-on-surface tabular-nums">
                  <span>Total abonado</span>
                  <span>
                    $
                    {lastOrder.total.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="w-full mt-4 py-3 rounded-xl bg-inverse-surface text-inverse-on-surface font-label-md text-label-md uppercase font-bold cursor-pointer"
              >
                Seguir comprando
              </button>
            </div>
          ) : detailedItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
              <MaterialIcon
                name="shopping_bag"
                className="text-[48px] text-outline/60"
              />
              <h3 className="font-headline-md text-headline-md text-on-surface">
                Tu bolsa está vacía
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant max-w-xs">
                Agrega ofertas relámpago de Importaciones Ontario para aprovechar
                los descuentos de hoy.
              </p>
            </div>
          ) : step === 'bag' ? (
            <div className="flex flex-col gap-4">
              {detailedItems.map((item) => {
                const isVault = item.product.universe === 'vault';
                return (
                  <div
                    key={`${item.productId}-${item.selectedVariant ?? 'default'}`}
                    className="bg-surface-container-low rounded-2xl p-3.5 flex gap-3.5 items-center"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-surface-container shrink-0">
                      <SafeImage
                        src={item.product.image}
                        alt={item.product.imageAlt}
                        fallbackIcon={item.product.fallbackIcon}
                        darkFallback={isVault}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-label-sm text-[10px] uppercase font-bold ${
                            isVault ? 'text-tertiary' : 'text-primary'
                          }`}
                        >
                          {isVault ? item.product.brand : 'Ofertas Ontario'}
                        </span>
                        <button
                          type="button"
                          aria-label={`Eliminar ${item.product.title}`}
                          onClick={() =>
                            onRemoveItem(item.productId, item.selectedVariant)
                          }
                          className="text-outline hover:text-error cursor-pointer"
                        >
                          <MaterialIcon
                            name="delete_outline"
                            className="text-[18px]"
                          />
                        </button>
                      </div>

                      <p className="font-label-lg text-label-lg font-bold text-on-surface truncate">
                        {item.product.title}
                      </p>

                      {item.selectedVariant && (
                        <p className="font-body-sm text-body-sm text-outline truncate">
                          {item.selectedVariant}
                        </p>
                      )}

                      <div className="flex items-center justify-between mt-2">
                        <span
                          className={`font-label-lg font-bold tabular-nums ${
                            isVault
                              ? 'font-serif text-tertiary'
                              : 'text-primary'
                          }`}
                        >
                          $
                          {(item.product.price * item.quantity).toLocaleString(
                            'en-US',
                            {
                              minimumFractionDigits: isVault ? 0 : 2,
                              maximumFractionDigits: 2,
                            }
                          )}
                        </span>

                        <div className="inline-flex items-center gap-1 bg-surface-container-lowest rounded-full p-0.5 shadow-xs">
                          <button
                            type="button"
                            aria-label={`Disminuir cantidad de ${item.product.title}`}
                            onClick={() =>
                              onUpdateQty(
                                item.productId,
                                item.selectedVariant,
                                -1
                              )
                            }
                            className="w-7 h-7 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface cursor-pointer"
                          >
                            <MaterialIcon name="remove" className="text-[16px]" />
                          </button>
                          <span className="w-6 text-center font-label-md tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label={`Aumentar cantidad de ${item.product.title}`}
                            onClick={() =>
                              onUpdateQty(
                                item.productId,
                                item.selectedVariant,
                                1
                              )
                            }
                            className="w-7 h-7 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface cursor-pointer"
                          >
                            <MaterialIcon name="add" className="text-[16px]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Cupón de Descuento */}
              <div className="mt-2 p-4 rounded-2xl bg-surface-container-low flex flex-col gap-2.5">
                <span className="font-label-sm uppercase text-outline">
                  Código promocional (ej. ONTARIO10, ENVIOGRATIS)
                </span>
                {appliedCoupon ? (
                  <div className="flex items-center justify-between bg-surface-container-lowest px-3.5 py-2.5 rounded-xl">
                    <div>
                      <span className="font-label-md text-primary font-bold block">
                        {appliedCoupon.code} aplicado
                      </span>
                      <span className="font-body-sm text-on-surface-variant">
                        {appliedCoupon.description}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplyCoupon(null)}
                      className="text-body-sm text-outline hover:text-error font-semibold cursor-pointer"
                    >
                      Quitar
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleApplyCouponSubmit}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      aria-label="Código de cupón"
                      value={couponInput}
                      onChange={(e) => {
                        setCouponInput(e.target.value);
                        if (couponError) setCouponError(null);
                      }}
                      placeholder="Escribe ONTARIO10..."
                      className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-surface-container-lowest text-on-surface font-body-sm uppercase focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-inverse-surface text-inverse-on-surface font-label-sm uppercase font-bold cursor-pointer shrink-0"
                    >
                      Aplicar
                    </button>
                  </form>
                )}
                {couponError && (
                  <p role="alert" className="font-body-sm text-error">
                    {couponError}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <form
              id="checkout-form"
              onSubmit={handleConfirmCheckout}
              noValidate
              className="flex flex-col gap-4"
            >
              <div>
                <label
                  htmlFor="checkout-name"
                  className="font-label-sm uppercase text-outline block mb-1.5"
                >
                  Nombre completo
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {formErrors.customerName && (
                  <p role="alert" className="font-body-sm text-error mt-1">
                    {formErrors.customerName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="font-label-sm uppercase text-outline block mb-1.5"
                >
                  Teléfono / WhatsApp (10 dígitos)
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {formErrors.phone && (
                  <p role="alert" className="font-body-sm text-error mt-1">
                    {formErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="checkout-address"
                  className="font-label-sm uppercase text-outline block mb-1.5"
                >
                  Dirección de entrega
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low text-on-surface font-body-md focus:outline-none focus:ring-2 focus:ring-primary"
                />
                {formErrors.shippingAddress && (
                  <p role="alert" className="font-body-sm text-error mt-1">
                    {formErrors.shippingAddress}
                  </p>
                )}
              </div>

              <div>
                <span className="font-label-sm uppercase text-outline block mb-2">
                  Método de pago
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'card', label: 'Tarjeta', icon: 'credit_card' },
                    { id: 'spei', label: 'SPEI', icon: 'account_balance' },
                    { id: 'cod', label: 'Al recibir', icon: 'local_shipping' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setPaymentMethod(opt.id as 'card' | 'spei' | 'cod')
                      }
                      className={`p-3 rounded-xl flex flex-col items-center gap-1 font-label-sm transition-colors cursor-pointer ${
                        paymentMethod === opt.id
                          ? 'bg-inverse-surface text-secondary-fixed'
                          : 'bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      <MaterialIcon name={opt.icon} className="text-[20px]" />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </form>
          )}
        </div>

        {/* Pie del Cajón */}
        {detailedItems.length > 0 && step !== 'confirmed' && (
          <div className="p-6 border-t border-surface-container bg-surface-container-low flex flex-col gap-3">
            <div className="flex justify-between font-body-md text-on-surface-variant tabular-nums">
              <span>Subtotal</span>
              <span>
                $
                {totals.subtotal.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between font-body-md text-primary font-semibold tabular-nums">
                <span>Descuento ({appliedCoupon?.code})</span>
                <span>-${totals.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-body-md text-on-surface-variant tabular-nums">
              <span>Envío asegurado</span>
              <span>
                {totals.shipping === 0
                  ? 'Gratis'
                  : `$${totals.shipping.toFixed(2)}`}
              </span>
            </div>
            <div className="flex justify-between font-headline-md text-headline-md text-on-surface pt-2 border-t border-surface-container tabular-nums">
              <span>Total</span>
              <span>
                $
                {totals.total.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>

            {step === 'bag' ? (
              <div className="flex flex-col gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setStep('checkout')}
                  className="w-full py-3.5 px-6 rounded-xl bg-primary text-on-primary font-label-md text-label-md uppercase font-bold shadow hover:bg-primary-container active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Tramitar Pedido</span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </button>
                <a
                  href={whatsappOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-surface-container-high text-on-surface font-label-sm uppercase font-bold flex items-center justify-center gap-2 hover:bg-surface-container-highest transition-colors"
                >
                  <MaterialIcon name="chat" className="text-[16px] text-primary" />
                  <span>Pedir por WhatsApp ({OWNER_WHATSAPP_DISPLAY})</span>
                </a>
              </div>
            ) : (
              <div className="flex gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3.5 rounded-xl bg-surface-container-high text-on-surface font-label-md text-label-md uppercase cursor-pointer"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  className="flex-1 py-3.5 px-5 rounded-xl bg-inverse-surface text-secondary-fixed font-label-md text-label-md uppercase font-bold shadow hover:opacity-95 active:scale-95 transition-all cursor-pointer"
                >
                  Confirmar y Pagar
                </button>
              </div>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
