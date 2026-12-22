import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardCheck,
  Coffee,
  Download,
  Feather,
  FileCode2,
  Gauge,
  Globe,
  HardDrive,
  Laptop,
  Loader2,
  Monitor,
  Moon,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Terminal,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  buildProfilePresets,
  detectActiveProfile,
  formatSpeedLimitLabel,
  recommendProfileFromBenchmark,
  type BenchmarkMetrics,
  type PerformanceProfileId,
} from '../core/benchmark';
import { runSystemBenchmark, type BenchmarkProgress } from '../core/benchmarkRunner';
import { SUPPORTED_LANGUAGES, type LanguageCode, type TranslationDictionary } from '../core/i18n';
import {
  generateOsAssociationFile,
  JD_FILE_ASSOCIATIONS,
} from '../core/jdContainers';
import { getWakeLockStatusLabel, type WakeLockStatus } from '../core/powerGuard';
import { OS_PRESET_PATHS } from '../core/seedData';
import type { AppSettings, OsPlatform } from '../core/types';

interface SettingsViewProps {
  settings: AppSettings;
  t: TranslationDictionary;
  benchmarkMetrics: BenchmarkMetrics | null;
  wakeLockStatus: WakeLockStatus;
  clipboardCaptures: number;
  onSaveBenchmark: (metrics: BenchmarkMetrics) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetWorkspace: () => void;
}

interface SwitchRowProps {
  id: string;
  checked: boolean;
  disabled?: boolean;
  title: string;
  description: string;
  meta?: string;
  onChange: (checked: boolean) => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({
  id,
  checked,
  disabled,
  title,
  description,
  meta,
  onChange,
}) => (
  <div
    className={`flex items-start justify-between gap-4 py-3 first:pt-1 last:pb-1 ${
      disabled ? 'opacity-50' : ''
    }`}
  >
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="block text-[13px] font-medium text-slate-900 dark:text-slate-100 cursor-pointer"
      >
        {title}
      </label>
      <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
        {description}
      </p>
      {meta && (
        <p className="text-[11.5px] font-mono text-slate-500 dark:text-slate-400 mt-1">{meta}</p>
      )}
    </div>
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 mt-0.5 ${
        checked
          ? 'bg-[#D9531E] border-[#D9531E]'
          : 'bg-slate-200 dark:bg-[#242E42] border-slate-300/80 dark:border-white/[0.12]'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </button>
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  t,
  benchmarkMetrics,
  wakeLockStatus,
  clipboardCaptures,
  onSaveBenchmark,
  onUpdateSettings,
  onResetWorkspace,
}) => {
  const [runningBench, setRunningBench] = useState(false);
  const [benchProgress, setBenchProgress] = useState<BenchmarkProgress | null>(null);
  const [showAssocPreview, setShowAssocPreview] = useState(false);

  const recommendation = useMemo(
    () => (benchmarkMetrics ? recommendProfileFromBenchmark(benchmarkMetrics) : null),
    [benchmarkMetrics]
  );

  const profiles = useMemo(
    () => recommendation?.profiles ?? buildProfilePresets(null),
    [recommendation]
  );

  const activeProfile = useMemo(
    () => detectActiveProfile(settings, profiles),
    [settings, profiles]
  );

  const associationArtifact = useMemo(
    () => generateOsAssociationFile(settings.platform, settings.associatedExtensions),
    [settings.platform, settings.associatedExtensions]
  );

  const handlePlatformChange = (platform: OsPlatform) => {
    onUpdateSettings({
      platform,
      baseDownloadDir: OS_PRESET_PATHS[platform],
    });
  };

  const handleApplyProfile = (profileId: PerformanceProfileId) => {
    const spec = profiles[profileId];
    onUpdateSettings({
      maxConcurrentDownloads: spec.maxConcurrentDownloads,
      maxChunksPerFile: spec.maxChunksPerFile,
      speedLimitKBps: spec.speedLimitKBps,
    });
  };

  const handleToggleExtension = (ext: string) => {
    const exists = settings.associatedExtensions.includes(ext);
    const next = exists
      ? settings.associatedExtensions.filter((e) => e !== ext)
      : [...settings.associatedExtensions, ext];
    onUpdateSettings({ associatedExtensions: next });
  };

  const handleDownloadAssociationArtifact = () => {
    const blob = new Blob([associationArtifact.content], { type: associationArtifact.mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = associationArtifact.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleRunBenchmark = async () => {
    if (runningBench) return;
    setRunningBench(true);
    try {
      const metrics = await runSystemBenchmark((progress) => {
        setBenchProgress(progress);
      });
      onSaveBenchmark(metrics);
    } finally {
      setRunningBench(false);
    }
  };

  const profileOrder: {
    id: PerformanceProfileId;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'discret', icon: Feather },
    { id: 'moyen', icon: SlidersHorizontal },
    { id: 'max', icon: Zap },
  ];

  const isRecommendedApplied =
    recommendation !== null && activeProfile === recommendation.recommendedProfile;

  const osLabels: Record<OsPlatform, string> = {
    windows: 'Windows',
    linux: 'Linux',
    macos: 'macOS',
  };

  return (
    <div className="h-full overflow-auto bg-[#F3F5F8] dark:bg-[#090C12] p-5 lg:p-6">
      <div className="max-w-4xl space-y-6 text-xs">
        {/* Network, Performance Profiles & Hardware Benchmark */}
        <section className="rd-surface rounded-xl p-5 lg:p-6 space-y-5">
          <div className="flex flex-wrap md:flex-nowrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
                {t.stNetworkTitle}
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Choisissez un profil (Discret, Moyen, Max) ou lancez le benchmark disque/SSD et connexion pour obtenir le réglage optimal.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunBenchmark}
              disabled={runningBench}
              className="rd-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-70 whitespace-nowrap shrink-0"
            >
              {runningBench ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Benchmark en cours...
                </>
              ) : (
                <>
                  <Gauge className="w-3.5 h-3.5" />
                  {benchmarkMetrics ? 'Relancer le benchmark' : 'Lancer le benchmark'}
                </>
              )}
            </button>
          </div>

          {/* Live Benchmark Progress */}
          {runningBench && benchProgress && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#090C12] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
                  {benchProgress.label}
                </span>
                <span className="font-mono tabular-nums text-[#D9531E] dark:text-orange-400 font-semibold">
                  {benchProgress.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-white/[0.1] overflow-hidden">
                <div
                  className="h-full bg-[#D9531E] rounded-full transition-all duration-200"
                  style={{ width: `${benchProgress.percent}%` }}
                />
              </div>
            </div>
          )}

          {/* Benchmark Results & Recommendation */}
          {!runningBench && benchmarkMetrics && recommendation && (
            <div className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0D111A] overflow-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-white/[0.07]">
                <div className="p-4">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <HardDrive className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Stockage détecté</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
                    {benchmarkMetrics.storageLabel}
                  </p>
                  <p className="font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
                    {benchmarkMetrics.diskWriteMBps} Mo/s · {(benchmarkMetrics.diskRandomIops / 1000).toFixed(1)}k IOPS
                  </p>
                </div>

                <div className="p-4">
                  <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                    <Wifi className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Connexion mesurée</span>
                  </div>
                  <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-white mt-1.5">
                    {benchmarkMetrics.networkDownloadMbps} Mbit/s
                  </p>
                  <p className="font-mono tabular-nums text-slate-600 dark:text-slate-400 mt-1">
                    {benchmarkMetrics.networkLatencyMs} ms latence · ±{benchmarkMetrics.networkJitterMs} ms gigue
                  </p>
                </div>

                <div className="p-4 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center gap-1.5 text-[#D9531E] dark:text-orange-400 font-medium">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Profil recommandé</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
                      {profiles[recommendation.recommendedProfile].label}
                      <span className="font-normal text-slate-500 dark:text-slate-400 ms-1.5 font-mono text-[11px]">
                        ({benchmarkMetrics.cpuCores} cœurs)
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleApplyProfile(recommendation.recommendedProfile)}
                    disabled={isRecommendedApplied}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
                      isRecommendedApplied
                        ? 'bg-emerald-50 dark:bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                        : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white'
                    }`}
                  >
                    {isRecommendedApplied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Réglage optimal appliqué
                      </>
                    ) : (
                      'Appliquer le réglage recommandé'
                    )}
                  </button>
                </div>
              </div>
              <div className="px-4 py-3 border-t border-slate-200/80 dark:border-white/[0.07] text-[12.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                {recommendation.rationale}
              </div>
            </div>
          )}

          {/* 3 Performance Profiles: Discret, Moyen, Max */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-slate-800 dark:text-slate-200">
                Profils de performance
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400">
                {activeProfile === 'custom'
                  ? 'Réglage personnalisé'
                  : `Profil actif : ${profiles[activeProfile].label}`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {profileOrder.map(({ id, icon: Icon }) => {
                const spec = profiles[id];
                const isActive = activeProfile === id;
                const isSuggested = recommendation?.recommendedProfile === id;

                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleApplyProfile(id)}
                    className={`p-4 rounded-xl border text-left transition-all duration-150 flex flex-col justify-between gap-3 ${
                      isActive
                        ? 'border-[#D9531E] bg-orange-50/75 dark:bg-orange-500/12 ring-1 ring-inset ring-[#D9531E]/25'
                        : 'border-slate-200/90 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0D111A] hover:border-slate-300 dark:hover:border-white/[0.18]'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive
                                ? 'text-[#D9531E] dark:text-orange-400'
                                : 'text-slate-500 dark:text-slate-400'
                            }`}
                          />
                          <span
                            className={`font-display font-semibold text-sm ${
                              isActive
                                ? 'text-[#C24515] dark:text-orange-300'
                                : 'text-slate-900 dark:text-white'
                            }`}
                          >
                            {spec.label}
                          </span>
                          {isSuggested && (
                            <span className="text-[11px] font-medium text-[#D9531E] dark:text-orange-400">
                              · Recommandé
                            </span>
                          )}
                        </div>
                        {isActive && (
                          <Check className="w-4 h-4 text-[#D9531E] dark:text-orange-400 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-snug">
                        {spec.tagline}
                      </p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-200/80 dark:border-white/[0.07] font-mono text-[11.5px] tabular-nums text-slate-700 dark:text-slate-300">
                      {spec.maxConcurrentDownloads} sim. · {spec.maxChunksPerFile} seg. ·{' '}
                      {formatSpeedLimitLabel(spec.speedLimitKBps)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fine-Tuning Sliders & Bandwidth Limit */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-3 border-t border-slate-200/80 dark:border-white/[0.08]">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="settings-concurrent"
                  className="text-[12.5px] font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.stConcurrentLabel}
                </label>
                <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                  {settings.maxConcurrentDownloads}
                </span>
              </div>
              <input
                id="settings-concurrent"
                type="range"
                min={1}
                max={8}
                value={settings.maxConcurrentDownloads}
                onChange={(e) => onUpdateSettings({ maxConcurrentDownloads: Number(e.target.value) })}
                className="rd-slider w-full"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="settings-chunks"
                  className="text-[12.5px] font-medium text-slate-700 dark:text-slate-300"
                >
                  {t.stChunksLabel}
                </label>
                <span className="font-mono text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                  {settings.maxChunksPerFile}
                </span>
              </div>
              <input
                id="settings-chunks"
                type="range"
                min={1}
                max={16}
                value={settings.maxChunksPerFile}
                onChange={(e) => onUpdateSettings({ maxChunksPerFile: Number(e.target.value) })}
                className="rd-slider w-full"
              />
            </div>

            <div>
              <label
                htmlFor="settings-speed-limit"
                className="block text-[12.5px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {t.stSpeedLimitLabel}
              </label>
              <input
                id="settings-speed-limit"
                type="number"
                min={0}
                step={256}
                value={settings.speedLimitKBps}
                onChange={(e) =>
                  onUpdateSettings({ speedLimitKBps: Math.max(0, Number(e.target.value) || 0) })
                }
                className="w-full h-9 px-3 font-mono text-xs tabular-nums rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
              />
            </div>
          </div>
        </section>

        {/* Power Management (Anti-Sleep / Anti-Lock) & Clipboard Monitor */}
        <section className="rd-surface rounded-xl p-5 lg:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
                Alimentation, veille & surveillance presse-papiers
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1">
                Empêchez la mise en veille ou le verrouillage de session à la demande et surveillez vos liens copiés.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Coffee className="w-3.5 h-3.5 text-[#D9531E] dark:text-orange-400" />
                {getWakeLockStatusLabel(wakeLockStatus)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-slate-200/80 dark:divide-white/[0.07]">
            <SwitchRow
              id="toggle-prevent-sleep"
              checked={settings.preventSleep}
              title="Empêcher la mise en veille et le verrouillage de l'ordinateur"
              description="Active Screen Wake Lock dans le navigateur et les API natives OS dans le binaire Rust (SetThreadExecutionState sous Windows, IOPMAssertion sous macOS, D-Bus ScreenSaver.Inhibit sous Linux)."
              meta={`État actuel : ${getWakeLockStatusLabel(wakeLockStatus)}`}
              onChange={(checked) => onUpdateSettings({ preventSleep: checked })}
            />
            <SwitchRow
              id="toggle-prevent-sleep-active-only"
              checked={settings.preventSleepOnlyWhileDownloading}
              disabled={!settings.preventSleep}
              title="Uniquement pendant les téléchargements actifs"
              description="Libère automatiquement la mise en veille et le verrouillage dès que tous les paquets en cours sont terminés ou en pause."
              onChange={(checked) =>
                onUpdateSettings({ preventSleepOnlyWhileDownloading: checked })
              }
            />
            <SwitchRow
              id="toggle-clipboard-monitor"
              checked={settings.clipboardMonitoring}
              title="Surveillance active du presse-papiers (indicateur dans la barre d'outils)"
              description="Détecte les URLs collées dans RDownloader (et le presse-papiers système arboard en Rust natif) pour les envoyer vers le Collecteur intelligent."
              meta={
                settings.clipboardMonitoring
                  ? `Actif · ${clipboardCaptures} lien(s) capturé(s) sur cette session`
                  : 'Suspendu · réactivable à tout moment depuis la barre supérieure ou latérale'
              }
              onChange={(checked) => onUpdateSettings({ clipboardMonitoring: checked })}
            />
          </div>
        </section>

        {/* JDownloader File Types Compatibility & OS Associations */}
        <section className="rd-surface rounded-xl p-5 lg:p-6 space-y-4">
          <div className="flex flex-wrap md:flex-nowrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
                Compatibilité & association de fichiers JDownloader
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Ouvrez directement vos conteneurs .dlc, .crawljob, .ccf, .rsdf, .jdc et .meta4 dans RDownloader et associez-les à votre système ({osLabels[settings.platform]}).
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadAssociationArtifact}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Associer sur {osLabels[settings.platform]} ({settings.associatedExtensions.length})
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {JD_FILE_ASSOCIATIONS.map((spec) => {
              const selected = settings.associatedExtensions.includes(spec.ext);
              return (
                <button
                  key={spec.ext}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleToggleExtension(spec.ext)}
                  className={`p-3 rounded-xl border text-left transition-all duration-150 ${
                    selected
                      ? 'border-[#D9531E]/80 bg-orange-50/65 dark:bg-orange-500/10'
                      : 'border-slate-200/90 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0D111A] hover:border-slate-300 dark:hover:border-white/[0.16]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                      {spec.ext}
                    </span>
                    <span
                      className={`text-[11px] font-medium ${
                        selected
                          ? 'text-[#C24515] dark:text-orange-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {selected ? 'Associé' : 'Ignoré'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-600 dark:text-slate-400 mt-1 leading-snug">
                    {spec.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              {associationArtifact.summary}
            </span>
            <button
              type="button"
              onClick={() => setShowAssocPreview((v) => !v)}
              className="inline-flex items-center gap-1.5 font-medium text-[#D9531E] dark:text-orange-400 hover:underline whitespace-nowrap"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              {showAssocPreview
                ? 'Masquer le manifeste'
                : `Prévisualiser ${associationArtifact.filename}`}
            </button>
          </div>

          {showAssocPreview && (
            <pre className="rounded-xl bg-[#0B0F17] border border-white/[0.08] text-slate-200 p-4 font-mono text-[11.5px] leading-relaxed overflow-x-auto max-h-60">
              <code>{associationArtifact.content}</code>
            </pre>
          )}
        </section>

        {/* OS & Storage */}
        <section className="rd-surface rounded-xl p-5 lg:p-6 space-y-4">
          <div>
            <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
              {t.stOsTitle}
            </h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-0.5">
              Windows · Linux · macOS
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Système cible"
            className="inline-flex flex-wrap items-center p-1 rounded-xl bg-slate-100 dark:bg-[#0D111A] border border-slate-200/80 dark:border-white/[0.08] gap-1"
          >
            {(
              [
                ['windows', 'Windows', Monitor],
                ['linux', 'Linux', Terminal],
                ['macos', 'macOS', Laptop],
              ] as const
            ).map(([os, label, Icon]) => (
              <button
                key={os}
                type="button"
                role="tab"
                aria-selected={settings.platform === os}
                onClick={() => handlePlatformChange(os)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium transition-all duration-150 ${
                  settings.platform === os
                    ? 'bg-white dark:bg-[#1E2638] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div>
            <label
              htmlFor="settings-base-dir"
              className="block text-[12.5px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              {t.stBaseDirLabel}
            </label>
            <input
              id="settings-base-dir"
              type="text"
              value={settings.baseDownloadDir}
              onChange={(e) => onUpdateSettings({ baseDownloadDir: e.target.value })}
              className="w-full h-10 px-3.5 font-mono text-xs rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-900 dark:text-white hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
            />
          </div>
        </section>

        {/* Language & Appearance */}
        <section className="rd-surface rounded-xl p-5 lg:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
                {t.stAppearanceTitle}
              </h2>
              <p className="text-[13px] text-slate-600 dark:text-slate-400 mt-0.5">
                {SUPPORTED_LANGUAGES.length} langues intégrées avec bascule RTL automatique (العربية / اردو).
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200/90 dark:border-white/[0.1] bg-white dark:bg-[#161C29] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.07] transition-colors whitespace-nowrap"
            >
              {settings.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  {t.themeLight}
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  {t.themeDark}
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
            {SUPPORTED_LANGUAGES.map((lang) => {
              const active = settings.language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => onUpdateSettings({ language: lang.code as LanguageCode })}
                  className={`px-3 py-2.5 rounded-lg border text-left transition-all duration-150 ${
                    active
                      ? 'border-[#D9531E] bg-orange-50/75 dark:bg-orange-500/12 text-[#C24515] dark:text-orange-300 font-semibold'
                      : 'border-slate-200/90 dark:border-white/[0.08] bg-[#F8FAFC] dark:bg-[#0D111A] text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-white/[0.18]'
                  }`}
                >
                  <div className="truncate text-[12.5px]">{lang.nativeName}</div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase mt-0.5">
                    {lang.code}
                    {lang.dir === 'rtl' ? ' · RTL' : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Intelligent Link Management Toggles */}
        <section className="rd-surface rounded-xl p-5 lg:p-6 space-y-2">
          <div className="flex items-center gap-2 mb-1">
            <ClipboardCheck className="w-4 h-4 text-[#D9531E] dark:text-orange-400" />
            <h2 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white">
              {t.stAutomationTitle}
            </h2>
          </div>
          <div className="divide-y divide-slate-200/80 dark:divide-white/[0.07]">
            <SwitchRow
              id="toggle-auto-merge"
              checked={settings.autoMergeMirrors}
              title="Fusionner automatiquement les miroirs identiques"
              description="Regroupe les liens pointant vers le même fichier chez plusieurs hébergeurs et bascule en cas d'erreur."
              onChange={(checked) => onUpdateSettings({ autoMergeMirrors: checked })}
            />
            <SwitchRow
              id="toggle-auto-extract"
              checked={settings.autoExtractArchives}
              title="Extraction automatique des archives multi-parties"
              description="Décompresse automatiquement les séries .rar, .7z et .zip une fois tous les volumes vérifiés."
              onChange={(checked) => onUpdateSettings({ autoExtractArchives: checked })}
            />
            <SwitchRow
              id="toggle-sha256"
              checked={settings.verifyChecksumsByDefault}
              title="Vérification SHA-256 par défaut"
              description="Calcule et contrôle l'empreinte cryptographique à la fin de chaque téléchargement."
              onChange={(checked) => onUpdateSettings({ verifyChecksumsByDefault: checked })}
            />
            <SwitchRow
              id="toggle-auto-start"
              checked={settings.autoStartGrabbedLinks}
              title="Démarrer immédiatement les paquets envoyés"
              description="Lance la file dès l'ajout de nouveaux paquets depuis le Collecteur ou un conteneur JDownloader."
              onChange={(checked) => onUpdateSettings({ autoStartGrabbedLinks: checked })}
            />
          </div>
        </section>

        {/* Reset */}
        <section className="rd-surface rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
            <Globe className="w-4 h-4" />
            <span>RDownloader · Windows, Linux & macOS</span>
          </div>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-500/35 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/12 transition-colors font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.stResetDemoBtn}
          </button>
        </section>
      </div>
    </div>
  );
};
