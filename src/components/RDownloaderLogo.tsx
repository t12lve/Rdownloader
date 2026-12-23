import React from 'react';

export const BLOODDOWNLOADER_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" fill="none">
  <defs>
    <linearGradient id="bd-bg" x1="10" y1="8" x2="118" y2="120" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#1E1F2A"/>
      <stop offset="55%" stop-color="#11121A"/>
      <stop offset="100%" stop-color="#09090D"/>
    </linearGradient>
    <linearGradient id="bd-rim" x1="8" y1="6" x2="120" y2="122" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#D4AF7A" stop-opacity="0.45"/>
      <stop offset="48%" stop-color="#4A4B5E" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="#B91C2E" stop-opacity="0.5"/>
    </linearGradient>
    <linearGradient id="bd-ruby" x1="50" y1="22" x2="78" y2="80" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E1364D"/>
      <stop offset="45%" stop-color="#B8162C"/>
      <stop offset="100%" stop-color="#5E0815"/>
    </linearGradient>
    <linearGradient id="bd-cloak" x1="26" y1="54" x2="102" y2="110" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#C81E34"/>
      <stop offset="50%" stop-color="#8A0E20"/>
      <stop offset="100%" stop-color="#480610"/>
    </linearGradient>
    <linearGradient id="bd-gold" x1="30" y1="56" x2="96" y2="108" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#F1DCC0" stop-opacity="0.72"/>
      <stop offset="50%" stop-color="#D4AF7A" stop-opacity="0.42"/>
      <stop offset="100%" stop-color="#9A7647" stop-opacity="0.65"/>
    </linearGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="28" fill="url(#bd-bg)" stroke="url(#bd-rim)" stroke-width="3"/>
  <!-- Sculpted Dracula cloak downward chevron arrow -->
  <path d="M24 72C29 61 36 53 45 48C42 60 47 71 64 76C81 71 86 60 83 48C92 53 99 61 104 72C90 77 77 89 64 109C51 89 38 77 24 72Z" fill="url(#bd-cloak)" stroke="url(#bd-gold)" stroke-width="1.6" stroke-linejoin="round"/>
  <!-- Glossy Venetian ruby liquid droplet -->
  <path d="M64 20C64 20 82 43 82 57C82 67 74 75 64 75C54 75 46 67 46 57C46 43 64 20 64 20Z" fill="url(#bd-ruby)" stroke="#F4D3C8" stroke-opacity="0.32" stroke-width="1.2"/>
  <!-- Specular glass highlight on ruby droplet -->
  <path d="M58 34C54 41 51.5 49 52 56.5C52.3 60.5 54 63.5 56.5 65.5C55 61 55.2 54.5 57.5 47.5C58.8 43.2 60.2 38.2 58 34Z" fill="#FFFFFF" fill-opacity="0.58"/>
</svg>`;

/** Backward-compatible alias */
export const RDOWNLOADER_LOGO_SVG = BLOODDOWNLOADER_LOGO_SVG;

interface BloodDownloaderLogoProps {
  size?: number;
  className?: string;
}

const BASE_URL = import.meta.env?.BASE_URL ?? './';

export const BloodDownloaderLogo: React.FC<BloodDownloaderLogoProps> = ({
  size = 32,
  className = '',
}) => {
  return (
    <img
      src={`${BASE_URL}blooddownloader-icon.png`}
      width={size}
      height={size}
      alt=""
      aria-hidden="true"
      decoding="async"
      className={`block shrink-0 rounded-[22%] shadow-xs ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

/** Backward-compatible alias */
export const RDownloaderLogo = BloodDownloaderLogo;
