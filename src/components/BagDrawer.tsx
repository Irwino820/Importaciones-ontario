import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CartItem,
  CouponDefinition,
  OrderRecord,
  Product,
  StoreSettings,
} from '../types/duality';
import {
  buildWhatsAppOrderMessage,
  calculateCartTotals,
  findCoupon,
  formatMXN,
  validateCheckoutForm,
} from '../utils/commerce';
import { extractOrderItemSku, generateOrderPdf } from '../utils/pdfReceipt';
import { buildOwnerWhatsAppLink } from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';
import { SafeImage } from './SafeImage';

interface BagDrawerProps {
  open: boolean;
  onClose: () => void;
  cart: CartItem[];
  products: Product[];
  settings: StoreSettings;
  coupons: CouponDefinition[];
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
  settings,
  coupons,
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
        appliedCoupon,
        settings.globalQuantityPromo
      ),
    [detailedItems, products, appliedCoupon, settings.globalQuantityPromo]
  );

  const qtyByProductId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of detailedItems) {
      map.set(item.productId, (map.get(item.productId) ?? 0) + item.quantity);
    }
    return map;
  }, [detailedItems]);

  const handleClose = () => {
    if (step === 'pdf-ready') {
      setStep('bag');
    }
    onClose();
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, step]);

  const availableCoupons = useMemo(
    () =>
      coupons.filter(
        (c) => c.active !== false && (!c.requiresVault || hasVaultAccess)
      ),
    [coupons, hasVaultAccess]
  );

  const handleApplyCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { coupon, error } = findCoupon(
      couponInput,
      hasVaultAccess,
      availableCoupons
    );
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

    const reportedOrderGift = new Set<string>();
    const newOrder: OrderRecord = {
      id: orderId,
      date: nowFormatted,
      customerName: customerName.trim(),
      shippingAddress: shippingAddress.trim(),
      items: detailedItems.map((i) => {
        const benefit = totals.productBenefits[i.product.id];
        const effectivePrice = benefit?.effectiveUnitPrice ?? i.product.price;
        let lineGiftQty: number | undefined;
        if (
          benefit &&
          benefit.giftQty > 0 &&
          !reportedOrderGift.has(i.product.id)
        ) {
          reportedOrderGift.add(i.product.id);
          lineGiftQty = benefit.giftQty;
        }
        return {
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
          price: effectivePrice,
          regularPrice:
            benefit?.activeTier && effectivePrice < i.product.price
              ? i.product.price
              : undefined,
          giftQty: lineGiftQty,
          quantity: i.quantity,
          variant: i.selectedVariant,
        };
      }),
      subtotal: totals.subtotal,
      quantityDiscount:
        totals.quantityDiscount > 0 ? totals.quantityDiscount : undefined,
      globalGiftQty:
        totals.globalGiftCount > 0 ? totals.globalGiftCount : undefined,
      discount: totals.discount,
      shipping: totals.shipping,
      total: totals.total,
      couponCode: appliedCoupon?.code,
      pdfFilename: `Pedido-Importaciones-Ontario-${orderId}.pdf`,
    };

    try {
      await generateOrderPdf(newOrder, settings.whatsappDisplay);

      const waMessage = buildWhatsAppOrderMessage(detailedItems, totals, {
        orderId: newOrder.id,
        customerName: newOrder.customerName,
        shippingAddress: newOrder.shippingAddress,
        couponCode: newOrder.couponCode,
      });
      const waUrl = buildOwnerWhatsAppLink(waMessage, settings.whatsappE164);

      setLastOrder(newOrder);
      setLastWhatsAppUrl(waUrl);
      onCompleteOrder(newOrder);
      setStep('pdf-ready');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Bolsa de compras Importaciones Ontario"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={handleClose}
            className="fixed inset-0 bg-obsidian/60 backdrop-blur-sm"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md bg-surface h-[100dvh] flex flex-col shadow-2xl border-l border-on-surface/[0.08]"
          >
            {/* Encabezado */}
            <div className="px-6 py-5 border-b border-on-surface/[0.07] flex items-center justify-between bg-surface-container-lowest">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-obsidian text-secondary-fixed flex items-center justify-center">
                  <MaterialIcon
                    name={
                      step === 'pdf-ready' ? 'picture_as_pdf' : 'shopping_bag'
                    }
                    className="text-[18px]"
                  />
                </span>
                <div>
                  <h2 className="font-serif text-[20px] leading-tight text-on-surface font-bold">
                    {step === 'pdf-ready'
                      ? 'PDF Listo para WhatsApp'
                      : 'Tu Bolsa Ontario'}
                  </h2>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                    {step === 'pdf-ready'
                      ? 'Folio generado'
                      : `${totals.itemCount} artículo${totals.itemCount === 1 ? '' : 's'} en bolsa`}
                  </span>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar bolsa"
                onClick={handleClose}
                className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer transition-colors"
              >
                <MaterialIcon name="close" className="text-[19px]" />
              </button>
            </div>

            {/* Contenido */}
            <div className="flex-1 overflow-y-auto p-6">
              {step === 'pdf-ready' && lastOrder ? (
                <div className="flex flex-col items-center text-center gap-4 py-4">
                  <div className="w-16 h-16 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shadow-md">
                    <MaterialIcon
                      name="picture_as_pdf"
                      className="text-[30px]"
                    />
                  </div>
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-tertiary">
                    Nota PDF Descargada · Importaciones Ontario
                  </span>
                  <h3 className="font-serif text-[26px] text-on-surface font-bold">
                    Folio #{lastOrder.id}
                  </h3>
                  <p className="font-body-md text-on-surface-variant leading-relaxed">
                    Tu archivo{' '}
                    <strong className="text-on-surface break-all font-mono text-[12px]">
                      {lastOrder.pdfFilename}
                    </strong>{' '}
                    se descargó en tu dispositivo. Ahora abre WhatsApp y envíalo
                    al Agente de ventas ({settings.whatsappDisplay}) para
                    confirmar existencias y envío.
                  </p>

                  {/* Resumen del pedido en MXN */}
                  <div className="w-full bg-surface-container-lowest ring-1 ring-on-surface/[0.08] rounded-2xl p-4 text-left flex flex-col gap-2.5 mt-1">
                    <div className="text-body-sm text-on-surface-variant pb-2.5 border-b border-on-surface/[0.07]">
                      <p className="font-semibold text-on-surface">
                        {lastOrder.customerName}
                      </p>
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
                          {line.giftQty ? (
                            <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 font-mono text-[10px] font-bold">
                              +{line.giftQty} regalo
                            </span>
                          ) : null}
                        </span>
                        <span className="font-mono font-semibold tabular-nums shrink-0">
                          {formatMXN(line.price * line.quantity)}
                        </span>
                      </div>
                    ))}

                    {(lastOrder.quantityDiscount ?? 0) > 0 && (
                      <div className="flex justify-between text-body-sm text-emerald-700 font-medium tabular-nums">
                        <span>Descuento por volumen</span>
                        <span className="font-mono">
                          -{formatMXN(lastOrder.quantityDiscount ?? 0)}
                        </span>
                      </div>
                    )}

                    {(lastOrder.globalGiftQty ?? 0) > 0 && (
                      <div className="flex justify-between text-body-sm text-emerald-700 font-medium tabular-nums">
                        <span>Regalo surtido por volumen</span>
                        <span className="font-mono font-bold">
                          +{lastOrder.globalGiftQty} pza
                          {lastOrder.globalGiftQty === 1 ? '' : 's'} gratis
                        </span>
                      </div>
                    )}

                    {lastOrder.discount > 0 && (
                      <div className="flex justify-between text-body-sm text-primary tabular-nums">
                        <span>Cupón {lastOrder.couponCode}</span>
                        <span className="font-mono">
                          -{formatMXN(lastOrder.discount)}
                        </span>
                      </div>
                    )}

                    <div className="pt-2.5 border-t border-on-surface/[0.07] flex justify-between font-label-lg text-on-surface tabular-nums">
                      <span>Total MXN</span>
                      <span className="font-mono text-primary font-bold">
                        {formatMXN(lastOrder.total)}
                      </span>
                    </div>
                  </div>

                  <div className="w-full flex flex-col gap-2.5 mt-2">
                    <a
                      href={lastWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3.5 px-5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md transition-editorial flex items-center justify-center gap-2"
                    >
                      <MaterialIcon name="chat" className="text-[19px]" />
                      <span>Enviar por WhatsApp ({settings.whatsappDisplay})</span>
                    </a>

                    <button
                      type="button"
                      disabled={isGeneratingPdf}
                      onClick={async () => {
                        setIsGeneratingPdf(true);
                        try {
                          await generateOrderPdf(
                            lastOrder,
                            settings.whatsappDisplay
                          );
                        } finally {
                          setIsGeneratingPdf(false);
                        }
                      }}
                      className="w-full py-3 px-4 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-label-sm uppercase font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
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
                      className="w-full py-2.5 rounded-full text-on-surface-variant hover:text-on-surface font-label-sm uppercase font-semibold cursor-pointer"
                    >
                      Seguir comprando
                    </button>
                  </div>
                </div>
              ) : detailedItems.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-12">
                  <span className="w-16 h-16 rounded-2xl bg-surface-container-low flex items-center justify-center text-outline/70">
                    <MaterialIcon name="shopping_bag" className="text-[34px]" />
                  </span>
                  <h3 className="font-serif text-[22px] text-on-surface font-bold">
                    Tu bolsa está vacía
                  </h3>
                  <p className="font-body-md text-on-surface-variant max-w-xs">
                    Agrega ropa y calzado de Importaciones Ontario para generar
                    tu pedido en PDF y enviarlo por WhatsApp.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {/* Banner de Promoción Global por Cantidad (Piezas Surtidas) */}
                  {settings.globalQuantityPromo?.enabled && (
                    <div
                      className={`p-3.5 rounded-2xl ring-1 flex items-start gap-2.5 ${
                        totals.activeGlobalTier || totals.globalGiftCount > 0
                          ? 'bg-emerald-500/[0.09] ring-emerald-600/25 text-emerald-900'
                          : 'bg-secondary-fixed/25 ring-tertiary/20 text-on-surface'
                      }`}
                    >
                      <MaterialIcon
                        name={
                          settings.globalQuantityPromo.mode === 'gift'
                            ? 'redeem'
                            : 'sell'
                        }
                        className={`text-[19px] shrink-0 mt-0.5 ${
                          totals.activeGlobalTier || totals.globalGiftCount > 0
                            ? 'text-emerald-700'
                            : 'text-primary'
                        }`}
                      />
                      <div className="text-[12.5px] leading-snug">
                        {settings.globalQuantityPromo.mode === 'tiered' ? (
                          <>
                            {totals.activeGlobalTier ? (
                              <p className="font-semibold">
                                ¡Mayoreo surtido activo! -{totals.activeGlobalTier.discountPercent}% en tu bolsa ({totals.itemCount} pzas)
                              </p>
                            ) : (
                              <p className="font-semibold">
                                Promoción por volumen en piezas surtidas
                              </p>
                            )}
                            {totals.nextGlobalTier && (
                              <p className="opacity-85 mt-0.5">
                                Agrega{' '}
                                <strong className="font-mono">
                                  {totals.nextGlobalTier.minQty - totals.itemCount}
                                </strong>{' '}
                                pieza
                                {totals.nextGlobalTier.minQty - totals.itemCount === 1
                                  ? ''
                                  : 's'}{' '}
                                más para desbloquear{' '}
                                <strong className="font-mono">
                                  -{totals.nextGlobalTier.discountPercent}%
                                </strong>
                                .
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            {totals.globalGiftCount > 0 ? (
                              <p className="font-semibold">
                                ¡Ganaste +{totals.globalGiftCount} pieza
                                {totals.globalGiftCount === 1 ? '' : 's'} surtida
                                {totals.globalGiftCount === 1 ? '' : 's'} DE REGALO!
                              </p>
                            ) : (
                              <p className="font-semibold">
                                Pieza de regalo por compra surtida
                              </p>
                            )}
                            {totals.remainingForGlobalGift &&
                              settings.globalQuantityPromo.freeQty && (
                                <p className="opacity-85 mt-0.5">
                                  Agrega{' '}
                                  <strong className="font-mono">
                                    {totals.remainingForGlobalGift}
                                  </strong>{' '}
                                  pieza
                                  {totals.remainingForGlobalGift === 1 ? '' : 's'}{' '}
                                  más para llevarte{' '}
                                  <strong className="font-mono">
                                    +{settings.globalQuantityPromo.freeQty} de regalo
                                  </strong>
                                  .
                                </p>
                              )}
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Artículos en la bolsa */}
                  {(() => {
                    const shownProductBadge = new Set<string>();
                    return detailedItems.map((item) => {
                      const isVault = item.product.universe === 'vault';
                      const benefit = totals.productBenefits[item.productId];
                      const effectiveUnit =
                        benefit?.effectiveUnitPrice ?? item.product.price;
                      const hasTierActive = Boolean(
                        benefit?.activeTier && effectiveUnit < item.product.price
                      );
                      const totalProdQty =
                        qtyByProductId.get(item.productId) ?? item.quantity;
                      const isFirstLineForProduct = !shownProductBadge.has(
                        item.productId
                      );
                      shownProductBadge.add(item.productId);

                      return (
                        <div
                          key={`${item.productId}-${item.selectedVariant ?? 'default'}`}
                          className="bg-surface-container-lowest ring-1 ring-on-surface/[0.07] rounded-2xl p-3.5 flex gap-3.5 items-center"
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
                                className={`font-mono text-[10px] uppercase font-semibold ${
                                  isVault ? 'text-tertiary' : 'text-primary'
                                }`}
                              >
                                {isVault
                                  ? item.product.brand
                                  : item.product.category}
                              </span>
                              <button
                                type="button"
                                aria-label={`Eliminar ${item.product.title}`}
                                onClick={() =>
                                  onRemoveItem(
                                    item.productId,
                                    item.selectedVariant
                                  )
                                }
                                className="text-outline hover:text-error cursor-pointer transition-colors"
                              >
                                <MaterialIcon
                                  name="delete_outline"
                                  className="text-[18px]"
                                />
                              </button>
                            </div>

                            <p className="font-label-lg font-bold text-on-surface truncate">
                              {item.product.title}
                            </p>

                            {item.selectedVariant && (
                              <p className="font-body-sm text-outline truncate">
                                {item.selectedVariant}
                              </p>
                            )}

                            {/* Beneficio por cantidad de este artículo */}
                            {isFirstLineForProduct && benefit && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                {hasTierActive && benefit.activeTier && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-mono text-[10px] font-bold">
                                    <MaterialIcon
                                      name="sell"
                                      className="text-[12px]"
                                    />
                                    <span>
                                      {formatMXN(effectiveUnit)} c/u (
                                      {benefit.activeTier.minQty}+)
                                    </span>
                                  </span>
                                )}
                                {!hasTierActive && benefit.nextTier && (
                                  <span className="font-mono text-[10px] text-primary">
                                    +{benefit.nextTier.minQty - totalProdQty} pza
                                    {benefit.nextTier.minQty - totalProdQty === 1
                                      ? ''
                                      : 's'}{' '}
                                    → {formatMXN(benefit.nextTier.unitPrice)} c/u
                                  </span>
                                )}
                                {benefit.giftQty > 0 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 font-mono text-[10px] font-bold">
                                    <MaterialIcon
                                      name="redeem"
                                      className="text-[12px]"
                                    />
                                    <span>
                                      +{benefit.giftQty} DE REGALO
                                    </span>
                                  </span>
                                )}
                                {benefit.giftQty === 0 &&
                                  benefit.buyQty &&
                                  benefit.freeQty &&
                                  benefit.remainingForNextGift && (
                                    <span className="font-mono text-[10px] text-primary">
                                      +{benefit.remainingForNextGift} pza
                                      {benefit.remainingForNextGift === 1
                                        ? ''
                                        : 's'}{' '}
                                      → +{benefit.freeQty} gratis
                                    </span>
                                  )}
                              </div>
                            )}

                            <div className="flex items-center justify-between mt-2">
                              <div className="flex items-baseline gap-1.5 tabular-nums">
                                <span
                                  className={`font-mono text-[14px] font-bold ${
                                    isVault ? 'text-tertiary' : 'text-primary'
                                  }`}
                                >
                                  {formatMXN(effectiveUnit * item.quantity)}
                                </span>
                                {hasTierActive && (
                                  <span className="font-mono text-[11px] text-outline line-through">
                                    {formatMXN(
                                      item.product.price * item.quantity
                                    )}
                                  </span>
                                )}
                              </div>

                              <div className="inline-flex items-center gap-1 bg-surface-container-low rounded-full p-0.5 ring-1 ring-on-surface/[0.07]">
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
                                  className="w-7 h-7 rounded-full hover:bg-surface-container-lowest flex items-center justify-center text-on-surface cursor-pointer transition-colors"
                                >
                                  <MaterialIcon
                                    name="remove"
                                    className="text-[16px]"
                                  />
                                </button>
                                <span className="w-6 text-center font-mono text-[12px] font-semibold tabular-nums">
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
                                  className="w-7 h-7 rounded-full hover:bg-surface-container-lowest flex items-center justify-center text-on-surface cursor-pointer transition-colors"
                                >
                                  <MaterialIcon
                                    name="add"
                                    className="text-[16px]"
                                  />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    });
                  })()}

                  {/* Cupón de Descuento */}
                  {availableCoupons.length > 0 && (
                    <div className="p-4 rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.07] flex flex-col gap-2.5">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-outline">
                        Código promocional (
                        {availableCoupons.map((c) => c.code).join(', ')})
                      </span>
                      {appliedCoupon ? (
                        <div className="flex items-center justify-between bg-surface-container-low px-3.5 py-2.5 rounded-xl">
                          <div>
                            <span className="font-mono text-[12px] text-primary font-bold block">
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
                            placeholder={`Escribe ${availableCoupons[0].code}...`}
                            className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-surface-container-low ring-1 ring-on-surface/[0.08] text-on-surface font-mono text-[12px] uppercase focus:outline-none focus:ring-primary"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 rounded-full bg-obsidian hover:bg-primary text-inverse-on-surface font-label-sm uppercase font-bold cursor-pointer shrink-0 transition-colors"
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
                  )}

                  {/* Datos para la nota PDF y envío por WhatsApp */}
                  <form
                    id="whatsapp-pdf-order-form"
                    onSubmit={handleGeneratePdfAndWhatsApp}
                    noValidate
                    className="p-4 rounded-2xl bg-surface-container-lowest ring-1 ring-on-surface/[0.07] flex flex-col gap-3"
                  >
                    <div className="flex items-center gap-2">
                      <MaterialIcon
                        name="description"
                        className="text-primary text-[18px]"
                      />
                      <span className="font-mono text-[10.5px] uppercase tracking-wider text-on-surface font-semibold">
                        Datos para tu nota PDF (WhatsApp{' '}
                        {settings.whatsappDisplay})
                      </span>
                    </div>

                    <div>
                      <label
                        htmlFor="wa-order-name"
                        className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1"
                      >
                        Nombre completo
                      </label>
                      <input
                        id="wa-order-name"
                        type="text"
                        autoComplete="name"
                        required
                        aria-invalid={Boolean(formErrors.customerName)}
                        aria-describedby={
                          formErrors.customerName
                            ? 'wa-order-name-err'
                            : undefined
                        }
                        value={customerName}
                        onChange={(e) => {
                          setCustomerName(e.target.value);
                          if (formErrors.customerName) {
                            setFormErrors((prev) => ({
                              ...prev,
                              customerName: '',
                            }));
                          }
                        }}
                        placeholder="Ej. Camila Mendoza"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.08] text-on-surface font-body-sm focus:outline-none focus:ring-primary"
                      />
                      {formErrors.customerName && (
                        <p
                          id="wa-order-name-err"
                          role="alert"
                          className="font-body-sm text-error mt-1"
                        >
                          {formErrors.customerName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="wa-order-address"
                        className="font-mono text-[10px] uppercase tracking-wider text-outline block mb-1"
                      >
                        Dirección / Ciudad de entrega
                      </label>
                      <input
                        id="wa-order-address"
                        type="text"
                        autoComplete="street-address"
                        required
                        aria-invalid={Boolean(formErrors.shippingAddress)}
                        aria-describedby={
                          formErrors.shippingAddress
                            ? 'wa-order-address-err'
                            : undefined
                        }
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
                        className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low ring-1 ring-on-surface/[0.08] text-on-surface font-body-sm focus:outline-none focus:ring-primary"
                      />
                      {formErrors.shippingAddress && (
                        <p
                          id="wa-order-address-err"
                          role="alert"
                          className="font-body-sm text-error mt-1"
                        >
                          {formErrors.shippingAddress}
                        </p>
                      )}
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* Pie del Cajón: SOLO botón de WhatsApp + PDF */}
            {detailedItems.length > 0 && step === 'bag' && (
              <div className="p-6 border-t border-on-surface/[0.08] bg-surface-container-lowest flex flex-col gap-2">
                <div className="flex justify-between font-body-sm text-on-surface-variant tabular-nums">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatMXN(totals.subtotal)}</span>
                </div>
                {totals.tierSavings > 0 && (
                  <div className="flex justify-between font-body-sm text-emerald-700 font-semibold tabular-nums">
                    <span>Ahorro precio escalonado</span>
                    <span className="font-mono">
                      -{formatMXN(totals.tierSavings)}
                    </span>
                  </div>
                )}
                {totals.quantityDiscount > 0 && (
                  <div className="flex justify-between font-body-sm text-emerald-700 font-semibold tabular-nums">
                    <span>
                      Descuento por volumen
                      {totals.activeGlobalTier
                        ? ` (-${totals.activeGlobalTier.discountPercent}%)`
                        : ''}
                    </span>
                    <span className="font-mono">
                      -{formatMXN(totals.quantityDiscount)}
                    </span>
                  </div>
                )}
                {totals.totalGiftCount > 0 && (
                  <div className="flex justify-between font-body-sm text-emerald-700 font-semibold tabular-nums">
                    <span>Piezas de regalo incluidas</span>
                    <span className="font-mono">
                      +{totals.totalGiftCount} gratis
                    </span>
                  </div>
                )}
                {totals.discount > 0 && (
                  <div className="flex justify-between font-body-sm text-primary font-semibold tabular-nums">
                    <span>Descuento ({appliedCoupon?.code})</span>
                    <span className="font-mono">
                      -{formatMXN(totals.discount)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-baseline pt-2.5 mt-0.5 border-t border-on-surface/[0.07] tabular-nums">
                  <span className="font-label-lg text-on-surface font-bold">
                    Total MXN
                  </span>
                  <span className="font-mono text-[20px] font-bold text-primary">
                    {formatMXN(totals.total)}
                  </span>
                </div>

                <button
                  type="submit"
                  form="whatsapp-pdf-order-form"
                  disabled={isGeneratingPdf}
                  className="w-full mt-2 py-3.5 px-5 rounded-full bg-primary hover:bg-primary-container text-on-primary font-label-md uppercase font-bold shadow-md active:scale-[0.98] transition-editorial flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                >
                  <MaterialIcon
                    name={isGeneratingPdf ? 'hourglass_top' : 'chat'}
                    className="text-[18px]"
                  />
                  <span>
                    {isGeneratingPdf
                      ? 'Preparando PDF con fotos...'
                      : 'Generar PDF y Pedir por WhatsApp'}
                  </span>
                </button>
                <p className="text-center font-body-sm text-outline">
                  Se descarga tu pedido en PDF para enviarlo al{' '}
                  <strong className="font-mono text-on-surface">
                    {settings.whatsappDisplay}
                  </strong>
                </p>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
};
