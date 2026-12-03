import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
    hasVaultAccess ? 'SKU-CD001' : 'sku-001'
  );

  useEffect(() => {
    if (!mode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, onClose]);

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
    ? ['Christian Dior', 'Prada', 'CD001', 'PD001', 'SKU 001']
    : ['SKU 001', 'SKU 010', 'SKU 025', 'Tenis', 'Sudadera'];

  const quickCodes = hasVaultAccess
    ? ['SKU-CD001', 'SKU-PD001', 'SKU-CD012']
    : ['sku-001', 'sku-004', 'sku-025'];

  return (
    <AnimatePresence>
      {mode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-obsidian/65 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md rounded-[26px] p-1.5 bg-on-surface/[0.06] ring-1 ring-on-surface/[0.1] shadow-2xl"
          >
            <div className="relative rounded-[20px] bg-surface-container-lowest text-on-surface p-6 sm:p-7">
              <button
                type="button"
                aria-label="Cerrar ventana"
                onClick={onClose}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-surface-container-low hover:bg-surface-container-high flex items-center justify-center text-on-surface-variant hover:text-primary cursor-pointer transition-colors"
              >
                <MaterialIcon name="close" className="text-[18px]" />
              </button>

              {mode === 'voice' && (
                <div className="flex flex-col items-center text-center gap-4 py-2">
                  <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                    <MaterialIcon name="mic" className="text-[30px]" />
                  </div>
                  <h3 className="font-serif text-[22px] font-bold">
                    Búsqueda rápida sugerida
                  </h3>
                  <p className="font-body-md text-on-surface-variant">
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
                        className="px-4 py-2 rounded-full bg-surface-container-low ring-1 ring-on-surface/[0.08] hover:bg-obsidian hover:text-inverse-on-surface font-label-md transition-editorial cursor-pointer"
                      >
                        “{term}”
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mode === 'qr' && (
                <div className="flex flex-col gap-4 py-1">
                  <div className="flex items-center gap-3 pr-8">
                    <div className="w-11 h-11 rounded-2xl bg-obsidian text-secondary-fixed flex items-center justify-center shrink-0">
                      <MaterialIcon
                        name="qr_code_scanner"
                        className="text-[21px]"
                      />
                    </div>
                    <div>
                      <h3 className="font-serif text-[20px] font-bold leading-tight">
                        {hasVaultAccess
                          ? 'Verificador de Certificado QR'
                          : 'Buscador por Código SKU'}
                      </h3>
                      <p className="font-body-sm text-on-surface-variant mt-0.5">
                        {hasVaultAccess
                          ? 'Verifica el código oficial de cualquier pieza de El Vault'
                          : 'Introduce el código SKU de Importaciones Ontario'}
                      </p>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder={
                      hasVaultAccess ? 'Ej. SKU-CD001 o PD001' : 'Ej. sku-001'
                    }
                    className="w-full px-4 py-2.5 rounded-full bg-surface-container-low ring-1 ring-on-surface/[0.09] font-mono text-[13px] text-on-surface focus:outline-none focus:ring-primary"
                  />

                  <div className="flex flex-wrap gap-2">
                    {quickCodes.map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setQrInput(code)}
                        className="px-3 py-1 rounded-full bg-surface-container-low ring-1 ring-on-surface/[0.07] text-on-surface-variant hover:text-primary font-mono text-[11px] cursor-pointer transition-colors"
                      >
                        {code}
                      </button>
                    ))}
                  </div>

                  {matchedProduct ? (
                    <div className="p-4 rounded-2xl bg-obsidian text-inverse-on-surface flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] uppercase text-secondary-fixed block">
                          Verificado · {matchedProduct.brand}
                        </span>
                        <p className="font-label-lg font-bold truncate mt-0.5">
                          {matchedProduct.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onInspectProduct(matchedProduct);
                        }}
                        className="px-4 py-2 rounded-full bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed font-label-sm uppercase font-bold cursor-pointer shrink-0 transition-colors"
                      >
                        Abrir ficha
                      </button>
                    </div>
                  ) : (
                    <p className="font-body-sm text-outline">
                      No se encontró ningún artículo con ese código.
                    </p>
                  )}
                </div>
              )}

              {mode === 'certificate' && (
                <div className="flex flex-col gap-4 py-1">
                  <div className="flex items-center gap-3 pr-8">
                    <div className="w-12 h-12 rounded-2xl bg-obsidian text-secondary-fixed flex items-center justify-center shrink-0">
                      <MaterialIcon
                        name="verified_user"
                        className="text-[22px]"
                      />
                    </div>
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-tertiary block">
                        Protocolo Importaciones Ontario
                      </span>
                      <h3 className="font-serif italic text-[22px] font-bold">
                        Garantía de Autenticidad 100%
                      </h3>
                    </div>
                  </div>

                  <p className="font-body-md text-on-surface-variant leading-relaxed">
                    Cada pieza de marcas de lujo en El Vault cuenta con
                    inspección de calibre, herrajes, pieles y documentación
                    oficial, respaldada por atención directa del dueño en
                    WhatsApp ({OWNER_WHATSAPP_DISPLAY}).
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-2xl bg-surface-container-low ring-1 ring-on-surface/[0.06]">
                      <span className="font-mono text-[10px] uppercase text-outline block">
                        Custodia
                      </span>
                      <span className="font-label-md font-bold text-on-surface mt-0.5 block">
                        Entrega Asegurada
                      </span>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-surface-container-low ring-1 ring-on-surface/[0.06]">
                      <span className="font-mono text-[10px] uppercase text-outline block">
                        Respaldo
                      </span>
                      <span className="font-label-md font-bold text-on-surface mt-0.5 block">
                        Garantía de Origen
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-3 rounded-full bg-obsidian hover:bg-primary text-secondary-fixed hover:text-white font-label-md uppercase font-bold transition-editorial cursor-pointer"
                  >
                    Entendido
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
