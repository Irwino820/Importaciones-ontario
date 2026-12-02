import React, { useState } from 'react';
import { Product } from '../types/duality';
import { OWNER_WHATSAPP_DISPLAY } from '../utils/vaultAccess';
import { MaterialIcon } from './MaterialIcon';

interface UtilityModalsProps {
  mode: 'voice' | 'qr' | 'certificate' | null;
  hasVaultAccess: boolean;
  onClose: () => void;
  onApplySearch: (query: string) => void;
  products: Product[];
  onInspectProduct: (product: Product) => void;
}

export const UtilityModals: React.FC<UtilityModalsProps> = ({
  mode,
  hasVaultAccess,
  onClose,
  onApplySearch,
  products,
  onInspectProduct,
}) => {
  const [qrInput, setQrInput] = useState(
    hasVaultAccess ? 'ONT-AP-0001-GVA' : 'mini-buds-tws'
  );

  if (!mode) return null;

  const accessibleProducts = products.filter(
    (p) => hasVaultAccess || p.universe === 'floor'
  );

  const matchedProduct = accessibleProducts.find(
    (p) =>
      p.passport?.tokenId.toLowerCase() === qrInput.trim().toLowerCase() ||
      p.id.toLowerCase().includes(qrInput.trim().toLowerCase()) ||
      p.title.toLowerCase().includes(qrInput.trim().toLowerCase())
  );

  const voiceTerms = hasVaultAccess
    ? ['Audemars Piguet', 'Hermès', 'Chanel', 'Mini Buds', 'Caja Sorpresa']
    : ['Mini Buds', 'Anillo', 'Riñonera', 'Soporte Qi2', 'Caja Sorpresa'];

  const quickCodes = hasVaultAccess
    ? ['ONT-AP-0001-GVA', 'ONT-PP-5172-GVA', 'ONT-HM-30-PAR']
    : ['mini-buds-tws', 'anillo-smart-pulse', 'caja-sorpresa-ontario'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="fixed inset-0" onClick={onClose} />

      <div className="relative z-10 w-full max-w-md rounded-2xl bg-surface-container-lowest text-on-surface p-6 shadow-2xl">
        <button
          type="button"
          aria-label="Cerrar ventana"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-primary cursor-pointer"
        >
          <MaterialIcon name="close" className="text-[18px]" />
        </button>

        {mode === 'voice' && (
          <div className="flex flex-col items-center text-center gap-4 py-2">
            <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <MaterialIcon name="mic" className="text-[32px]" />
            </div>
            <h3 className="font-headline-md text-headline-md">
              Búsqueda rápida por voz
            </h3>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Elige una búsqueda sugerida en Importaciones Ontario:
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {voiceTerms.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    onApplySearch(term);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-full bg-surface-container-low hover:bg-primary hover:text-on-primary font-label-md text-label-md transition-colors cursor-pointer"
                >
                  “{term}”
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'qr' && (
          <div className="flex flex-col gap-4 py-1">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-inverse-surface text-secondary-fixed flex items-center justify-center">
                <MaterialIcon name="qr_code_scanner" className="text-[22px]" />
              </div>
              <div>
                <h3 className="font-headline-md text-headline-md">
                  {hasVaultAccess
                    ? 'Verificador de Certificado QR'
                    : 'Buscador por Código de Lote'}
                </h3>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  {hasVaultAccess
                    ? 'Verifica el código oficial de cualquier pieza de El Vault'
                    : 'Introduce un código de producto de Importaciones Ontario'}
                </p>
              </div>
            </div>

            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder={
                hasVaultAccess ? 'Ej. ONT-AP-0001-GVA' : 'Ej. mini-buds-tws'
              }
              className="w-full px-4 py-2.5 rounded-xl bg-surface-container-low font-label-md text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
            />

            <div className="flex flex-wrap gap-2">
              {quickCodes.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setQrInput(code)}
                  className="px-2.5 py-1 rounded-lg bg-surface-container-low text-on-surface-variant hover:text-primary font-label-sm cursor-pointer"
                >
                  {code}
                </button>
              ))}
            </div>

            {matchedProduct ? (
              <div className="p-4 rounded-xl bg-inverse-surface text-inverse-on-surface flex items-center justify-between gap-3">
                <div>
                  <span className="font-label-sm uppercase text-secondary-fixed block">
                    Verificado · {matchedProduct.brand}
                  </span>
                  <p className="font-label-lg font-bold">
                    {matchedProduct.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectProduct(matchedProduct);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-secondary-fixed text-on-secondary-fixed font-label-sm uppercase font-bold cursor-pointer shrink-0"
                >
                  Abrir ficha
                </button>
              </div>
            ) : (
              <p className="font-body-sm text-body-sm text-outline">
                No se encontró ningún artículo con ese código.
              </p>
            )}
          </div>
        )}

        {mode === 'certificate' && (
          <div className="flex flex-col gap-4 py-1">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-inverse-surface text-secondary-fixed flex items-center justify-center">
                <MaterialIcon name="verified_user" className="text-[24px]" />
              </div>
              <div>
                <span className="font-label-sm uppercase tracking-widest text-tertiary block">
                  Protocolo Importaciones Ontario
                </span>
                <h3 className="font-headline-md text-headline-md font-serif italic">
                  Garantía de Autenticidad 100%
                </h3>
              </div>
            </div>

            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              Cada pieza de marcas de lujo en El Vault cuenta con inspección de
              calibre, herrajes, pieles y documentación oficial, respaldada por
              atención directa del dueño en WhatsApp ({OWNER_WHATSAPP_DISPLAY}).
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-surface-container-low">
                <span className="font-label-sm uppercase text-outline block">
                  Custodia
                </span>
                <span className="font-label-md font-bold text-on-surface">
                  Entrega Asegurada
                </span>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low">
                <span className="font-label-sm uppercase text-outline block">
                  Respaldo
                </span>
                <span className="font-label-md font-bold text-on-surface">
                  Garantía de Origen
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-xl bg-inverse-surface text-secondary-fixed font-label-md uppercase font-bold cursor-pointer"
            >
              Entendido
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
