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
  formatMXN,
  validateCheckoutForm,
} from '../utils/commerce';
import { extractOrderItemSku, generateOrderPdf } from '../utils/pdfReceipt';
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
  const [step, setStep] = useState<'bag' | 'pdf-ready'>('bag');
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [lastOrder, setLastOrder] = useState<OrderRecord | null>(null);
  const [lastWhatsAppUrl, setLastWhatsAppUrl] = useState<string>('');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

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

  const handleGeneratePdfAndWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (detailedItems.length === 0 || isGeneratingPdf) return;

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
    setIsGeneratingPdf(true);

    const orderId = `ONT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowFormatted = new Date().toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const newOrder: OrderRecord = {
      id: orderId,
      date: nowFormatted,
      customerName: customerName.trim(),
      customerPhone: phone.trim(),
      shippingAddress: shippingAddress.trim(),
      items: detailedItems.map((i) => ({
        productId: i.product.id,
        sku:
          i.product.passport?.serial ??
          extractOrderItemSku({
            productId: i.product.id,
            title: i.product.title,
          }),
        title: i.product.title,
        brand: i.product.brand,
        description: i.product.description,
        image: i.product.image,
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
      pdfFilename: `Pedido-Importaciones-Ontario-${orderId}.pdf`,
    };

    try {
      // Generar y descargar el PDF con fotos y descripciones inmediatamente
      await generateOrderPdf(newOrder);

      // Preparar mensaje de WhatsApp directo al Agente de ventas (4651151163)
      const waMessage = buildWhatsAppOrderMessage(detailedItems, totals, {
        orderId: newOrder.id,
        customerName: newOrder.customerName,
        customerPhone: newOrder.customerPhone,
        shippingAddress: newOrder.shippingAddress,
        couponCode: newOrder.couponCode,
      });
      const waUrl = buildOwnerWhatsAppLink(waMessage);

      setLastOrder(newOrder);
      setLastWhatsAppUrl(waUrl);
      onCompleteOrder(newOrder);
      setStep('pdf-ready');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleClose = () => {
    if (step === 'pdf-ready') {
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
              name={step === 'pdf-ready' ? 'picture_as_pdf' : 'shopping_bag'}
              className="text-primary text-[22px]"
            />
            <h2 className="font-headline-md text-headline-md text-on-surface">
              {step === 'pdf-ready'
                ? 'PDF Listo para WhatsApp'
                : 'Tu Bolsa Ontario'}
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
                  <span>¡Tienes envío asegurado gratis a todo México!</span>
                </span>
              ) : (
                <span className="text-on-surface-variant tabular-nums">
                  Te faltan{' '}
                  <strong className="text-primary">
                    {formatMXN(totals.freeShippingRemaining)}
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
          {step === 'pdf-ready' && lastOrder ? (
            <div className="flex flex-col items-center text-center gap-4 py-4">
              <div className="w-16 h-16 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shadow">
                <MaterialIcon name="picture_as_pdf" className="text-[32px]" />
              </div>
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-tertiary">
                Nota PDF Descargada · Importaciones Ontario
              </span>
              <h3 className="font-headline-lg text-headline-lg text-on-surface">
                Folio #{lastOrder.id}
              </h3>
              <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
                Tu archivo{' '}
                <strong className="text-on-surface break-all">
                  {lastOrder.pdfFilename}
                </strong>{' '}
                se descargó en tu dispositivo. Ahora abre WhatsApp y envíalo al
                Agente de ventas ({OWNER_WHATSAPP_DISPLAY}) para confirmar
                existencias y envío.
              </p>

              {/* Resumen del pedido en MXN */}
              <div className="w-full bg-surface-container-low rounded-2xl p-4 text-left flex flex-col gap-2.5 mt-1">
                <div className="text-body-sm text-on-surface-variant pb-2 border-b border-surface-container">
                  <p className="font-semibold text-on-surface">
                    {lastOrder.customerName}
                  </p>
                  <p>{lastOrder.customerPhone}</p>
                  <p className="truncate">{lastOrder.shippingAddress}</p>
                </div>

                {lastOrder.items.map((line, i) => (
                  <div
                    key={`${line.productId}-${i}`}
                    className="flex items-center justify-between text-body-sm gap-2"
                  >
                    <span className="text-on-surface font-medium">
                      {line.quantity} × {line.title}
                      {line.variant ? ` (${line.variant})` : ''}
                    </span>
                    <span className="font-bold tabular-nums shrink-0">
                      {formatMXN(line.price * line.quantity)}
                    </span>
                  </div>
                ))}

                {lastOrder.discount > 0 && (
                  <div className="flex justify-between text-body-sm text-primary tabular-nums">
                    <span>Cupón {lastOrder.couponCode}</span>
                    <span>-{formatMXN(lastOrder.discount)}</span>
                  </div>
                )}

                <div className="flex justify-between text-body-sm text-on-surface-variant tabular-nums">
                  <span>Envío</span>
                  <span>
                    {lastOrder.shipping === 0
                      ? 'Gratis'
                      : formatMXN(lastOrder.shipping)}
                  </span>
                </div>

                <div className="pt-2 border-t border-surface-container flex justify-between font-label-lg text-on-surface tabular-nums">
                  <span>Total MXN</span>
                  <span className="text-primary font-bold">
                    {formatMXN(lastOrder.total)}
                  </span>
                </div>
              </div>

              <div className="w-full flex flex-col gap-2.5 mt-2">
                <a
                  href={lastWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 px-5 rounded-xl bg-primary text-on-primary font-label-md text-label-md uppercase font-bold shadow hover:bg-primary-container transition-all flex items-center justify-center gap-2"
                >
                  <MaterialIcon name="chat" className="text-[20px]" />
                  <span>Enviar por WhatsApp ({OWNER_WHATSAPP_DISPLAY})</span>
                </a>

                <button
                  type="button"
                  disabled={isGeneratingPdf}
                  onClick={async () => {
                    setIsGeneratingPdf(true);
                    try {
                      await generateOrderPdf(lastOrder);
                    } finally {
                      setIsGeneratingPdf(false);
                    }
                  }}
                  className="w-full py-3 px-4 rounded-xl bg-surface-container-high text-on-surface font-label-sm uppercase font-bold flex items-center justify-center gap-2 hover:bg-surface-container-highest transition-colors cursor-pointer disabled:opacity-60"
                >
                  <MaterialIcon name="download" className="text-[18px]" />
                  <span>
                    {isGeneratingPdf
                      ? 'Generando PDF...'
                      : 'Volver a descargar PDF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full py-2.5 rounded-xl text-on-surface-variant hover:text-on-surface font-label-sm uppercase font-semibold cursor-pointer"
                >
                  Seguir comprando
                </button>
              </div>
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
                Agrega ropa y calzado de Importaciones Ontario para generar tu
                pedido en PDF y enviarlo por WhatsApp.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Artículos en la bolsa */}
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
                          {isVault ? item.product.brand : item.product.category}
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
                          className={`font-label-md font-bold tabular-nums ${
                            isVault
                              ? 'font-serif text-tertiary'
                              : 'text-primary'
                          }`}
                        >
                          {formatMXN(item.product.price * item.quantity)}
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
              <div className="p-4 rounded-2xl bg-surface-container-low flex flex-col gap-2.5">
                <span className="font-label-sm uppercase text-outline">
                  Código promocional (ONTARIO10, ENVIOGRATIS)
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

              {/* Datos para la nota PDF y envío por WhatsApp */}
              <form
                id="whatsapp-pdf-order-form"
                onSubmit={handleGeneratePdfAndWhatsApp}
                noValidate
                className="p-4 rounded-2xl bg-surface-container-low flex flex-col gap-3"
              >
                <div className="flex items-center gap-2">
                  <MaterialIcon
                    name="description"
                    className="text-primary text-[18px]"
                  />
                  <span className="font-label-sm uppercase text-on-surface font-bold">
                    Datos para tu nota PDF (WhatsApp {OWNER_WHATSAPP_DISPLAY})
                  </span>
                </div>

                <div>
                  <label
                    htmlFor="wa-order-name"
                    className="font-label-sm uppercase text-outline block mb-1"
                  >
                    Nombre completo
                  </label>
                  <input
                    id="wa-order-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (formErrors.customerName) {
                        setFormErrors((prev) => ({ ...prev, customerName: '' }));
                      }
                    }}
                    placeholder="Ej. Camila Mendoza"
                    className="w-full px-3.5 py-2 rounded-xl bg-surface-container-lowest text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {formErrors.customerName && (
                    <p role="alert" className="font-body-sm text-error mt-1">
                      {formErrors.customerName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="wa-order-phone"
                    className="font-label-sm uppercase text-outline block mb-1"
                  >
                    Tu WhatsApp / Teléfono (10 dígitos)
                  </label>
                  <input
                    id="wa-order-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (formErrors.phone) {
                        setFormErrors((prev) => ({ ...prev, phone: '' }));
                      }
                    }}
                    placeholder="Ej. 4651234567"
                    className="w-full px-3.5 py-2 rounded-xl bg-surface-container-lowest text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {formErrors.phone && (
                    <p role="alert" className="font-body-sm text-error mt-1">
                      {formErrors.phone}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="wa-order-address"
                    className="font-label-sm uppercase text-outline block mb-1"
                  >
                    Dirección / Ciudad de entrega
                  </label>
                  <input
                    id="wa-order-address"
                    type="text"
                    value={shippingAddress}
                    onChange={(e) => {
                      setShippingAddress(e.target.value);
                      if (formErrors.shippingAddress) {
                        setFormErrors((prev) => ({
                          ...prev,
                          shippingAddress: '',
                        }));
                      }
                    }}
                    placeholder="Ej. Av. Universidad 412, Aguascalientes"
                    className="w-full px-3.5 py-2 rounded-xl bg-surface-container-lowest text-on-surface font-body-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  {formErrors.shippingAddress && (
                    <p role="alert" className="font-body-sm text-error mt-1">
                      {formErrors.shippingAddress}
                    </p>
                  )}
                </div>
              </form>
            </div>
          )}
        </div>

        {/* Pie del Cajón: SOLO botón de WhatsApp + PDF (sin Tramitar Pedido) */}
        {detailedItems.length > 0 && step === 'bag' && (
          <div className="p-6 border-t border-surface-container bg-surface-container-low flex flex-col gap-2.5">
            <div className="flex justify-between font-body-sm text-on-surface-variant tabular-nums">
              <span>Subtotal</span>
              <span>{formatMXN(totals.subtotal)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between font-body-sm text-primary font-semibold tabular-nums">
                <span>Descuento ({appliedCoupon?.code})</span>
                <span>-{formatMXN(totals.discount)}</span>
              </div>
            )}
            <div className="flex justify-between font-body-sm text-on-surface-variant tabular-nums">
              <span>Envío asegurado</span>
              <span>
                {totals.shipping === 0
                  ? 'Gratis'
                  : formatMXN(totals.shipping)}
              </span>
            </div>
            <div className="flex justify-between font-headline-md text-headline-md text-on-surface pt-2 border-t border-surface-container tabular-nums">
              <span>Total</span>
              <span className="text-primary">{formatMXN(totals.total)}</span>
            </div>

            <button
              type="submit"
              form="whatsapp-pdf-order-form"
              disabled={isGeneratingPdf}
              className="w-full mt-1 py-3.5 px-5 rounded-xl bg-primary text-on-primary font-label-md text-label-md uppercase font-bold shadow hover:bg-primary-container active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              <MaterialIcon
                name={isGeneratingPdf ? 'hourglass_top' : 'chat'}
                className="text-[19px]"
              />
              <span>
                {isGeneratingPdf
                  ? 'Preparando PDF con fotos...'
                  : 'Generar PDF y Pedir por WhatsApp'}
              </span>
            </button>
            <p className="text-center font-body-sm text-body-sm text-outline">
              Se descarga tu pedido en PDF para enviarlo al{' '}
              <strong>{OWNER_WHATSAPP_DISPLAY}</strong>
            </p>
          </div>
        )}
      </aside>
    </div>
  );
};
