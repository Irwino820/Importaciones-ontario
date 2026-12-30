import React, { useMemo, useState } from 'react';
import { Product } from '../types/duality';
import { formatMXN, resolveProductQuantityBenefit } from '../utils/commerce';
import { MaterialIcon } from './MaterialIcon';

interface CardQuantityAddProps {
  product: Product;
  onAddToCart: (product: Product, variant?: string, quantity?: number) => void;
  isVault?: boolean;
  fullLabel?: boolean;
}

export const CardQuantityAdd: React.FC<CardQuantityAddProps> = ({
  product,
  onAddToCart,
  isVault = false,
  fullLabel = false,
}) => {
  const [qty, setQty] = useState(1);

  const benefit = useMemo(
    () => resolveProductQuantityBenefit(product, qty),
    [product, qty]
  );

  const hasTierActive = Boolean(
    benefit.activeTier && benefit.effectiveUnitPrice < product.price
  );

  const updateQty = (next: number) => {
    if (!Number.isFinite(next)) {
      setQty(1);
      return;
    }
    setQty(Math.min(999, Math.max(1, Math.floor(next))));
  };

  const handleAdd = () => {
    onAddToCart(product, product.variants?.[0], qty);
    setQty(1);
  };

  return (
    <div className="flex flex-col gap-2 w-full">
      {qty > 1 && (
        <div
          className={`flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums ${
            isVault ? 'text-surface-variant/80' : 'text-on-surface-variant'
          }`}
        >
          <span>
            {qty} × {formatMXN(benefit.effectiveUnitPrice)}
            {hasTierActive ? ' (mayoreo)' : ''}
          </span>
          <span
            className={`font-bold ${
              isVault ? 'text-secondary-fixed' : 'text-emerald-700'
            }`}
          >
            {benefit.giftQty > 0
              ? `+${benefit.giftQty} regalo`
              : formatMXN(benefit.effectiveUnitPrice * qty)}
          </span>
        </div>
      )}

      <div className="flex items-center gap-2 w-full">
        <div
          className={`inline-flex items-center rounded-full p-0.5 ring-1 shrink-0 ${
            isVault
              ? 'bg-white/[0.08] ring-white/[0.14]'
              : 'bg-surface-container-low ring-on-surface/[0.09]'
          }`}
        >
          <button
            type="button"
            aria-label={`Disminuir cantidad de ${product.title}`}
            disabled={qty <= 1}
            onClick={() => updateQty(qty - 1)}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
              isVault
                ? 'hover:bg-white/[0.14] text-inverse-on-surface'
                : 'hover:bg-surface-container-lowest text-on-surface'
            }`}
          >
            <MaterialIcon name="remove" className="text-[15px]" />
          </button>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={999}
            aria-label={`Cantidad de ${product.title}`}
            value={qty}
            onChange={(e) => {
              const parsed = parseInt(e.target.value, 10);
              if (!Number.isNaN(parsed)) {
                updateQty(parsed);
              }
            }}
            className={`w-8 text-center bg-transparent font-mono text-[12px] font-bold tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none ${
              isVault ? 'text-inverse-on-surface' : 'text-on-surface'
            }`}
          />
          <button
            type="button"
            aria-label={`Aumentar cantidad de ${product.title}`}
            onClick={() => updateQty(qty + 1)}
            className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              isVault
                ? 'hover:bg-white/[0.14] text-inverse-on-surface'
                : 'hover:bg-surface-container-lowest text-on-surface'
            }`}
          >
            <MaterialIcon name="add" className="text-[15px]" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          className={`flex-1 min-w-0 py-2 px-3 rounded-full font-label-sm uppercase font-bold flex items-center justify-center gap-1.5 transition-editorial active:scale-[0.97] cursor-pointer whitespace-nowrap ${
            isVault
              ? 'bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed'
              : 'bg-obsidian hover:bg-primary text-inverse-on-surface'
          }`}
        >
          <MaterialIcon
            name={isVault ? 'diamond' : 'add_shopping_cart'}
            className="text-[15px] shrink-0"
          />
          <span className="truncate">
            {fullLabel
              ? qty > 1
                ? `Añadir ${qty}`
                : 'Añadir a la bolsa'
              : qty > 1
              ? `Añadir (${qty})`
              : 'Añadir'}
          </span>
        </button>
      </div>
    </div>
  );
};
