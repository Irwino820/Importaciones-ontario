import React from 'react';
import { MaterialIcon } from './MaterialIcon';

interface PopularBadgeProps {
  isVault?: boolean;
  className?: string;
}

export const PopularBadge: React.FC<PopularBadgeProps> = ({
  isVault = false,
  className = 'top-2.5 left-2.5',
}) => {
  return (
    <span
      className={`absolute z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider shadow-sm ${
        isVault
          ? 'bg-gradient-to-r from-primary to-tertiary text-white ring-1 ring-secondary-fixed/35'
          : 'bg-primary text-on-primary ring-1 ring-white/20'
      } ${className}`}
    >
      <MaterialIcon
        name="local_fire_department"
        filled
        className="text-[13px] text-secondary-fixed leading-none"
      />
      <span>Popular</span>
    </span>
  );
};
