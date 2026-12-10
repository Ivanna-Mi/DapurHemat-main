import { useState } from 'react';

interface ImageWithFallbackProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackIcon?: string;
  fallbackLabel?: string;
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  fallbackIcon = 'restaurant',
  fallbackLabel,
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`relative overflow-hidden flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#F4EFE4] via-[#E5ECE2] to-[#DCE8D8] text-primary ${className}`}
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          viewBox="0 0 320 180"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="160" cy="90" r="68" stroke="#4F7942" strokeWidth="1.5" strokeDasharray="5 5" />
          <circle cx="160" cy="90" r="50" stroke="#8FA882" strokeWidth="1.2" />
          <path
            d="M42 136C64 114 90 112 108 130M214 52C236 36 262 38 278 58"
            stroke="#4F7942"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="62" cy="48" r="14" fill="#E8A87C" fillOpacity="0.28" />
          <circle cx="264" cy="136" r="18" fill="#8FA882" fillOpacity="0.28" />
        </svg>

        <span className="relative z-10 inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-surface-container/95 text-primary border border-primary/15 shadow-sm">
          <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
            {fallbackIcon}
          </span>
        </span>
        {fallbackLabel && (
          <span className="relative z-10 font-label text-xs font-semibold text-primary bg-surface-container/90 px-3 py-1 rounded-full border border-primary/15 max-w-[85%] truncate">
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
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
