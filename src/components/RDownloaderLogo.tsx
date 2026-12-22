import React from 'react';

export const RDOWNLOADER_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <defs>
    <linearGradient id="rd-bg" x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1E232E"/>
      <stop offset="100%" stop-color="#0E1117"/>
    </linearGradient>
    <linearGradient id="rd-metal" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#475569" stop-opacity="0.7"/>
      <stop offset="50%" stop-color="#1E293B" stop-opacity="0.4"/>
      <stop offset="100%" stop-color="#64748B" stop-opacity="0.6"/>
    </linearGradient>
    <linearGradient id="rd-rust" x1="30" y1="24" x2="96" y2="108" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F97316"/>
      <stop offset="55%" stop-color="#EA580C"/>
      <stop offset="100%" stop-color="#C2410C"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#rd-bg)" stroke="url(#rd-metal)" stroke-width="4"/>
  <!-- Upper angular R top bar and diagonal notch -->
  <path d="M31 28H73L86 41V59L73 71L86 90H99L78 109L57 90H70L58 72H45V93L33 103V41L45 53V59H67L73 53V47L67 41H44L56 53H45L31 28Z" fill="url(#rd-rust)"/>
</svg>`;

interface RDownloaderLogoProps {
  size?: number;
  className?: string;
}

export const RDownloaderLogo: React.FC<RDownloaderLogoProps> = ({ size = 32, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="rd-ui-bg" x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E232E" />
          <stop offset="100%" stopColor="#0E1117" />
        </linearGradient>
        <linearGradient id="rd-ui-metal" x1="0" y1="0" x2="128" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#64748B" stopOpacity="0.65" />
          <stop offset="50%" stopColor="#1E293B" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#475569" stopOpacity="0.55" />
        </linearGradient>
        <linearGradient id="rd-ui-rust" x1="30" y1="24" x2="96" y2="108" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F97316" />
          <stop offset="55%" stopColor="#EA580C" />
          <stop offset="100%" stopColor="#C2410C" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#rd-ui-bg)" stroke="url(#rd-ui-metal)" strokeWidth="4" />
      <path
        d="M31 28H73L86 41V59L73 71L86 90H99L78 109L57 90H70L58 72H45V93L33 103V41L45 53V59H67L73 53V47L67 41H44L56 53H45L31 28Z"
        fill="url(#rd-ui-rust)"
      />
    </svg>
  );
};
