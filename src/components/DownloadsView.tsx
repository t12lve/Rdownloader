import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileDown,
  FolderOpen,
  Layers,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatBytes,
  formatEta,
  formatSpeed,
  summarizePackage,
} from '../core/downloadEngine';
import { exportPackagesToCrawljob } from '../core/jdContainers';
import type { TranslationDictionary } from '../core/i18n';
import type { DownloadItem, DownloadPackage, DownloadStatus, Priority } from '../core/types';

interface DownloadsViewProps {
  t: TranslationDictionary;
  packages: DownloadPackage[];
  engineRunning: boolean;
  speedHistory: number[];
  speedLimitKBps: number;
  onToggleEngine: () => void;
  onStopAll: () => void;
  onClearCompleted: () => void;
  onToggleExpand: (pkgId: string) => void;
  onToggleItemPause: (pkgId: string, itemId: string) => void;
  onRetryOrSwitchMirror: (pkgId: string, itemId: string) => void;
  onDeleteItem: (pkgId: string, itemId: string) => void;
  onDeletePackage: (pkgId: string) => void;
  onChangePackagePriority: (pkgId: string, priority: Priority) => void;
  onSelectMirror: (pkgId: string, itemId: string, mirrorIndex: number) => void;
  onOpenLinkGrabber: () => void;
}

type StatusFilter = 'all' | 'downloading' | 'queued' | 'completed' | 'error';

function renderStatusCell(status: DownloadStatus, labels: Record<DownloadStatus, string>) {
  switch (status) {
    case 'downloading':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#D9531E] dark:text-orange-400 whitespace-nowrap">
          <ArrowDown className="w-3.5 h-3.5 shrink-0" />
          {labels[status]}
        </span>
      );
    case 'completed':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          {labels[status]}
        </span>
      );
    case 'error':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400 whitespace-nowrap">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          {labels[status]}
        </span>
      );
    case 'extracting':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">
          <Archive className="w-3.5 h-3.5 shrink-0" />
          {labels[status]}
        </span>
      );
    case 'paused':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
          <Pause className="w-3.5 h-3.5 shrink-0" />
          {labels[status]}
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          {labels[status]}
        </span>
      );
  }
}

export const DownloadsView: React.FC<DownloadsViewProps> = ({
  t,
  packages,
  engineRunning,
  speedHistory,
  speedLimitKBps,
  onToggleEngine,
  onStopAll,
  onClearCompleted,
  onToggleExpand,
  onToggleItemPause,
  onRetryOrSwitchMirror,
  onDeleteItem,
  onDeletePackage,
  onChangePackagePriority,
  onSelectMirror,
  onOpenLinkGrabber,
}) => {
  const STATUS_LABELS: Record<DownloadStatus, string> = {
    downloading: t.statusDownloading,
    queued: t.statusQueued,
    paused: t.statusPaused,
    extracting: t.statusExtracting,
    completed: t.statusCompleted,
    error: t.statusError,
    stopped: t.statusStopped,
  };

  const PRIORITY_LABELS: Record<Priority, string> = {
    high: t.priorityHigh,
    normal: t.priorityNormal,
    low: t.priorityLow,
  };
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedRef, setSelectedRef] = useState<{ pkgId: string; itemId: string } | null>(null);

  const globalStats = useMemo(() => {
    let totalBytes = 0;
    let downloadedBytes = 0;
    let speed = 0;
    let activeFiles = 0;
    let totalFiles = 0;
    let completedFiles = 0;
    let errorFiles = 0;

    for (const pkg of packages) {
      const s = summarizePackage(pkg);
      totalBytes += s.totalBytes;
      downloadedBytes += s.downloadedBytes;
      speed += s.totalSpeedBytesPerSec;
      activeFiles += s.activeCount;
      completedFiles += s.completedCount;
      errorFiles += s.errorCount;
      totalFiles += pkg.items.length;
    }

    const remaining = Math.max(0, totalBytes - downloadedBytes);
    const eta = speed > 0 ? Math.ceil(remaining / speed) : null;

    return {
      totalBytes,
      downloadedBytes,
      speed,
      activeFiles,
      totalFiles,
      completedFiles,
      errorFiles,
      eta,
    };
  }, [packages]);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages
      .map((pkg) => {
        const pkgMatchesSearch =
          !q ||
          pkg.name.toLowerCase().includes(q) ||
          pkg.destinationDir.toLowerCase().includes(q);
        const matchingItems = pkg.items.filter((item) => {
          const statusOk =
            filter === 'all' ||
            (filter === 'downloading' && (item.status === 'downloading' || item.status === 'extracting')) ||
            (filter === 'queued' && (item.status === 'queued' || item.status === 'paused' || item.status === 'stopped')) ||
            (filter === 'completed' && item.status === 'completed') ||
            (filter === 'error' && item.status === 'error');
          if (!statusOk) return false;
          if (pkgMatchesSearch) return true;
          return (
            item.filename.toLowerCase().includes(q) ||
            item.hosterName.toLowerCase().includes(q) ||
            item.category.toLowerCase().includes(q)
          );
        });
        return { pkg, items: matchingItems };
      })
      .filter(({ items }) => items.length > 0);
  }, [packages, filter, search]);

  const inspected = useMemo(() => {
    if (!selectedRef) return null;
    const pkg = packages.find((p) => p.id === selectedRef.pkgId);
    if (!pkg) return null;
    const item = pkg.items.find((i) => i.id === selectedRef.itemId);
    if (!item) return null;
    return { pkg, item };
  }, [packages, selectedRef]);

  const sparklinePath = useMemo(() => {
    const points = speedHistory.length > 1 ? speedHistory : [0, 0];
    const maxVal = Math.max(...points, 1024 * 1024);
    const width = 180;
    const height = 38;
    const coordPairs = points.map((v, idx) => {
      const x = (idx / Math.max(1, points.length - 1)) * width;
      const y = height - (v / maxVal) * (height - 8) - 4;
      return { x, y };
    });
    const coords = coordPairs.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`);
    const last = coordPairs[coordPairs.length - 1] ?? { x: width, y: height - 4 };
    return {
      line: `M ${coords.join(' L ')}`,
      area: `M 0,${height} L ${coords.join(' L ')} L ${width},${height} Z`,
      lastX: last.x,
      lastY: last.y,
    };
  }, [speedHistory]);

  const globalProgressPct =
    globalStats.totalBytes > 0
      ? Math.min(100, (globalStats.downloadedBytes / globalStats.totalBytes) * 100)
      : 0;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border-b border-slate-200/90 dark:border-white/[0.08] bg-white dark:bg-[#111621]">
        <div className="px-5 py-4 border-e border-b lg:border-b-0 border-slate-200/80 dark:border-white/[0.07] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.metricGlobalSpeed}
            </p>
            <p className="text-[21px] leading-tight font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-1">
              {formatSpeed(globalStats.speed)}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 truncate">
              {speedLimitKBps > 0 ? `${formatBytes(speedLimitKBps * 1024)}/s` : t.metricUnlimited}
            </p>
          </div>
          <svg
            width="96"
            height="38"
            viewBox="0 0 180 38"
            className="hidden sm:block shrink-0 overflow-visible"
            aria-label="Courbe de débit temps réel"
          >
            <defs>
              <linearGradient id="rd-spark-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#D9531E" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#D9531E" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={sparklinePath.area} fill="url(#rd-spark-fill)" />
            <path
              d={sparklinePath.line}
              fill="none"
              stroke="#D9531E"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx={sparklinePath.lastX} cy={sparklinePath.lastY} r="3" fill="#D9531E" />
          </svg>
        </div>

        <div className="px-5 py-4 lg:border-e border-b lg:border-b-0 border-slate-200/80 dark:border-white/[0.07]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.metricTotalProgress}
            </p>
            <span className="font-mono text-xs tabular-nums font-medium text-slate-600 dark:text-slate-300">
              {globalProgressPct.toFixed(0)}%
            </span>
          </div>
          <p className="text-[21px] leading-tight font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-1 truncate">
            {formatBytes(globalStats.downloadedBytes)}{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              / {formatBytes(globalStats.totalBytes)}
            </span>
          </p>
          <div className="mt-2 flex items-center gap-2.5">
            <div className="flex-1 h-1.5 rounded-full bg-slate-200/90 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-[#D9531E] rounded-full transition-all duration-300"
                style={{ width: `${globalProgressPct.toFixed(1)}%` }}
              />
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {t.metricEta} : {formatEta(globalStats.eta)}
            </span>
          </div>
        </div>

        <div className="px-5 py-4 border-e border-slate-200/80 dark:border-white/[0.07]">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {t.metricActiveTransfers}
          </p>
          <p className="text-[21px] leading-tight font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-white mt-1">
            {globalStats.activeFiles}{' '}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              / {globalStats.totalFiles}
            </span>
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {packages.length} {packages.length > 1 ? 'paquets' : 'paquet'} · {globalStats.completedFiles}{' '}
            {t.filterCompleted.toLowerCase()}
          </p>
        </div>

        <div className="px-5 py-4 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              {t.metricQueueState}
            </p>
            <p className="text-[21px] leading-tight font-display font-semibold tracking-tight text-slate-900 dark:text-white mt-1 flex items-center gap-2">
              {engineRunning ? (
                <Play className="w-4 h-4 text-[#D9531E] dark:text-orange-400 shrink-0" />
              ) : (
                <Pause className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              )}
              <span className="truncate">{engineRunning ? t.engineRunning : t.enginePaused}</span>
            </p>
            <p
              className={`text-xs mt-1 ${
                globalStats.errorFiles > 0
                  ? 'text-red-600 dark:text-red-400 font-medium'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {globalStats.errorFiles > 0 ? `${globalStats.errorFiles} · ${t.filterError}` : 'Nominal'}
            </p>
          </div>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5 border-b border-slate-200/90 dark:border-white/[0.08] bg-[#F3F5F8] dark:bg-[#0D111A]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleEngine}
            className="rd-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
          >
            {engineRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {engineRunning ? t.btnPause : t.btnStart}
          </button>

          <button
            type="button"
            onClick={onStopAll}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors whitespace-nowrap shrink-0 shadow-2xs"
          >
            <Square className="w-3.5 h-3.5" />
            {t.btnStopAll}
          </button>

          <button
            type="button"
            onClick={onClearCompleted}
            disabled={globalStats.completedFiles === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.18] disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 shadow-2xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.btnClearCompleted}
          </button>

          <button
            type="button"
            disabled={packages.length === 0}
            onClick={() => {
              const content = exportPackagesToCrawljob(packages);
              const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'rdownloader-queue.crawljob';
              document.body.appendChild(a);
              a.click();
              document.body.removeChild(a);
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
            title="Exporter la file active au format JDownloader (.crawljob)"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.18] disabled:opacity-45 disabled:pointer-events-none transition-colors whitespace-nowrap shrink-0 shadow-2xs"
          >
            <FileDown className="w-3.5 h-3.5" />
            .crawljob
          </button>

          <div
            role="tablist"
            aria-label="Filtrer les téléchargements par statut"
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/75 dark:bg-[#161C29] border border-slate-200/60 dark:border-white/[0.06] sm:ms-1"
          >
            {(
              [
                ['all', t.filterAll],
                ['downloading', t.filterDownloading],
                ['queued', t.filterQueued],
                ['completed', t.filterCompleted],
                ['error', t.filterError],
              ] as [StatusFilter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                onClick={() => setFilter(key)}
                className={`px-2 py-1 text-xs font-medium rounded-md transition-all duration-150 whitespace-nowrap shrink-0 ${
                  filter === key
                    ? 'bg-white dark:bg-[#232C40] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full sm:w-52">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchDownloadsPlaceholder}
            aria-label={t.searchDownloadsPlaceholder}
            className="w-full h-8 ps-8.5 pe-7 text-xs rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400 hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Effacer la recherche"
              className="absolute end-2 top-1/2 -translate-y-1/2 p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Tree-Table + Responsive File Inspector */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 overflow-auto bg-white dark:bg-[#111621]">
          {filteredPackages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08] flex items-center justify-center mb-3.5">
                <FolderOpen className="w-6 h-6 text-slate-400 dark:text-slate-400" />
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {packages.length === 0
                  ? 'Aucun téléchargement dans la file'
                  : 'Aucun résultat pour ce filtre'}
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 max-w-md mt-1.5 leading-relaxed">
                {packages.length === 0
                  ? 'Ajoutez des liens bruts, pages web ou listes de miroirs dans le Collecteur intelligent pour créer des paquets automatiquement.'
                  : 'Modifiez votre recherche ou revenez sur l’onglet « Tous » pour afficher l’ensemble des paquets.'}
              </p>
              {packages.length === 0 ? (
                <button
                  type="button"
                  onClick={onOpenLinkGrabber}
                  className="rd-btn-primary mt-5 inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Ouvrir le Collecteur intelligent
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setSearch('');
                  }}
                  className="mt-5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.06] transition-colors"
                >
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse text-left min-w-[780px]">
              <thead className="sticky top-0 z-10 bg-[#F8FAFC] dark:bg-[#0D111A] border-b border-slate-200/90 dark:border-white/[0.08]">
                <tr className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  <th className="py-2.5 ps-4 pe-3 font-medium">{t.colPackageFile}</th>
                  <th className="py-2.5 px-3 font-medium w-36">{t.colHoster}</th>
                  <th className="py-2.5 px-3 font-medium text-right w-28">{t.colSize}</th>
                  <th className="py-2.5 px-3 font-medium w-44">{t.colProgress}</th>
                  <th className="py-2.5 px-3 font-medium text-right w-28">{t.colSpeed}</th>
                  <th className="py-2.5 px-3 font-medium text-right w-20">{t.colEta}</th>
                  <th className="py-2.5 px-3 font-medium w-28">{t.colStatus}</th>
                  <th className="py-2.5 ps-2 pe-4 font-medium text-right w-28">{t.colActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/75 dark:divide-white/[0.06] text-[13px]">
                {filteredPackages.map(({ pkg, items }) => {
                  const summary = summarizePackage(pkg);
                  return (
                    <React.Fragment key={pkg.id}>
                      {/* Package Row */}
                      <tr className="bg-slate-50/90 dark:bg-[#161C29]/90 hover:bg-slate-100/80 dark:hover:bg-[#1B2333] transition-colors duration-150">
                        <td className="py-3 ps-4 pe-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => onToggleExpand(pkg.id)}
                              aria-expanded={pkg.expanded}
                              aria-label={`${pkg.expanded ? 'Replier' : 'Déplier'} le paquet ${pkg.name}`}
                              className="p-1.5 -ms-1 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors"
                            >
                              {pkg.expanded ? (
                                <ChevronDown className="w-4 h-4" />
                              ) : (
                                <ChevronRight className="w-4 h-4" />
                              )}
                            </button>
                            <div className="min-w-0">
                              <div className="font-semibold text-[13.5px] text-slate-900 dark:text-white truncate">
                                {pkg.name}
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
                                {items.length} fichier{items.length > 1 ? 's' : ''}
                                <span aria-hidden="true"> · </span>
                                Priorité {PRIORITY_LABELS[pkg.priority]}
                                {pkg.autoExtract && (
                                  <>
                                    <span aria-hidden="true"> · </span>
                                    {pkg.extracted ? 'Extrait' : 'Extraction auto'}
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-400 truncate max-w-[140px]">
                          {pkg.matchedRules.length > 0 ? pkg.matchedRules[0] : 'Routage standard'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                          {formatBytes(summary.totalBytes)}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/[0.1] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  summary.status === 'completed'
                                    ? 'bg-emerald-600 dark:bg-emerald-500'
                                    : summary.status === 'error'
                                      ? 'bg-red-500'
                                      : 'bg-[#D9531E]'
                                }`}
                                style={{ width: `${summary.progressPercent.toFixed(1)}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 w-9 text-right">
                              {summary.progressPercent.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums font-medium text-slate-800 dark:text-slate-100">
                          {formatSpeed(summary.totalSpeedBytesPerSec)}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {formatEta(summary.etaSeconds)}
                        </td>
                        <td className="py-3 px-3">{renderStatusCell(summary.status, STATUS_LABELS)}</td>
                        <td className="py-3 ps-2 pe-4 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onChangePackagePriority(
                                  pkg.id,
                                  pkg.priority === 'high' ? 'normal' : 'high'
                                )
                              }
                              aria-label={`Changer priorité de ${pkg.name}`}
                              title={pkg.priority === 'high' ? 'Passer en priorité Normale' : 'Passer en priorité Haute'}
                              className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors"
                            >
                              {pkg.priority === 'high' ? (
                                <ArrowDown className="w-3.5 h-3.5" />
                              ) : (
                                <ArrowUp className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeletePackage(pkg.id)}
                              aria-label={`Supprimer le paquet ${pkg.name}`}
                              title="Supprimer le paquet"
                              className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Individual File Rows */}
                      {pkg.expanded &&
                        items.map((item) => {
                          const pct =
                            item.sizeBytes > 0
                              ? Math.min(100, (item.downloadedBytes / item.sizeBytes) * 100)
                              : 0;
                          const remaining = Math.max(0, item.sizeBytes - item.downloadedBytes);
                          const itemEta =
                            item.speedBytesPerSec > 0
                              ? Math.ceil(remaining / item.speedBytesPerSec)
                              : null;
                          const isSelected =
                            selectedRef?.pkgId === pkg.id && selectedRef?.itemId === item.id;

                          return (
                            <tr
                              key={item.id}
                              className={`transition-colors duration-150 ${
                                isSelected
                                  ? 'bg-orange-50/75 dark:bg-orange-500/12'
                                  : 'hover:bg-slate-50/90 dark:hover:bg-white/[0.03]'
                              }`}
                            >
                              <td className="py-2.5 ps-11 pe-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedRef(isSelected ? null : { pkgId: pkg.id, itemId: item.id })
                                  }
                                  className="text-left block w-full min-w-0 group rounded-sm"
                                >
                                  <div className="text-[13px] font-medium text-slate-900 dark:text-slate-100 group-hover:text-[#D9531E] dark:group-hover:text-orange-400 transition-colors truncate">
                                    {item.filename}
                                  </div>
                                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                    {item.category}
                                    <span aria-hidden="true"> · </span>
                                    {item.chunks} segment{item.chunks > 1 ? 's' : ''}
                                    {item.mirrors.length > 1 && (
                                      <>
                                        <span aria-hidden="true"> · </span>
                                        {item.mirrors.length} miroirs
                                      </>
                                    )}
                                    {item.verifyChecksum && (
                                      <>
                                        <span aria-hidden="true"> · </span>
                                        SHA-256
                                      </>
                                    )}
                                  </div>
                                  {item.errorMessage && (
                                    <div className="text-xs text-red-600 dark:text-red-400 mt-0.5 truncate">
                                      {item.errorMessage}
                                    </div>
                                  )}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 text-xs text-slate-700 dark:text-slate-300 truncate max-w-[140px]">
                                {item.hosterName}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                                {formatBytes(item.sizeBytes)}
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2.5">
                                  <div className="flex-1 flex gap-0.5 h-1.5">
                                    {item.chunkProgress.slice(0, 8).map((cp, idx) => (
                                      <div
                                        key={idx}
                                        className="flex-1 rounded-[2px] bg-slate-200 dark:bg-white/[0.1] overflow-hidden"
                                      >
                                        <div
                                          className={`h-full transition-all duration-300 ${
                                            item.status === 'completed'
                                              ? 'bg-emerald-600 dark:bg-emerald-500'
                                              : item.status === 'error'
                                                ? 'bg-red-500'
                                                : 'bg-[#D9531E]'
                                          }`}
                                          style={{ width: `${Math.round(cp * 100)}%` }}
                                        />
                                      </div>
                                    ))}
                                  </div>
                                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 w-9 text-right">
                                    {pct.toFixed(0)}%
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-200">
                                {formatSpeed(item.speedBytesPerSec)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                                {formatEta(itemEta)}
                              </td>
                              <td className="py-2.5 px-3">{renderStatusCell(item.status, STATUS_LABELS)}</td>
                              <td className="py-2.5 ps-2 pe-4 text-right">
                                <div className="inline-flex items-center gap-1">
                                  {item.status === 'error' ? (
                                    <button
                                      type="button"
                                      onClick={() => onRetryOrSwitchMirror(pkg.id, item.id)}
                                      aria-label={`Basculer sur le miroir de secours pour ${item.filename}`}
                                      title={
                                        item.mirrors.length > 1
                                          ? 'Basculer vers le miroir suivant'
                                          : 'Réessayer le téléchargement'
                                      }
                                      className="p-1.5 rounded-md text-[#D9531E] dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-500/15 transition-colors"
                                    >
                                      <RefreshCw className="w-3.5 h-3.5" />
                                    </button>
                                  ) : item.status !== 'completed' ? (
                                    <button
                                      type="button"
                                      onClick={() => onToggleItemPause(pkg.id, item.id)}
                                      aria-label={`${
                                        item.status === 'paused' || item.status === 'stopped'
                                          ? 'Reprendre'
                                          : 'Mettre en pause'
                                      } ${item.filename}`}
                                      className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.08] transition-colors"
                                    >
                                      {item.status === 'paused' || item.status === 'stopped' ? (
                                        <Play className="w-3.5 h-3.5" />
                                      ) : (
                                        <Pause className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    onClick={() => onDeleteItem(pkg.id, item.id)}
                                    aria-label={`Retirer ${item.filename}`}
                                    className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/15 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Contextual File Inspector Drawer (Docked on 2xl, Slide-over on smaller screens) */}
        {inspected && (
          <>
            <button
              type="button"
              aria-label="Fermer l'inspecteur"
              onClick={() => setSelectedRef(null)}
              className="2xl:hidden absolute inset-0 z-20 bg-slate-950/40 backdrop-blur-[1px]"
            />
            <aside
              aria-label="Inspecteur de fichier"
              className="absolute inset-y-0 end-0 z-30 2xl:static 2xl:z-auto flex w-84 max-w-[90vw] shrink-0 flex-col border-s border-slate-200/90 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0D111A] shadow-2xl 2xl:shadow-none overflow-y-auto"
            >
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200/80 dark:border-white/[0.08]">
                <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-white">
                  Inspecteur du transfert
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedRef(null)}
                  aria-label="Fermer l'inspecteur"
                  className="p-1.5 rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-white/[0.08] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-5 text-xs">
                <div>
                  <p className="text-slate-500 dark:text-slate-400 mb-1">Fichier</p>
                  <p className="font-mono text-slate-900 dark:text-white break-all font-medium leading-relaxed">
                    {inspected.item.filename}
                  </p>
                </div>

                <div>
                  <p className="text-slate-500 dark:text-slate-400 mb-1">Dossier de destination</p>
                  <p className="font-mono text-slate-700 dark:text-slate-300 break-all leading-relaxed">
                    {inspected.pkg.destinationDir}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" />
                      Segments HTTP Range ({inspected.item.chunks})
                    </span>
                    <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatBytes(inspected.item.downloadedBytes)} / {formatBytes(inspected.item.sizeBytes)}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {inspected.item.chunkProgress.map((val, idx) => (
                      <div key={idx} className="space-y-1">
                        <div className="h-2 rounded-xs bg-slate-200 dark:bg-white/[0.1] overflow-hidden">
                          <div
                            className="h-full bg-[#D9531E] transition-all duration-300"
                            style={{ width: `${Math.round(val * 100)}%` }}
                          />
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400 text-center">
                          #{idx + 1} · {Math.round(val * 100)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-slate-600 dark:text-slate-400 mb-2">
                    Sources et miroirs ({inspected.item.mirrors.length})
                  </p>
                  <div className="space-y-2">
                    {inspected.item.mirrors.map((mirror, idx) => {
                      const isActive = idx === inspected.item.activeMirrorIndex;
                      return (
                        <button
                          key={`${mirror.url}_${idx}`}
                          type="button"
                          onClick={() => onSelectMirror(inspected.pkg.id, inspected.item.id, idx)}
                          className={`w-full text-left p-3 rounded-lg border transition-all duration-150 ${
                            isActive
                              ? 'border-[#D9531E] bg-white dark:bg-[#161C29] ring-1 ring-inset ring-[#D9531E]/25'
                              : 'border-slate-200 dark:border-white/[0.08] bg-white/70 dark:bg-[#111621] hover:border-slate-300 dark:hover:border-white/[0.18]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-900 dark:text-white">
                              {mirror.hosterName}
                            </span>
                            <span
                              className={`text-[11px] ${
                                isActive
                                  ? 'text-[#D9531E] dark:text-orange-400 font-medium'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {isActive ? 'Source active' : 'Utiliser'}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400 truncate mt-1">
                            {mirror.url}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {inspected.item.verifyChecksum && (
                  <div>
                    <p className="text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      Empreinte SHA-256
                    </p>
                    <p className="font-mono text-[11px] text-slate-700 dark:text-slate-300 break-all bg-white dark:bg-[#111621] p-2.5 rounded-lg border border-slate-200/90 dark:border-white/[0.08]">
                      {inspected.item.sha256 ?? 'Calculée automatiquement à la fin du transfert'}
                    </p>
                  </div>
                )}
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
};
