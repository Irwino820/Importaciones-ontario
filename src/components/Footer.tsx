import React from 'react';
import { NavTab } from '../types/duality';
import { LOGO_PATH } from '../utils/seo';
import {
  OWNER_WHATSAPP_DISPLAY,
  buildOwnerWhatsAppLink,
} from '../utils/vaultAccess';

interface FooterProps {
  hasVaultAccess: boolean;
  onSelectTab: (tab: NavTab) => void;
}

export const Footer: React.FC<FooterProps> = ({
  hasVaultAccess,
  onSelectTab,
}) => {
  const whatsappUrl = buildOwnerWhatsAppLink(
    'Hola Importaciones Ontario, me gustaría recibir información sobre ropa y calzado disponible.'
  );

  return (
    <footer className="bg-surface-container-low py-8 mt-auto border-t border-surface-container">
      <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-on-surface-variant font-body-sm text-body-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            aria-label="Importaciones Ontario — Volver al inicio"
            className="w-12 h-12 rounded-xl bg-white border border-surface-container-high shadow-xs overflow-hidden flex items-center justify-center shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <img
              src={LOGO_PATH}
              alt="Logo de Importaciones Ontario"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
            <span className="font-headline-md text-on-surface font-bold">
              Importaciones Ontario
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span>Ropa y Calzado de Importación · México</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => onSelectTab('inicio')}
            className="hover:text-primary transition-colors cursor-pointer"
          >
            Inicio
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('explorar')}
            className="hover:text-primary transition-colors cursor-pointer"
          >
            Catálogo de Ropa y Calzado
          </button>
          {hasVaultAccess && (
            <button
              type="button"
              onClick={() => onSelectTab('boutique')}
              className="hover:text-primary transition-colors cursor-pointer font-semibold text-tertiary"
            >
              El Vault (Lujo)
            </button>
          )}
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary transition-colors font-semibold text-on-surface"
          >
            WhatsApp {OWNER_WHATSAPP_DISPLAY}
          </a>
        </div>

        <span>Precios en Pesos Mexicanos (MXN) · Envíos a todo México</span>
      </div>
    </footer>
  );
};
