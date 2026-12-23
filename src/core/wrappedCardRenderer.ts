import { formatBytes, formatSpeed } from './downloadEngine';
import type { AnnualWrappedSummary } from './volumeAnalytics';

export type WrappedCardFormat = 'landscape' | 'square' | 'story';
export type WrappedCardTheme = 'obsidian' | 'arctic' | 'copper';

export interface WrappedCardDimensions {
  width: number;
  height: number;
  label: string;
  ratioLabel: string;
}

export const WRAPPED_CARD_FORMATS: Record<WrappedCardFormat, WrappedCardDimensions> = {
  landscape: {
    width: 1200,
    height: 630,
    label: 'Paysage',
    ratioLabel: '1200 × 630 · X / LinkedIn / Reddit',
  },
  square: {
    width: 1080,
    height: 1080,
    label: 'Carré',
    ratioLabel: '1080 × 1080 · Bluesky / Instagram',
  },
  story: {
    width: 1080,
    height: 1920,
    label: 'Story',
    ratioLabel: '1080 × 1920 · Mobile / Reels / Statut',
  },
};

interface Palette {
  bgStart: string;
  bgEnd: string;
  surface: string;
  surfaceBorder: string;
  gridLine: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  accentGlow: string;
  barInactive: string;
  barPeak: string;
  barTop: string;
}

const THEMES: Record<WrappedCardTheme, Palette> = {
  obsidian: {
    bgStart: '#0B0F17',
    bgEnd: '#131A29',
    surface: 'rgba(255, 255, 255, 0.045)',
    surfaceBorder: 'rgba(255, 255, 255, 0.10)',
    gridLine: 'rgba(255, 255, 255, 0.045)',
    textPrimary: '#F4F1EE',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    accent: '#C41930',
    accentSoft: 'rgba(196, 25, 48, 0.18)',
    accentGlow: 'rgba(196, 25, 48, 0.24)',
    barInactive: 'rgba(148, 163, 184, 0.28)',
    barPeak: '#C41930',
    barTop: '#F43F5E',
  },
  arctic: {
    bgStart: '#F4F1EE',
    bgEnd: '#EEF2F7',
    surface: '#FFFFFF',
    surfaceBorder: 'rgba(15, 23, 42, 0.10)',
    gridLine: 'rgba(15, 23, 42, 0.045)',
    textPrimary: '#09090D',
    textSecondary: '#334155',
    textMuted: '#64748B',
    accent: '#C41930',
    accentSoft: 'rgba(196, 25, 48, 0.10)',
    accentGlow: 'rgba(196, 25, 48, 0.14)',
    barInactive: 'rgba(148, 163, 184, 0.35)',
    barPeak: '#C41930',
    barTop: '#E1364D',
  },
  copper: {
    bgStart: '#140E0C',
    bgEnd: '#231612',
    surface: 'rgba(255, 240, 230, 0.055)',
    surfaceBorder: 'rgba(251, 146, 60, 0.20)',
    gridLine: 'rgba(251, 146, 60, 0.06)',
    textPrimary: '#FFF7ED',
    textSecondary: '#FED7AA',
    textMuted: '#D6B6A0',
    accent: '#E1364D',
    accentSoft: 'rgba(212, 175, 122, 0.20)',
    accentGlow: 'rgba(212, 175, 122, 0.28)',
    barInactive: 'rgba(254, 215, 170, 0.24)',
    barPeak: '#E1364D',
    barTop: '#FDBA74',
  },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawLogoMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, size * 0.24);
  ctx.fillStyle = '#09090D';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(1.5, size * 0.03);
  ctx.stroke();

  // Inner Rust-orange emblem chevron/R-arrow
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.strokeStyle = '#C41930';
  ctx.lineWidth = size * 0.13;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, y + size * 0.24);
  ctx.lineTo(cx, y + size * 0.72);
  ctx.moveTo(cx - size * 0.22, y + size * 0.52);
  ctx.lineTo(cx, y + size * 0.74);
  ctx.lineTo(cx + size * 0.22, y + size * 0.52);
  ctx.stroke();

  // Subtle horizontal Rust anchor bar
  ctx.fillStyle = '#F4F1EE';
  drawRoundedRect(ctx, x + size * 0.26, cy - size * 0.30, size * 0.48, size * 0.08, size * 0.04);
  ctx.fill();
  ctx.restore();
}

/**
 * Renders a crisp, high-resolution, ready-to-share PNG data URL of the user's
 * BloodDownloader Wrapped annual recap with real volume metrics and 12-month bar chart.
 */
export function renderWrappedShareCard(
  summary: AnnualWrappedSummary,
  format: WrappedCardFormat = 'landscape',
  theme: WrappedCardTheme = 'obsidian'
): string {
  const { width, height } = WRAPPED_CARD_FORMATS[format];
  const p = THEMES[theme];

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, p.bgStart);
  bgGrad.addColorStop(1, p.bgEnd);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle radial Rust-orange atmospheric light in top-right
  const glow = ctx.createRadialGradient(
    width * 0.85,
    height * 0.12,
    10,
    width * 0.85,
    height * 0.12,
    Math.max(width, height) * 0.55
  );
  glow.addColorStop(0, p.accentGlow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Subtle architectural grid lines
  ctx.strokeStyle = p.gridLine;
  ctx.lineWidth = 1;
  const step = format === 'story' ? 72 : 60;
  for (let gx = step; gx < width; gx += step) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, height);
    ctx.stroke();
  }
  for (let gy = step; gy < height; gy += step) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(width, gy);
    ctx.stroke();
  }

  const pad = format === 'landscape' ? 56 : 64;
  const topMonthIndices = new Set(summary.topMonths.slice(0, 3).map((m) => m.monthIndex));
  const peakIndex = summary.peakMonth?.monthIndex ?? -1;
  const maxMonthBytes = Math.max(1, ...summary.monthly.map((m) => m.bytes));

  // Header brand lockup
  const logoSize = format === 'landscape' ? 44 : 54;
  drawLogoMark(ctx, pad, pad, logoSize);

  ctx.fillStyle = p.textPrimary;
  ctx.font = `700 ${format === 'landscape' ? 24 : 30}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText('BloodDownloader', pad + logoSize + 16, pad + logoSize * 0.44);

  ctx.fillStyle = p.accent;
  ctx.font = `600 ${format === 'landscape' ? 14 : 17}px "JetBrains Mono", monospace`;
  ctx.fillText(`WRAPPED ${summary.year}`, pad + logoSize + 16, pad + logoSize * 0.86);

  // Right-side persona tag in header
  ctx.textAlign = 'right';
  ctx.fillStyle = p.textMuted;
  ctx.font = `600 ${format === 'landscape' ? 14 : 18}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(summary.personaTitle, width - pad, pad + logoSize * 0.44);
  ctx.fillStyle = p.textSecondary;
  ctx.font = `500 ${format === 'landscape' ? 13 : 16}px "JetBrains Mono", monospace`;
  ctx.fillText(`${summary.totalFiles} transferts · ${summary.activeDays} jours actifs`, width - pad, pad + logoSize * 0.86);
  ctx.textAlign = 'left';

  if (format === 'landscape') {
    // Left column: Hero metric + Top 3 months + Top hoster
    const leftW = 470;
    const heroY = pad + 88;

    ctx.fillStyle = p.textMuted;
    ctx.font = '600 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`VOLUME TOTAL TÉLÉCHARGÉ EN ${summary.year}`, pad, heroY);

    ctx.fillStyle = p.textPrimary;
    ctx.font = '700 76px "JetBrains Mono", monospace';
    ctx.fillText(formatBytes(summary.totalBytes), pad, heroY + 62);

    ctx.fillStyle = p.textSecondary;
    ctx.font = '500 17px "Plus Jakarta Sans", system-ui, sans-serif';
    const peakSpeedLabel = formatSpeed(summary.peakSpeedBytesPerSec);
    const avgSpeedLabel = formatSpeed(summary.avgSpeedBytesPerSec);
    ctx.fillText(`Pointe : ${peakSpeedLabel}  ·  Moyenne : ${avgSpeedLabel}`, pad, heroY + 116);

    // Top 3 peak months card
    const cardY = heroY + 150;
    const cardH = height - cardY - pad - 24;
    drawRoundedRect(ctx, pad, cardY, leftW, cardH, 18);
    ctx.fillStyle = p.surface;
    ctx.fill();
    ctx.strokeStyle = p.surfaceBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = p.textMuted;
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText('MOIS LES PLUS INTENSES', pad + 24, cardY + 30);

    summary.topMonths.slice(0, 3).forEach((m, idx) => {
      const rowY = cardY + 66 + idx * 46;
      ctx.fillStyle = idx === 0 ? p.accent : p.textMuted;
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.fillText(`0${idx + 1}`, pad + 24, rowY);

      ctx.fillStyle = p.textPrimary;
      ctx.font = `${idx === 0 ? 700 : 600} 18px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(m.label, pad + 60, rowY);

      ctx.textAlign = 'right';
      ctx.fillStyle = idx === 0 ? p.accent : p.textPrimary;
      ctx.font = '700 17px "JetBrains Mono", monospace';
      ctx.fillText(formatBytes(m.bytes), pad + leftW - 24, rowY);
      ctx.textAlign = 'left';
    });

    // Right column: 12-month bar chart card
    const chartX = pad + leftW + 36;
    const chartW = width - chartX - pad;
    const chartY = pad + 82;
    const chartH = height - chartY - pad - 24;

    drawRoundedRect(ctx, chartX, chartY, chartW, chartH, 18);
    ctx.fillStyle = p.surface;
    ctx.fill();
    ctx.strokeStyle = p.surfaceBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = p.textPrimary;
    ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`Répartition mensuelle ${summary.year}`, chartX + 28, chartY + 34);

    if (summary.peakMonth) {
      ctx.textAlign = 'right';
      ctx.fillStyle = p.accent;
      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillText(
        `Pic : ${summary.peakMonth.label} (${formatBytes(summary.peakMonth.bytes)})`,
        chartX + chartW - 28,
        chartY + 34
      );
      ctx.textAlign = 'left';
    }

    const innerPadX = 28;
    const plotX = chartX + innerPadX;
    const plotW = chartW - innerPadX * 2;
    const plotTop = chartY + 74;
    const plotBottom = chartY + chartH - 86;
    const plotH = plotBottom - plotTop;
    const colW = plotW / 12;
    const barW = Math.max(18, colW * 0.56);

    summary.monthly.forEach((m, i) => {
      const bx = plotX + i * colW + (colW - barW) / 2;
      const bh = Math.max(6, (m.bytes / maxMonthBytes) * plotH);
      const by = plotBottom - bh;

      drawRoundedRect(ctx, bx, by, barW, bh, 6);
      ctx.fillStyle =
        i === peakIndex ? p.barPeak : topMonthIndices.has(i) ? p.barTop : p.barInactive;
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = i === peakIndex ? p.textPrimary : p.textMuted;
      ctx.font = `${i === peakIndex ? 700 : 500} 12px "JetBrains Mono", monospace`;
      ctx.fillText(m.shortLabel, bx + barW / 2, plotBottom + 22);
    });
    ctx.textAlign = 'left';

    // Bottom summary line inside chart card: Top hoster + Top category
    const topHoster = summary.topHosters[0]?.name ?? 'Multi-hôtes';
    const topCat = summary.topCategories[0]?.name ?? 'Général';
    ctx.strokeStyle = p.surfaceBorder;
    ctx.beginPath();
    ctx.moveTo(chartX + 24, chartY + chartH - 46);
    ctx.lineTo(chartX + chartW - 24, chartY + chartH - 46);
    ctx.stroke();

    ctx.fillStyle = p.textSecondary;
    ctx.font = '500 14px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`Top hébergeur : ${topHoster}   ·   Format n°1 : ${topCat}`, chartX + 28, chartY + chartH - 22);
  } else {
    // Vertical stack for Square (1080x1080) & Story (1080x1920)
    const isStory = format === 'story';
    const contentW = width - pad * 2;
    let curY = pad + logoSize + (isStory ? 96 : 56);

    ctx.fillStyle = p.textMuted;
    ctx.font = `600 ${isStory ? 20 : 17}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(`VOLUME TOTAL TÉLÉCHARGÉ EN ${summary.year}`, pad, curY);
    curY += isStory ? 84 : 68;

    ctx.fillStyle = p.textPrimary;
    ctx.font = `700 ${isStory ? 114 : 92}px "JetBrains Mono", monospace`;
    ctx.fillText(formatBytes(summary.totalBytes), pad, curY);
    curY += isStory ? 68 : 54;

    ctx.fillStyle = p.textSecondary;
    ctx.font = `500 ${isStory ? 24 : 20}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(
      `Pointe à ${formatSpeed(summary.peakSpeedBytesPerSec)}  ·  ${summary.totalFiles} fichiers vérifiés`,
      pad,
      curY
    );
    curY += isStory ? 72 : 48;

    // 12-month bar chart panel
    const chartH = isStory ? 560 : 340;
    drawRoundedRect(ctx, pad, curY, contentW, chartH, 22);
    ctx.fillStyle = p.surface;
    ctx.fill();
    ctx.strokeStyle = p.surfaceBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = p.textPrimary;
    ctx.font = `600 ${isStory ? 24 : 20}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(`Courbe mensuelle ${summary.year}`, pad + 32, curY + 42);

    if (summary.peakMonth) {
      ctx.textAlign = 'right';
      ctx.fillStyle = p.accent;
      ctx.font = `700 ${isStory ? 22 : 18}px "JetBrains Mono", monospace`;
      ctx.fillText(
        `${summary.peakMonth.label} · ${formatBytes(summary.peakMonth.bytes)}`,
        pad + contentW - 32,
        curY + 42
      );
      ctx.textAlign = 'left';
    }

    const plotX = pad + 32;
    const plotW = contentW - 64;
    const plotTop = curY + 90;
    const plotBottom = curY + chartH - 58;
    const plotH = plotBottom - plotTop;
    const colW = plotW / 12;
    const barW = Math.max(28, colW * 0.58);

    summary.monthly.forEach((m, i) => {
      const bx = plotX + i * colW + (colW - barW) / 2;
      const bh = Math.max(8, (m.bytes / maxMonthBytes) * plotH);
      const by = plotBottom - bh;

      drawRoundedRect(ctx, bx, by, barW, bh, 8);
      ctx.fillStyle =
        i === peakIndex ? p.barPeak : topMonthIndices.has(i) ? p.barTop : p.barInactive;
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.fillStyle = i === peakIndex ? p.textPrimary : p.textMuted;
      ctx.font = `${i === peakIndex ? 700 : 500} ${isStory ? 17 : 15}px "JetBrains Mono", monospace`;
      ctx.fillText(m.shortLabel, bx + barW / 2, plotBottom + 28);
    });
    ctx.textAlign = 'left';
    curY += chartH + (isStory ? 44 : 30);

    // Top 3 peak months podium panel
    const podiumH = isStory ? 350 : 228;
    drawRoundedRect(ctx, pad, curY, contentW, podiumH, 22);
    ctx.fillStyle = p.surface;
    ctx.fill();
    ctx.strokeStyle = p.surfaceBorder;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = p.textMuted;
    ctx.font = `600 ${isStory ? 18 : 15}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText('TOP 3 DES MOIS LES PLUS ACTIFS', pad + 32, curY + 38);

    summary.topMonths.slice(0, 3).forEach((m, idx) => {
      const rowStep = isStory ? 88 : 54;
      const rowY = curY + (isStory ? 104 : 84) + idx * rowStep;

      ctx.fillStyle = idx === 0 ? p.accent : p.textMuted;
      ctx.font = `700 ${isStory ? 24 : 18}px "JetBrains Mono", monospace`;
      ctx.fillText(`0${idx + 1}`, pad + 32, rowY);

      ctx.fillStyle = p.textPrimary;
      ctx.font = `${idx === 0 ? 700 : 600} ${isStory ? 28 : 22}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText(m.label, pad + 88, rowY);

      ctx.textAlign = 'right';
      ctx.fillStyle = idx === 0 ? p.accent : p.textPrimary;
      ctx.font = `700 ${isStory ? 28 : 21}px "JetBrains Mono", monospace`;
      ctx.fillText(`${formatBytes(m.bytes)} (${m.sharePct}%)`, pad + contentW - 32, rowY);
      ctx.textAlign = 'left';
    });
    curY += podiumH + (isStory ? 44 : 26);

    if (isStory) {
      // Extra Story highlights row: Top Hoster & Top Category
      const halfW = (contentW - 28) / 2;
      const boxH = 190;
      const highlights = [
        {
          kicker: 'HÉBERGEUR N°1',
          val: summary.topHosters[0]?.name ?? 'Multi-hôtes',
          sub: summary.topHosters[0] ? formatBytes(summary.topHosters[0].bytes) : '',
        },
        {
          kicker: 'FORMAT PRINCIPAL',
          val: summary.topCategories[0]?.name ?? 'Général',
          sub: summary.topCategories[0] ? `${summary.topCategories[0].sharePct}% du volume` : '',
        },
      ];
      highlights.forEach((hl, i) => {
        const hx = pad + i * (halfW + 28);
        drawRoundedRect(ctx, hx, curY, halfW, boxH, 22);
        ctx.fillStyle = p.surface;
        ctx.fill();
        ctx.strokeStyle = p.surfaceBorder;
        ctx.stroke();

        ctx.fillStyle = p.textMuted;
        ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(hl.kicker, hx + 28, curY + 42);

        ctx.fillStyle = p.textPrimary;
        ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(hl.val, hx + 28, curY + 102);

        ctx.fillStyle = p.accent;
        ctx.font = '600 20px "JetBrains Mono", monospace';
        ctx.fillText(hl.sub, hx + 28, curY + 146);
      });
    }
  }

  // Footer signature
  ctx.fillStyle = p.textMuted;
  ctx.font = `500 ${format === 'landscape' ? 13 : 16}px "JetBrains Mono", monospace`;
  ctx.fillText('blooddownloader · Blood Natif Windows / Linux / macOS', pad, height - pad * 0.48);
  ctx.textAlign = 'right';
  ctx.fillText(`#BloodDownloaderWrapped${summary.year}`, width - pad, height - pad * 0.48);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

export async function dataUrlToPngFile(dataUrl: string, filename: string): Promise<File | null> {
  try {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], filename, { type: 'image/png' });
  } catch {
    return null;
  }
}
