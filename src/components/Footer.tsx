import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CouponDefinition,
  NavTab,
  StoreSettings,
  StorefrontStats,
  Universe,
} from '../types/duality';
import { formatMXN } from '../utils/commerce';
import { LOGO_PATH } from '../utils/seo';
import { buildOwnerWhatsAppLink } from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';

type PolicyKey = 'envios' | 'cambios' | 'como-pedir' | 'privacidad' | 'terminos';

interface FooterProps {
  hasVaultAccess: boolean;
  onSelectTab: (
    tab: NavTab,
    presetUniverse?: Universe | 'all',
    presetCategory?: string
  ) => void;
  onOpenBag?: () => void;
  onOpenQrScanner?: () => void;
  onCopyCoupon?: (code: string) => void;
  settings: StoreSettings;
  stats: StorefrontStats;
  coupons: CouponDefinition[];
}

export const Footer: React.FC<FooterProps> = ({
  hasVaultAccess,
  onSelectTab,
  onOpenBag,
  onOpenQrScanner,
  onCopyCoupon,
  settings,
  stats,
  coupons,
}) => {
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);

  const whatsappUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, me gustaría recibir información sobre ropa y calzado disponible.',
    settings.whatsappE164
  );

  const visibleCoupons = useMemo(
    () =>
      coupons.filter(
        (c) => c.active !== false && (hasVaultAccess || !c.requiresVault)
      ),
    [coupons, hasVaultAccess]
  );

  const trustPillars = useMemo(
    () => [
      {
        icon: 'local_shipping',
        eyebrow: 'Cobertura Nacional',
        title: 'Envío asegurado a todo México',
        detail: 'Despacho asegurado con guía rastreable enviada por WhatsApp.',
      },
      {
        icon: 'picture_as_pdf',
        eyebrow: 'Cotización Clara',
        title: 'Nota PDF con fotos y SKUs',
        detail: 'Genera tu pedido al instante listo para enviar por WhatsApp.',
      },
      {
        icon: 'verified',
        eyebrow: 'Importación Directa',
        title: 'Precios directos en MXN',
        detail:
          stats.footwearCount > 0 && stats.footwearMinPrice > 0
            ? `${stats.footwearCount} modelos de calzado desde ${formatMXN(stats.footwearMinPrice)}.`
            : 'Catálogo actualizado directo de importación en pesos mexicanos.',
      },
      {
        icon: 'support_agent',
        eyebrow: 'Trato Directo',
        title: `WhatsApp ${settings.whatsappDisplay}`,
        detail: 'Atención personalizada directa con tu agente de ventas.',
      },
    ],
    [stats.footwearCount, stats.footwearMinPrice, settings.whatsappDisplay]
  );

  const policyContent = useMemo<
    Record<
      PolicyKey,
      {
        eyebrow: string;
        title: string;
        points: { heading: string; body: string }[];
      }
    >
  >(
    () => ({
      envios: {
        eyebrow: 'Logística Nacional · México',
        title: 'Envíos y Condiciones de Mayoreo',
        points: [
          {
            heading: 'Cobertura a toda la República',
            body: 'Despachamos por paquetería asegurada a todo México con guía rastreable enviada directo a tu WhatsApp.',
          },
          {
            heading: 'Confirmación directa del envío',
            body: 'El costo y modalidad de paquetería se confirman directamente con tu agente al validar existencias de tu folio PDF.',
          },
          {
            heading: 'Mayoreo en calzado de importación',
            body:
              stats.footwearCount > 0 && stats.footwearMinPrice > 0
                ? `${stats.footwearCount} modelos disponibles desde ${formatMXN(stats.footwearMinPrice)} con pedido mínimo de ${settings.minWholesalePairs} pares surtidos.`
                : `Pedido mínimo de mayoreo en calzado: ${settings.minWholesalePairs} pares surtidos.`,
          },
        ],
      },
      cambios: {
        eyebrow: 'Respaldo Importaciones Ontario',
        title: 'Garantía de Calidad y Cambios',
        points: [
          {
            heading: 'Inspección previa al embarque',
            body: 'Cada par y prenda es revisado antes de empacarse para confirmar talla, SKU exacto, acabados y empaque íntegro.',
          },
          {
            heading: 'Confirmación en tiempo real',
            body: 'Antes de finalizar tu pago, el agente valida existencias y tallas exactas con base en el folio PDF que generas en la tienda.',
          },
          {
            heading: 'Soporte directo sin intermediarios',
            body: `Cualquier ajuste de talla o incidencia se atiende de forma personalizada vía WhatsApp en el ${settings.whatsappDisplay}.`,
          },
        ],
      },
      'como-pedir': {
        eyebrow: 'Guía Rápida',
        title: 'Cómo hacer tu pedido en PDF por WhatsApp',
        points: [
          {
            heading: 'Selecciona tus modelos y tallas',
            body: 'Explora el catálogo en pesos mexicanos (MXN), agrega tus tenis o prendas a la bolsa y aplica tu cupón si cuentas con uno.',
          },
          {
            heading: 'Descarga tu nota PDF con fotos',
            body: 'En tu bolsa captura tu nombre y ciudad de entrega. El sistema genera un PDF profesional con fotos, SKUs y total desglosado.',
          },
          {
            heading: 'Envía tu folio por WhatsApp',
            body: `Pulsa el botón de WhatsApp para enviar tu resumen y adjunta el PDF al ${settings.whatsappDisplay} para confirmar existencias y envío.`,
          },
        ],
      },
      privacidad: {
        eyebrow: 'Protección de Datos',
        title: 'Aviso de Privacidad',
        points: [
          {
            heading: 'Uso exclusivo para cotización y entrega',
            body: 'Los datos ingresados al generar tu nota PDF (nombre y dirección de entrega) se utilizan únicamente para preparar tu documento local y coordinar tu envío.',
          },
          {
            heading: 'Almacenamiento local en tu dispositivo',
            body: 'Tu bolsa de compras y artículos guardados se conservan en el navegador de tu propio dispositivo; no almacenamos datos bancarios en este sitio.',
          },
          {
            heading: 'Control total del usuario',
            body: 'Puedes solicitar actualización o eliminación de tu historial de pedidos en cualquier momento escribiendo a nuestro canal oficial de WhatsApp.',
          },
        ],
      },
      terminos: {
        eyebrow: 'Condiciones Comerciales',
        title: 'Términos de Servicio',
        points: [
          {
            heading: 'Precios en Pesos Mexicanos (MXN)',
            body: 'Todos los precios mostrados en Importaciones Ontario están expresados en MXN y se sincronizan directamente con nuestro inventario vigente.',
          },
          {
            heading: 'Disponibilidad sujeta a confirmación',
            body: 'La generación de una nota PDF no aparta inventario de forma automática; el apartado se confirma al recibir validación del agente de ventas.',
          },
          {
            heading: 'Cupones promocionales',
            body: 'Los cupones vigentes mostrados en la tienda aplican bajo las condiciones activas en tu bolsa antes de descargar la nota PDF.',
          },
        ],
      },
    }),
    [
      settings.whatsappDisplay,
      settings.minWholesalePairs,
      stats.footwearCount,
      stats.footwearMinPrice,
    ]
  );

  useEffect(() => {
    if (!activePolicy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePolicy(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePolicy]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <footer className="mt-20 sm:mt-28">
        {/* Banda Pre-Footer: Pilares de Confianza Arquitectónicos */}
        <div className="border-t border-on-surface/[0.08] bg-surface-container-low/80">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-10 sm:py-12">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x lg:divide-on-surface/[0.08]">
              {trustPillars.map((pillar) => (
                <div
                  key={pillar.eyebrow}
                  className="flex items-start gap-3.5 lg:px-6 first:lg:pl-0 last:lg:pr-0"
                >
                  <span className="w-10 h-10 rounded-xl bg-surface-container-lowest ring-1 ring-on-surface/[0.08] shadow-2xs flex items-center justify-center text-primary shrink-0">
                    <MaterialIcon name={pillar.icon} className="text-[20px]" />
                  </span>
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-outline block">
                      {pillar.eyebrow}
                    </span>
                    <p className="font-label-lg text-[14px] text-on-surface font-bold mt-0.5">
                      {pillar.title}
                    </p>
                    <p className="font-body-sm text-on-surface-variant mt-1">
                      {pillar.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Lienzo Principal Oscuro Editorial */}
        <div className="relative bg-obsidian text-inverse-on-surface overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-40 right-1/4 w-[480px] h-[480px] rounded-full bg-primary/[0.09] blur-[120px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-44 left-10 w-[420px] h-[420px] rounded-full bg-secondary-fixed/[0.05] blur-[110px]"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 md:px-8 pt-16 sm:pt-20 pb-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 pb-14 border-b border-white/[0.09]">
              {/* Columna 1: Marca + Tarjeta de Atención Directa WhatsApp */}
              <div className="lg:col-span-4 flex flex-col gap-6">
                <button
                  type="button"
                  onClick={() => onSelectTab('inicio')}
                  aria-label="Importaciones Ontario — Volver al inicio"
                  className="group inline-flex items-center gap-3.5 text-left w-fit cursor-pointer rounded-2xl"
                >
                  <span className="p-1 rounded-2xl bg-white/[0.06] ring-1 ring-white/[0.12] group-hover:ring-secondary-fixed/50 transition-editorial shrink-0">
                    <span className="w-12 h-12 rounded-[12px] bg-white overflow-hidden flex items-center justify-center">
                      <img
                        src={LOGO_PATH}
                        alt="Logo de Importaciones Ontario"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-center"
                      />
                    </span>
                  </span>
                  <span>
                    <span className="font-serif text-[22px] sm:text-[24px] leading-tight text-inverse-on-surface font-bold block tracking-[-0.02em]">
                      Importaciones Ontario
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-secondary-fixed/90 block mt-0.5">
                      Ropa Urbana &amp; Calzado · México
                    </span>
                  </span>
                </button>

                <p className="font-body-md text-surface-variant/75 max-w-md leading-relaxed">
                  Importación directa en pesos mexicanos (MXN) con catálogo
                  actualizado en vivo, pedidos descargables en PDF con
                  fotografías y atención personalizada en toda la República.
                </p>

                <div className="p-1.5 rounded-[22px] bg-white/[0.04] ring-1 ring-white/[0.09] max-w-md">
                  <div className="rounded-[16px] bg-obsidian-elevated/95 p-4 sm:p-5 flex flex-col gap-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-secondary-fixed flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          Agente de Ventas Activo
                        </span>
                        <p className="font-mono text-[17px] font-semibold text-inverse-on-surface mt-1 tracking-tight">
                          +52 {settings.whatsappDisplay}
                        </p>
                      </div>
                      <span className="font-mono text-[10px] text-surface-variant/65 text-right leading-snug">
                        Atención directa
                        <br />
                        Todo México
                      </span>
                    </div>

                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group w-full py-2.5 pl-5 pr-2 rounded-full bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-md uppercase tracking-wider flex items-center justify-between transition-editorial active:scale-[0.98]"
                    >
                      <span className="flex items-center gap-2">
                        <MaterialIcon name="chat" className="text-[17px]" />
                        <span>Cotizar por WhatsApp</span>
                      </span>
                      <span className="w-8 h-8 rounded-full bg-obsidian/15 flex items-center justify-center group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-300">
                        <MaterialIcon name="north_east" className="text-[16px]" />
                      </span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Columna 2: Catálogo & Navegación */}
              <div className="lg:col-span-3 flex flex-col gap-4">
                <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-secondary-fixed/90">
                  Catálogo
                </h2>
                <nav aria-label="Catálogo en pie de página">
                  <ul className="flex flex-col items-start gap-2.5 text-[14px] text-surface-variant/80">
                    <li>
                      <button
                        type="button"
                        onClick={() => onSelectTab('inicio')}
                        className="text-left hover:text-inverse-on-surface transition-colors cursor-pointer"
                      >
                        Inicio
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() =>
                          onSelectTab(
                            'explorar',
                            hasVaultAccess ? 'all' : 'floor',
                            'Todas'
                          )
                        }
                        className="text-left hover:text-inverse-on-surface transition-colors cursor-pointer"
                      >
                        Catálogo Completo
                      </button>
                    </li>
                    {stats.footwearCount > 0 && (
                      <li>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectTab(
                              'explorar',
                              'floor',
                              stats.footwearCategory
                            )
                          }
                          className="text-left hover:text-inverse-on-surface transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <span>
                            {stats.footwearMinPrice > 0
                              ? `Calzado desde ${formatMXN(stats.footwearMinPrice)}`
                              : 'Calzado'}
                          </span>
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-primary/25 text-primary-fixed tabular-nums shrink-0">
                            {stats.footwearCount}
                          </span>
                        </button>
                      </li>
                    )}
                    {stats.apparelCount > 0 && (
                      <li>
                        <button
                          type="button"
                          onClick={() =>
                            onSelectTab(
                              'explorar',
                              'floor',
                              stats.apparelCategory ?? 'Ropa'
                            )
                          }
                          className="text-left hover:text-inverse-on-surface transition-colors cursor-pointer"
                        >
                          Ropa Urbana
                        </button>
                      </li>
                    )}
                    {hasVaultAccess && (
                      <li>
                        <button
                          type="button"
                          onClick={() => onSelectTab('boutique')}
                          className="text-left text-secondary-fixed hover:text-secondary-fixed-dim font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <MaterialIcon name="diamond" className="text-[15px]" />
                          <span>El Vault (Lujo)</span>
                        </button>
                      </li>
                    )}
                  </ul>
                </nav>
              </div>

              {/* Columna 3: Compras & Herramientas */}
              <div className="lg:col-span-2 flex flex-col gap-4">
                <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-secondary-fixed/90">
                  Pedidos
                </h2>
                <ul className="flex flex-col gap-2.5 text-[14px] text-surface-variant/80">
                  {onOpenBag && (
                    <li>
                      <button
                        type="button"
                        onClick={onOpenBag}
                        className="hover:text-inverse-on-surface transition-colors cursor-pointer"
                      >
                        Abrir mi Bolsa
                      </button>
                    </li>
                  )}
                  {onOpenQrScanner && (
                    <li>
                      <button
                        type="button"
                        onClick={onOpenQrScanner}
                        className="hover:text-inverse-on-surface transition-colors cursor-pointer"
                      >
                        Buscar por SKU
                      </button>
                    </li>
                  )}
                  <li>
                    <button
                      type="button"
                      onClick={() => setActivePolicy('como-pedir')}
                      className="hover:text-inverse-on-surface transition-colors cursor-pointer"
                    >
                      Cómo pedir en PDF
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActivePolicy('envios')}
                      className="hover:text-inverse-on-surface transition-colors cursor-pointer"
                    >
                      Envíos y Mayoreo
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setActivePolicy('cambios')}
                      className="hover:text-inverse-on-surface transition-colors cursor-pointer"
                    >
                      Garantía de Calidad
                    </button>
                  </li>
                </ul>
              </div>

              {/* Columna 4: Cupones Activos & Legal */}
              <div className="lg:col-span-3 flex flex-col gap-5">
                {visibleCoupons.length > 0 && (
                  <div className="flex flex-col gap-3">
                    <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-secondary-fixed/90">
                      Cupones vigentes
                    </h2>
                    <p className="text-[12.5px] text-surface-variant/70">
                      Haz clic para copiar y aplicar directamente en tu bolsa:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {visibleCoupons.map((coupon) => (
                        <button
                          key={coupon.code}
                          type="button"
                          onClick={() => onCopyCoupon?.(coupon.code)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-white/[0.1] font-mono text-[11px] text-secondary-fixed transition-colors cursor-pointer"
                        >
                          <span>{coupon.code}</span>
                          {coupon.value > 0 && (
                            <span className="text-surface-variant/60">
                              -{coupon.value}%
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-white/[0.08] flex flex-col gap-2.5">
                  <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-surface-variant/60">
                    Legal y Cobertura
                  </h2>
                  <div className="flex flex-wrap gap-x-4 gap-y-2 text-[13px] text-surface-variant/75">
                    <button
                      type="button"
                      onClick={() => setActivePolicy('privacidad')}
                      className="hover:text-inverse-on-surface transition-colors cursor-pointer"
                    >
                      Aviso de Privacidad
                    </button>
                    <button
                      type="button"
                      onClick={() => setActivePolicy('terminos')}
                      className="hover:text-inverse-on-surface transition-colors cursor-pointer"
                    >
                      Términos de Servicio
                    </button>
                  </div>
                  <p className="text-[12px] text-surface-variant/60 flex items-center gap-1.5 mt-1">
                    <MaterialIcon
                      name="location_on"
                      className="text-[15px] text-secondary-fixed/80"
                    />
                    <span>Aguascalientes, México · Envíos Nacionales</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Sub-Footer Inferior */}
            <div className="pt-8 flex flex-col md:flex-row items-center justify-between gap-5 text-[12px] text-surface-variant/65">
              <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-3 text-center sm:text-left">
                <span>
                  © {new Date().getFullYear()} Importaciones Ontario. Todos los
                  derechos reservados.
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="px-2.5 py-1 rounded-md bg-white/[0.05] ring-1 ring-white/[0.08] font-mono text-[10.5px] text-surface-variant/80">
                  MXN · Pesos Mexicanos
                </span>
                <span className="px-2.5 py-1 rounded-md bg-white/[0.05] ring-1 ring-white/[0.08] font-mono text-[10.5px] text-surface-variant/80">
                  PDF con Fotos
                </span>
                <span className="px-2.5 py-1 rounded-md bg-white/[0.05] ring-1 ring-white/[0.08] font-mono text-[10.5px] text-surface-variant/80">
                  WhatsApp Verificado
                </span>
              </div>

              <button
                type="button"
                onClick={scrollToTop}
                aria-label="Volver al inicio de la página"
                className="group inline-flex items-center gap-2 pl-3.5 pr-1.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] ring-1 ring-white/[0.1] text-inverse-on-surface font-mono text-[11px] uppercase tracking-wider transition-editorial cursor-pointer"
              >
                <span>Subir</span>
                <span className="w-6 h-6 rounded-full bg-white/[0.1] flex items-center justify-center group-hover:-translate-y-0.5 transition-transform">
                  <MaterialIcon name="arrow_upward" className="text-[14px]" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Modal Editorial para Políticas y Guías del Footer */}
      <AnimatePresence>
        {activePolicy && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-policy-title"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActivePolicy(null)}
              className="fixed inset-0 bg-obsidian/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.97 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-full max-w-lg rounded-[26px] p-1.5 bg-on-surface/[0.06] ring-1 ring-on-surface/[0.1] shadow-2xl"
            >
              <div className="rounded-[20px] bg-surface-container-lowest p-6 sm:p-8 flex flex-col gap-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-primary block">
                      {policyContent[activePolicy].eyebrow}
                    </span>
                    <h3
                      id="footer-policy-title"
                      className="font-serif text-[24px] leading-tight font-bold text-on-surface mt-1"
                    >
                      {policyContent[activePolicy].title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Cerrar información"
                    onClick={() => setActivePolicy(null)}
                    className="w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container-high flex items-center justify-center text-on-surface cursor-pointer shrink-0 transition-colors"
                  >
                    <MaterialIcon name="close" className="text-[19px]" />
                  </button>
                </div>

                <div className="flex flex-col gap-3.5">
                  {policyContent[activePolicy].points.map((point) => (
                    <div
                      key={point.heading}
                      className="p-4 rounded-2xl bg-surface-container-low/80 border border-on-surface/[0.05]"
                    >
                      <h4 className="font-label-lg text-on-surface font-bold">
                        {point.heading}
                      </h4>
                      <p className="font-body-md text-on-surface-variant mt-1">
                        {point.body}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3 pt-2 border-t border-on-surface/[0.07]">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-label-md text-primary hover:underline"
                  >
                    <MaterialIcon name="chat" className="text-[16px]" />
                    <span>Dudas por WhatsApp</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setActivePolicy(null)}
                    className="px-5 py-2.5 rounded-full bg-obsidian text-inverse-on-surface font-label-md uppercase tracking-wider hover:bg-primary transition-colors cursor-pointer"
                  >
                    Entendido
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
