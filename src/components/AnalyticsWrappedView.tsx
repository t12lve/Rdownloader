import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileDown,
  Image as ImageIcon,
  ListFilter,
  Search,
  Share2,
  Trophy,
  X,
} from 'lucide-react';
import { formatBytes, formatSpeed } from '../core/downloadEngine';
import {
  buildAnnualWrapped,
  buildShareCaption,
  buildShareLinks,
  exportVolumeLogsCsv,
  exportVolumeLogsJson,
  getAvailableYears,
  type VolumeLogEntry,
} from '../core/volumeAnalytics';
import {
  dataUrlToPngFile,
  renderWrappedShareCard,
  WRAPPED_CARD_FORMATS,
  type WrappedCardFormat,
  type WrappedCardTheme,
} from '../core/wrappedCardRenderer';

interface AnalyticsWrappedViewProps {
  logs: VolumeLogEntry[];
  liveSessionBytes: number;
  onNotify: (message: string) => void;
}

type AnalyticsTab = 'wrapped' | 'share' | 'logs';

const THEME_OPTIONS: Array<{ id: WrappedCardTheme; label: string; swatch: string }> = [
  { id: 'obsidian', label: 'Obsidienne', swatch: '#0B0F17' },
  { id: 'arctic', label: 'Arctique', swatch: '#F8FAFC' },
  { id: 'copper', label: 'Cuivre', swatch: '#231612' },
];

export const AnalyticsWrappedView: React.FC<AnalyticsWrappedViewProps> = ({
  logs,
  liveSessionBytes,
  onNotify,
}) => {
  const availableYears = useMemo(() => getAvailableYears(logs, 2026), [logs]);
  const [selectedYear, setSelectedYear] = useState<number>(availableYears[0] ?? 2026);
  const [activeTab, setActiveTab] = useState<AnalyticsTab>('wrapped');
  const [storyStep, setStoryStep] = useState<number>(0);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  // Shareable image card state
  const [cardFormat, setCardFormat] = useState<WrappedCardFormat>('landscape');
  const [cardTheme, setCardTheme] = useState<WrappedCardTheme>('obsidian');
  const [cardDataUrl, setCardDataUrl] = useState<string>('');
  const [customCaption, setCustomCaption] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Logs filter state
  const [logYearFilter, setLogYearFilter] = useState<'all' | number>('all');
  const [logSearch, setLogSearch] = useState('');

  // Ensure selectedYear stays valid if logs change
  useEffect(() => {
    if (!availableYears.includes(selectedYear) && availableYears.length > 0) {
      setSelectedYear(availableYears[0]);
    }
  }, [availableYears, selectedYear]);

  const summary = useMemo(
    () => buildAnnualWrapped(logs, selectedYear),
    [logs, selectedYear]
  );

  // Sync default share caption when year/data changes
  const defaultCaption = useMemo(() => buildShareCaption(summary), [summary]);
  useEffect(() => {
    setCustomCaption(defaultCaption);
  }, [defaultCaption]);

  // Generate high-DPI PNG image whenever summary, format, or theme changes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const url = renderWrappedShareCard(summary, cardFormat, cardTheme);
    setCardDataUrl(url);
  }, [summary, cardFormat, cardTheme]);

  const shareUrl =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://t12lve.github.io/Rdownloader/';

  const shareLinks = useMemo(
    () => buildShareLinks(summary, shareUrl, customCaption),
    [summary, shareUrl, customCaption]
  );

  const maxMonthBytes = useMemo(
    () => Math.max(1, ...summary.monthly.map((m) => m.bytes)),
    [summary.monthly]
  );

  const topMonthSet = useMemo(
    () => new Set(summary.topMonths.slice(0, 3).map((m) => m.monthIndex)),
    [summary.topMonths]
  );

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      if (logYearFilter !== 'all') {
        if (new Date(entry.timestamp).getUTCFullYear() !== logYearFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        entry.filename.toLowerCase().includes(q) ||
        entry.hosterName.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [logs, logYearFilter, logSearch]);

  const totalAllTimeBytes = useMemo(
    () => logs.reduce((acc, item) => acc + item.bytes, 0) + liveSessionBytes,
    [logs, liveSessionBytes]
  );

  const handleDownloadCardPng = () => {
    if (!cardDataUrl) return;
    const link = document.createElement('a');
    link.href = cardDataUrl;
    link.download = `rdownloader-wrapped-${summary.year}-${cardFormat}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify(`Image RDownloader Wrapped ${summary.year} téléchargée`);
  };

  const handleCopyCardImage = async () => {
    if (!cardDataUrl) return;
    try {
      const file = await dataUrlToPngFile(
        cardDataUrl,
        `rdownloader-wrapped-${summary.year}.png`
      );
      if (file && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]);
        setCopiedKey('image');
        setTimeout(() => setCopiedKey(null), 2200);
        onNotify('Image PNG copiée dans le presse-papiers');
        return;
      }
    } catch {
      // Fallback below
    }
    handleDownloadCardPng();
  };

  const handleNativeShare = async () => {
    if (!cardDataUrl) return;
    const file = await dataUrlToPngFile(
      cardDataUrl,
      `rdownloader-wrapped-${summary.year}-${cardFormat}.png`
    );
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        const payload: ShareData = {
          title: `RDownloader Wrapped ${summary.year}`,
          text: customCaption,
          url: shareUrl,
        };
        if (file && navigator.canShare?.({ files: [file] })) {
          payload.files = [file];
        }
        await navigator.share(payload);
        onNotify('Partage ouvert');
        return;
      } catch {
        // User cancelled or unsupported in iframe
      }
    }
    await handleCopyText(customCaption, 'caption');
  };

  const handleCopyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
      onNotify('Texte de partage copié');
    } catch {
      // ignore in headless
    }
  };

  const handleExportLogs = (kind: 'csv' | 'json') => {
    const content =
      kind === 'csv' ? exportVolumeLogsCsv(filteredLogs) : exportVolumeLogsJson(filteredLogs);
    const mime =
      kind === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rdownloader-volume-logs-${logYearFilter}.${kind}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onNotify(`Journal exporté en ${kind.toUpperCase()}`);
  };

  const formatDate = (ts: number) =>
    new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));

  const STORY_CHAPTERS = [
    {
      index: '01',
      kicker: `Rétrospective annuelle · ${summary.year}`,
      headline: formatBytes(summary.totalBytes),
      subline: `téléchargés en ${summary.year} sur ${summary.totalFiles} transferts vérifiés`,
      detail: `Débit de pointe à ${formatSpeed(summary.peakSpeedBytesPerSec)} · Moyenne de ${formatSpeed(summary.avgSpeedBytesPerSec)} sur ${summary.activeDays} jours actifs.`,
    },
    {
      index: '02',
      kicker: `Votre mois record en ${summary.year}`,
      headline: summary.peakMonth ? summary.peakMonth.label : 'Aucune donnée',
      subline: summary.peakMonth
        ? `${formatBytes(summary.peakMonth.bytes)} transférés (${summary.peakMonth.sharePct}% de toute votre année)`
        : 'Lancez des téléchargements pour alimenter le récap.',
      detail:
        summary.topMonths.length > 1
          ? `Suivi de ${summary.topMonths
              .slice(1)
              .map((m) => `${m.label} (${formatBytes(m.bytes)})`)
              .join(' et ')}.`
          : 'Un mois unique concentrant votre trafic annuel.',
    },
    {
      index: '03',
      kicker: 'Hébergeur & format favoris',
      headline: summary.topHosters[0]?.name ?? 'Multi-hôtes',
      subline: summary.topHosters[0]
        ? `${formatBytes(summary.topHosters[0].bytes)} récupérés (${summary.topHosters[0].sharePct}% du trafic)`
        : 'Aucune source enregistrée',
      detail: summary.topCategories[0]
        ? `Catégorie n°1 : ${summary.topCategories[0].name} (${formatBytes(summary.topCategories[0].bytes)} · ${summary.topCategories[0].sharePct}%).`
        : '',
    },
    {
      index: '04',
      kicker: 'Votre profil RDownloader',
      headline: summary.personaTitle,
      subline: summary.personaSubtitle,
      detail: `Votre carte visuelle ${summary.year} est prête à être téléchargée ou partagée sur X, Bluesky, LinkedIn et Reddit.`,
    },
  ];

  const activeChapter = STORY_CHAPTERS[storyStep] ?? STORY_CHAPTERS[0];
  const inspectedMonth =
    hoveredMonth !== null ? summary.monthly[hoveredMonth] : summary.peakMonth;

  return (
    <div className="h-full overflow-auto bg-[#F3F5F8] dark:bg-[#090C12] p-5">
      <div className="max-w-6xl space-y-5">
        {/* Top Controls Bar: Tabs + Year Switcher + Quick Export */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Sections Logs et Récap annuel"
            className="flex flex-wrap sm:inline-flex items-center gap-0.5 p-1 rounded-lg bg-slate-200/75 dark:bg-[#111621] border border-slate-200/80 dark:border-white/[0.08] max-w-full"
          >
            {(
              [
                ['wrapped', 'Récap annuel (Wrapped)', Trophy],
                ['share', 'Image & Partage', Share2],
                ['logs', `Journal des logs (${logs.length})`, ListFilter],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activeTab === id}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
                  activeTab === id
                    ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2.5">
            <div
              role="group"
              aria-label="Choisir l'année du récapitulatif"
              className="inline-flex items-center p-0.5 rounded-lg bg-white dark:bg-[#111621] border border-slate-200/90 dark:border-white/[0.08]"
            >
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    setSelectedYear(yr);
                    setStoryStep(0);
                    setHoveredMonth(null);
                  }}
                  aria-pressed={selectedYear === yr}
                  className={`px-3 py-1.5 font-mono text-xs font-semibold tabular-nums rounded-md transition-colors whitespace-nowrap ${
                    selectedYear === yr
                      ? 'bg-[#D9531E] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>

            {activeTab !== 'share' && (
              <button
                type="button"
                onClick={() => setActiveTab('share')}
                className="rd-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Partager mon Wrapped {selectedYear}
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: ANNUAL WRAPPED RECAP */}
        {activeTab === 'wrapped' && (
          <div className="space-y-5">
            {/* Interactive Spotify-Wrapped Style Story Deck */}
            <section className="rounded-xl overflow-hidden border border-slate-200/90 dark:border-white/[0.1] bg-[#0B0F17] text-white relative">
              {/* Subtle top progress indicator bars (4 interactive chapters) */}
              <div className="px-6 pt-5 flex items-center gap-2">
                {STORY_CHAPTERS.map((chap, idx) => (
                  <button
                    key={chap.index}
                    type="button"
                    onClick={() => setStoryStep(idx)}
                    aria-label={`Chapitre ${idx + 1} : ${chap.kicker}`}
                    className="flex-1 h-1.5 rounded-full overflow-hidden bg-white/15 hover:bg-white/25 transition-colors"
                  >
                    <span
                      className={`block h-full rounded-full transition-all duration-300 ${
                        idx <= storyStep ? 'bg-[#E85D22] w-full' : 'w-0'
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div className="p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <div className="flex items-center gap-2 text-xs text-orange-400 font-mono">
                    <span>{activeChapter.index} / 04</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeChapter.kicker}</span>
                  </div>

                  <h2 className="font-display text-4xl sm:text-5xl font-bold tracking-tight font-mono tabular-nums text-white leading-none">
                    {activeChapter.headline}
                  </h2>

                  <p className="text-base sm:text-lg font-medium text-slate-200 max-w-2xl">
                    {activeChapter.subline}
                  </p>
                  {activeChapter.detail && (
                    <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
                      {activeChapter.detail}
                    </p>
                  )}

                  <div className="pt-3 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setStoryStep((s) => (s - 1 + STORY_CHAPTERS.length) % STORY_CHAPTERS.length)
                      }
                      aria-label="Chapitre précédent"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Précédent
                    </button>
                    <button
                      type="button"
                      onClick={() => setStoryStep((s) => (s + 1) % STORY_CHAPTERS.length)}
                      aria-label="Chapitre suivant"
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/15 bg-white/[0.06] text-slate-200 hover:bg-white/[0.12] transition-colors"
                    >
                      Suivant
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('share')}
                      className="rd-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg ms-1"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Générer l’image & partager
                    </button>
                  </div>
                </div>

                {/* Right KPI Summary Column inside Hero */}
                <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-s border-white/10 pt-5 lg:pt-0 lg:ps-6 space-y-3.5 text-xs">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-400">Cumul historique total</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-white">
                      {formatBytes(totalAllTimeBytes)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-400">Volume {summary.year}</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-orange-400">
                      {formatBytes(summary.totalBytes)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-400">Mois le plus chargé</span>
                    <span className="font-semibold text-white">
                      {summary.peakMonth
                        ? `${summary.peakMonth.label} (${formatBytes(summary.peakMonth.bytes)})`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-400">Débit de pointe</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      {formatSpeed(summary.peakSpeedBytesPerSec)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-slate-400">Session active en cours</span>
                    <span className="font-mono tabular-nums text-emerald-400">
                      +{formatBytes(liveSessionBytes)}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* 12-Month Volume Distribution Chart */}
            <section className="rd-surface rounded-xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
                <div>
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#D9531E]" />
                    Volume mensuel téléchargé en {summary.year}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    Les 3 mois les plus volumineux sont mis en évidence en orange. Survolez ou cliquez un mois pour son détail.
                  </p>
                </div>

                {inspectedMonth && (
                  <div className="text-right text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      {inspectedMonth.label} {summary.year}
                    </p>
                    <p className="font-mono tabular-nums text-[#C24515] dark:text-orange-400 font-semibold">
                      {formatBytes(inspectedMonth.bytes)} · {inspectedMonth.files}{' '}
                      {inspectedMonth.files > 1 ? 'fichiers' : 'fichier'} ({inspectedMonth.sharePct}%)
                    </p>
                  </div>
                )}
              </div>

              <div
                className="grid grid-cols-12 gap-2 sm:gap-3 items-end h-56 pt-4 px-1"
                role="list"
                aria-label={`Volume mensuel ${summary.year}`}
              >
                {summary.monthly.map((m) => {
                  const pct = m.bytes > 0 ? Math.max(8, (m.bytes / maxMonthBytes) * 100) : 3;
                  const isPeak = summary.peakMonth?.monthIndex === m.monthIndex;
                  const isTop3 = topMonthSet.has(m.monthIndex);
                  const isFocused = hoveredMonth === m.monthIndex;
                  return (
                    <button
                      key={m.monthIndex}
                      type="button"
                      role="listitem"
                      onMouseEnter={() => setHoveredMonth(m.monthIndex)}
                      onFocus={() => setHoveredMonth(m.monthIndex)}
                      onClick={() => setHoveredMonth(m.monthIndex)}
                      aria-label={`${m.label} ${summary.year} : ${formatBytes(m.bytes)}, ${m.files} fichiers`}
                      className="group flex flex-col items-center justify-end h-full gap-2 focus:outline-none"
                    >
                      <span
                        className={`font-mono text-[10px] tabular-nums transition-opacity ${
                          isPeak || isFocused
                            ? 'opacity-100 font-semibold text-slate-900 dark:text-white'
                            : 'opacity-0 group-hover:opacity-100 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {m.bytes > 0 ? formatBytes(m.bytes) : '0'}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-md transition-all duration-200 ${
                            isPeak
                              ? 'bg-[#D9531E] dark:bg-[#E85D22]'
                              : isTop3
                                ? 'bg-orange-400 dark:bg-orange-400/85'
                                : m.bytes > 0
                                  ? 'bg-slate-300 dark:bg-slate-700 group-hover:bg-slate-400 dark:group-hover:bg-slate-600'
                                  : 'bg-slate-200/70 dark:bg-white/[0.06]'
                          } ${isFocused ? 'ring-2 ring-[#D9531E] ring-offset-1 dark:ring-offset-[#111621]' : ''}`}
                          style={{ height: `${pct.toFixed(1)}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono text-[11px] ${
                          isPeak
                            ? 'font-bold text-[#C24515] dark:text-orange-400'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {m.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Bottom 2-Column Breakdown: Peak Months Podium + Top Hosters & Categories */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Top 3 Peak Months */}
              <section className="rd-surface rounded-xl p-5">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#D9531E]" />
                  Mois les plus volumineux ({summary.year})
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 mb-4">
                  Classement automatique généré à partir des logs de volume enregistrés.
                </p>

                {summary.topMonths.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                    Aucun téléchargement journalisé sur {summary.year}.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
                    {summary.topMonths.map((m, idx) => (
                      <div key={m.monthIndex} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`font-mono font-bold tabular-nums ${
                                idx === 0
                                  ? 'text-[#D9531E] dark:text-orange-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              0{idx + 1}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {m.label} {summary.year}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              · {m.files} {m.files > 1 ? 'fichiers' : 'fichier'}
                            </span>
                          </div>
                          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                            {formatBytes(m.bytes)}{' '}
                            <span className="text-slate-500 dark:text-slate-400 font-normal">
                              ({m.sharePct}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/[0.07] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              idx === 0 ? 'bg-[#D9531E]' : 'bg-orange-400/80'
                            }`}
                            style={{
                              width: `${Math.min(100, (m.bytes / maxMonthBytes) * 100).toFixed(1)}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Top Hosters & Categories */}
              <section className="rd-surface rounded-xl p-5">
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight">
                  Top hébergeurs & catégories ({summary.year})
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 mb-4">
                  Sources ayant fourni la plus grande part de votre bande passante.
                </p>

                <div className="divide-y divide-slate-200/70 dark:divide-white/[0.07]">
                  {summary.topHosters.map((h, idx) => (
                    <div
                      key={h.name}
                      className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          0{idx + 1}
                        </span>
                        <span className="font-medium text-slate-900 dark:text-white truncate">
                          {h.name}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          · {h.files} {h.files > 1 ? 'fichiers' : 'fichier'}
                        </span>
                      </div>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatBytes(h.bytes)}{' '}
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          ({h.sharePct}%)
                        </span>
                      </span>
                    </div>
                  ))}
                </div>

                {summary.topCategories.length > 0 && (
                  <div className="mt-4 pt-3.5 border-t border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {summary.topCategories.slice(0, 4).map((cat, idx) => (
                      <React.Fragment key={cat.name}>
                        {idx > 0 && <span aria-hidden="true">·</span>}
                        <span>
                          <strong className="text-slate-900 dark:text-slate-100">{cat.name}</strong>{' '}
                          <span className="font-mono tabular-nums">{cat.sharePct}%</span>
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: DEDICATED SHAREABLE IMAGE & SOCIAL LINKS */}
        {activeTab === 'share' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Generated High-DPI Share Card Preview */}
            <section className="lg:col-span-7 rd-surface rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight">
                    Image dédiée RDownloader Wrapped {summary.year}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                    {WRAPPED_CARD_FORMATS[cardFormat].ratioLabel} — générée à partir de vos logs réels.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Format selector */}
                  <div
                    role="group"
                    aria-label="Format de l'image générée"
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0D111A] border border-slate-200/80 dark:border-white/[0.08]"
                  >
                    {(Object.keys(WRAPPED_CARD_FORMATS) as WrappedCardFormat[]).map((fmt) => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setCardFormat(fmt)}
                        aria-pressed={cardFormat === fmt}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          cardFormat === fmt
                            ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {WRAPPED_CARD_FORMATS[fmt].label}
                      </button>
                    ))}
                  </div>

                  {/* Theme swatches */}
                  <div
                    role="group"
                    aria-label="Thème visuel de l'image"
                    className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0D111A] border border-slate-200/80 dark:border-white/[0.08]"
                  >
                    {THEME_OPTIONS.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => setCardTheme(th.id)}
                        aria-pressed={cardTheme === th.id}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          cardTheme === th.id
                            ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-2xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full border border-slate-400/50 shrink-0"
                          style={{ backgroundColor: th.swatch }}
                        />
                        {th.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Rendered Image Frame */}
              <div className="rounded-lg border border-slate-200/90 dark:border-white/[0.08] bg-slate-100 dark:bg-[#090C12] p-3 flex items-center justify-center min-h-[280px]">
                {cardDataUrl ? (
                  <img
                    src={cardDataUrl}
                    alt={`Carte RDownloader Wrapped ${summary.year} — ${formatBytes(summary.totalBytes)} téléchargés`}
                    className={`rounded-md shadow-lg border border-black/10 dark:border-white/10 ${
                      cardFormat === 'story'
                        ? 'max-h-[460px] w-auto'
                        : cardFormat === 'square'
                          ? 'max-h-[420px] w-auto'
                          : 'w-full h-auto'
                    }`}
                  />
                ) : (
                  <p className="text-xs text-slate-500">Génération de l’image en cours...</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadCardPng}
                  disabled={!cardDataUrl}
                  className="rd-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Télécharger l’image PNG
                </button>
                <button
                  type="button"
                  onClick={handleCopyCardImage}
                  disabled={!cardDataUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#171E2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  {copiedKey === 'image' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedKey === 'image' ? 'Image copiée' : 'Copier l’image'}
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  disabled={!cardDataUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-white/10 bg-white dark:bg-[#171E2E] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Partage rapide
                </button>
              </div>
            </section>

            {/* Right Column: Direct Social Network Share Links + Editable Caption */}
            <section className="lg:col-span-5 rd-surface rounded-xl p-5 space-y-5">
              <div>
                <h3 className="text-[15px] font-semibold text-slate-900 dark:text-white tracking-tight">
                  Partager sur vos réseaux
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Liens directs pré-remplis avec votre volume {summary.year} et votre mois record. Joignez l’image PNG téléchargée à votre publication.
                </p>
              </div>

              {/* Editable Share Caption */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="wrapped-share-caption"
                    className="text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Message de partage
                  </label>
                  <button
                    type="button"
                    onClick={() => handleCopyText(customCaption, 'caption')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#C24515] dark:text-orange-400 hover:underline"
                  >
                    {copiedKey === 'caption' ? (
                      <>
                        <Check className="w-3 h-3" />
                        Copié
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        Copier le texte
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="wrapped-share-caption"
                  rows={4}
                  value={customCaption}
                  onChange={(e) => setCustomCaption(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-white/10 bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#D9531E] leading-relaxed"
                />
              </div>

              {/* Real Social Network Intent Links */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Liens de partage directs ({shareLinks.length} plateformes)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {shareLinks.map((net) => (
                    <a
                      key={net.id}
                      href={net.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-[#D9531E]/60 hover:bg-orange-50/40 dark:hover:bg-orange-500/10 transition-colors"
                    >
                      <span>{net.label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-400 shrink-0" />
                    </a>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: COMPLETE VOLUME LOGS TABLE */}
        {activeTab === 'logs' && (
          <section className="rd-surface rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Filtrer les logs par année"
                  className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0D111A] border border-slate-200/80 dark:border-white/[0.08]"
                >
                  <button
                    type="button"
                    onClick={() => setLogYearFilter('all')}
                    aria-pressed={logYearFilter === 'all'}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      logYearFilter === 'all'
                        ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Toutes
                  </button>
                  {availableYears.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setLogYearFilter(yr)}
                      aria-pressed={logYearFilter === yr}
                      className={`px-2.5 py-1 font-mono text-xs font-medium rounded-md transition-colors ${
                        logYearFilter === yr
                          ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-2xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => handleExportLogs('csv')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Exporter CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportLogs('json')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Exporter JSON
                </button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  role="searchbox"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Filtrer fichier, hébergeur, format..."
                  aria-label="Filtrer les logs de volume"
                  className="w-full h-8 ps-8.5 pe-7 text-xs rounded-lg border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#D9531E]"
                />
                {logSearch && (
                  <button
                    type="button"
                    onClick={() => setLogSearch('')}
                    aria-label="Effacer le filtre"
                    className="absolute end-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/80 dark:bg-[#0D111A] text-slate-600 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Date</th>
                    <th className="py-2.5 px-4 font-medium">Fichier téléchargé</th>
                    <th className="py-2.5 px-4 font-medium">Hébergeur</th>
                    <th className="py-2.5 px-4 font-medium">Catégorie</th>
                    <th className="py-2.5 px-4 font-medium text-right">Débit moyen</th>
                    <th className="py-2.5 px-4 font-medium text-right">Volume</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.06]">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-10 px-4 text-center text-slate-500 dark:text-slate-400"
                      >
                        Aucune entrée ne correspond à votre filtre.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((entry) => (
                      <tr
                        key={entry.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-white/[0.025] transition-colors"
                      >
                        <td className="py-2.5 px-4 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDate(entry.timestamp)}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 max-w-xs truncate">
                          {entry.filename}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {entry.hosterName}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {entry.category}
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {formatSpeed(entry.avgSpeedBytesPerSec)}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold tabular-nums text-right text-slate-900 dark:text-white whitespace-nowrap">
                          {formatBytes(entry.bytes)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
