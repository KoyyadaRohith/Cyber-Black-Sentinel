import React from 'react';
import fullLogo from '../../assets/branding/cyber-black-sentinel-logo.webp';
import shieldLogo from '../../assets/branding/cyber-black-sentinel-shield.webp';

/**
 * Reusable official Cyber Black Sentinel branding component.
 * Variants:
 * - "full": Complete shield + eagle + wordmark + subtitle artwork.
 * - "icon": Shield-only artwork for small containers, favicons, and badges.
 * - "compact": Shield-only artwork paired with clean text wordmark for navbars/sidebars.
 */
export default function BrandLogo({
  variant = 'icon',
  className = '',
  showSubtitle = false,
}) {
  if (variant === 'full') {
    return (
      <img
        src={fullLogo}
        alt="Cyber Black Sentinel Logo"
        loading="eager"
        decoding="async"
        className={`object-contain select-none ${className || 'h-16 w-auto'}`}
      />
    );
  }

  if (variant === 'compact') {
    return (
      <div className={`inline-flex items-center gap-1.5 sm:gap-2.5 ${className}`}>
        <img
          src={shieldLogo}
          alt="Cyber Black Sentinel Logo"
          loading="eager"
          decoding="async"
          className="h-7 w-7 shrink-0 object-contain select-none sm:h-9 sm:w-9"
        />
        <div className="min-w-0 leading-tight">
          <span className="block whitespace-nowrap text-[13px] font-bold tracking-tight text-[#0b1736] sm:text-base dark:text-white">
            Cyber Black Sentinel
          </span>
          {showSubtitle && (
            <span className="hidden text-[11px] font-medium text-slate-500 dark:text-blue-300/75 sm:block">
              SOC Central Management
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={shieldLogo}
      alt="Cyber Black Sentinel Logo"
      loading="eager"
      decoding="async"
      className={`object-contain select-none ${className || 'h-10 w-10'}`}
    />
  );
}
