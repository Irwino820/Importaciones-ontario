import React from 'react';
import { NavTab } from '../types/duality';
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
    'Hola Importaciones Ontario, me gustaría recibir información sobre su catálogo.'
  );

  return (
    <footer className="bg-surface-container-low py-8 mt-auto border-t border-surface-container">
      <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col md:flex-row items-center justify-between gap-4 text-on-surface-variant font-body-sm text-body-sm">
        <div className="flex items-center gap-2">
          <span className="font-headline-md text-on-surface font-bold">
            Importaciones Ontario
          </span>
          <span aria-hidden="true">·</span>
          <span>Importación Directa &amp; Ofertas Relámpago</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => onSelectTab('explorar')}
            className="hover:text-primary transition-colors cursor-pointer"
          >
            Catálogo de Ofertas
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
          <button
            type="button"
            onClick={() => onSelectTab('perfil')}
            className="hover:text-primary transition-colors cursor-pointer"
          >
            Mi Cuenta y Pedidos
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary transition-colors font-semibold text-on-surface"
          >
            WhatsApp {OWNER_WHATSAPP_DISPLAY}
          </a>
        </div>

        <span>Envíos asegurados 24/7 a todo el país</span>
      </div>
    </footer>
  );
};
