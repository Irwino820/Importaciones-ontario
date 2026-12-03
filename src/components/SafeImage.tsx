import React, { useState } from 'react';
import { MaterialIcon } from './MaterialIcon';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackLabel?: string;
  darkFallback?: boolean;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackIcon = 'inventory_2',
  fallbackLabel,
  darkFallback = false,
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center ${
          darkFallback
            ? 'bg-gradient-to-br from-inverse-surface via-[#242120] to-tertiary/30 text-secondary-fixed'
            : 'bg-gradient-to-br from-surface-container to-surface-container-high text-on-surface-variant'
        }`}
      >
        <MaterialIcon name={fallbackIcon} className="text-[36px] opacity-80" />
        {fallbackLabel && (
          <span className="text-label-sm uppercase tracking-wider opacity-75 line-clamp-2">
            {fallbackLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setHasError(true)}
    />
  );
};
