import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  ClipboardCheck,
  ClipboardX,
  Code2,
  Coffee,
  Download,
  Globe,
  Link2,
  Menu,
  Moon,
  PanelTop,
  Plug,
  Plus,
  Settings,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import {
  formatSpeed,
  summarizePackage,
  switchToNextMirror,
  tickDownloadEngine,
} from './core/downloadEngine';
import { BUILTIN_HOSTER_PLUGINS } from './core/hosterRegistry';
import {
  getLanguageMeta,
  getTranslations,
  SUPPORTED_LANGUAGES,
  type LanguageCode,
} from './core/i18n';
import {
  handleMcpRequest,
  MCP_TOOLS,
  type McpJsonRpcRequest,
  type McpJsonRpcResponse,
} from './core/mcpServer';
import {
  DEFAULT_PACKAGIZER_RULES,
  DEFAULT_SETTINGS,
  INITIAL_DOWNLOAD_PACKAGES,
} from './core/seedData';
import {
  analyzeSmartLinks,
  convertStagedPackagesToDownloads,
  joinOsPath,
} from './core/smartLinks';
import type {
  AppSettings,
  AppView,
  DownloadPackage,
  HosterPlugin,
  LinkAnalysisReport,
  PackagizerRule,
  Priority,
} from './core/types';
import { AnalyticsWrappedView } from './components/AnalyticsWrappedView';
import { DownloadsView } from './components/DownloadsView';
import { HostersView } from './components/HostersView';
import { LandingPageView } from './components/LandingPageView';
import { LinkGrabberView } from './components/LinkGrabberView';
import { McpConnectorView } from './components/McpConnectorView';
import { PackagizerView } from './components/PackagizerView';
import { RDownloaderLogo } from './components/RDownloaderLogo';
import { RustNativeView } from './components/RustNativeView';
import { SettingsView } from './components/SettingsView';
import type { BenchmarkMetrics } from './core/benchmark';
import {
  acquireBrowserWakeLock,
  shouldKeepSystemAwake,
  type WakeLockStatus,
} from './core/powerGuard';
import { createSeedVolumeLogs, type VolumeLogEntry } from './core/volumeAnalytics';
import { downloadRustProjectZip } from './rustExport/rustProjectFiles';

const STORAGE_KEYS = {
  packages: 'blooddownloader_packages_v2',
  rules: 'blooddownloader_rules_v2',
  hosters: 'blooddownloader_hosters_v2',
  settings: 'blooddownloader_settings_v2',
  benchmark: 'blooddownloader_benchmark_v2',
  volumeLogs: 'blooddownloader_volume_logs_v2',
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('downloads');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadJson<Partial<AppSettings>>(STORAGE_KEYS.settings, DEFAULT_SETTINGS),
  }));
  const [packages, setPackages] = useState<DownloadPackage[]>(() =>
    loadJson(STORAGE_KEYS.packages, INITIAL_DOWNLOAD_PACKAGES)
  );
  const [rules, setRules] = useState<PackagizerRule[]>(() =>
    loadJson(STORAGE_KEYS.rules, DEFAULT_PACKAGIZER_RULES)
  );
  const [hosters, setHosters] = useState<HosterPlugin[]>(() => {
    const saved = loadJson<HosterPlugin[] | null>(STORAGE_KEYS.hosters, null);
    if (!saved || saved.length < BUILTIN_HOSTER_PLUGINS.length) {
      return BUILTIN_HOSTER_PLUGINS;
    }
    return saved;
  });
  const [benchmarkMetrics, setBenchmarkMetrics] = useState<BenchmarkMetrics | null>(() =>
    loadJson<BenchmarkMetrics | null>(STORAGE_KEYS.benchmark, null)
  );
  const [volumeLogs, setVolumeLogs] = useState<VolumeLogEntry[]>(() => {
    const saved = loadJson<VolumeLogEntry[] | null>(STORAGE_KEYS.volumeLogs, null);
    return saved && saved.length > 0 ? saved : createSeedVolumeLogs();
  });
  const [liveSessionBytes, setLiveSessionBytes] = useState(0);
  const loggedCompletionIdsRef = useRef<Set<string>>(new Set());

  const [engineRunning, setEngineRunning] = useState(true);
  const [mcpEnabled, setMcpEnabled] = useState(true);
  const [speedHistory, setSpeedHistory] = useState<number[]>([
    18_000_000, 24_500_000, 31_200_000, 35_400_000, 33_800_000, 37_200_000,
  ]);
  const tickCounterRef = useRef(0);
  const packagesRef = useRef(packages);
  packagesRef.current = packages;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const noticeTimerRef = useRef<number | null>(null);

  // LinkGrabber & live OS guards state
  const [rawLinkInput, setRawLinkInput] = useState('');
  const [analysisReport, setAnalysisReport] = useState<LinkAnalysisReport | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [wakeLockStatus, setWakeLockStatus] = useState<WakeLockStatus>('inactive');
  const [clipboardCaptures, setClipboardCaptures] = useState(0);

  const t = useMemo(() => getTranslations(settings.language), [settings.language]);
  const langMeta = useMemo(() => getLanguageMeta(settings.language), [settings.language]);

  const viewTitles: Record<AppView, string> = {
    downloads: t.navDownloads,
    linkgrabber: t.navLinkGrabber,
    analytics: 'Logs & Wrapped',
    packagizer: t.navPackagizer,
    hosters: t.navHosters,
    mcp: t.navMcp,
    'rust-native': t.navRustNative,
    landing: 'Page GitHub Pages',
    settings: t.navSettings,
  };

  const flashNotice = (msg: string) => {
    setNotification(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotification((prev) => (prev === msg ? null : prev));
      noticeTimerRef.current = null;
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Persist to localStorage + sync HTML theme & RTL/LTR language dir
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.packages, JSON.stringify(packages));
    } catch {
      // ignore
    }
  }, [packages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.rules, JSON.stringify(rules));
    } catch {
      // ignore
    }
  }, [rules]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.hosters, JSON.stringify(hosters));
    } catch {
      // ignore
    }
  }, [hosters]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // ignore
    }
    if (settings.theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }
    document.documentElement.lang = langMeta.code;
    document.documentElement.dir = langMeta.dir;
  }, [settings, langMeta]);

  useEffect(() => {
    try {
      if (benchmarkMetrics) {
        localStorage.setItem(STORAGE_KEYS.benchmark, JSON.stringify(benchmarkMetrics));
      } else {
        localStorage.removeItem(STORAGE_KEYS.benchmark);
      }
    } catch {
      // ignore
    }
  }, [benchmarkMetrics]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.volumeLogs, JSON.stringify(volumeLogs));
    } catch {
      // ignore
    }
  }, [volumeLogs]);

  // Multi-chunk Download Engine Tick Loop + Live Volume Logger
  useEffect(() => {
    if (!engineRunning) return;
    const timer = window.setInterval(() => {
      tickCounterRef.current += 1;
      const nextTick = tickCounterRef.current;
      const prevPkgs = packagesRef.current;
      const currentSettings = settingsRef.current;

      const prevStatusById = new Map<string, string>();
      let prevTotalBytes = 0;
      for (const pkg of prevPkgs) {
        for (const it of pkg.items) {
          prevStatusById.set(it.id, it.status);
          prevTotalBytes += it.downloadedBytes;
        }
      }

      const { packages: updated, totalSpeedBytesPerSec } = tickDownloadEngine(
        prevPkgs,
        currentSettings,
        true,
        0.65,
        nextTick
      );

      let nextTotalBytes = 0;
      const newlyCompleted: VolumeLogEntry[] = [];
      for (const pkg of updated) {
        for (const it of pkg.items) {
          nextTotalBytes += it.downloadedBytes;
          const prevStatus = prevStatusById.get(it.id);
          if (
            prevStatus &&
            prevStatus !== 'completed' &&
            it.status === 'completed' &&
            !loggedCompletionIdsRef.current.has(it.id)
          ) {
            loggedCompletionIdsRef.current.add(it.id);
            newlyCompleted.push({
              id: `log-live-${it.id}-${Date.now()}`,
              timestamp: Date.now(),
              bytes: it.sizeBytes,
              filename: it.filename,
              hosterName: it.hosterName,
              category: it.category,
              avgSpeedBytesPerSec: Math.max(
                it.speedBytesPerSec,
                Math.round(totalSpeedBytesPerSec / 2),
                12_000_000
              ),
            });
          }
        }
      }

      const deltaBytes = Math.max(0, nextTotalBytes - prevTotalBytes);
      packagesRef.current = updated;
      setPackages(updated);
      if (deltaBytes > 0) {
        setLiveSessionBytes((b) => b + deltaBytes);
      }
      if (newlyCompleted.length > 0) {
        setVolumeLogs((prev) => [...newlyCompleted, ...prev]);
      }
      setSpeedHistory((hist) => [...hist.slice(-23), totalSpeedBytesPerSec]);
    }, 650);
    return () => window.clearInterval(timer);
  }, [engineRunning]);

  // Aggregate sidebar counters
  const sidebarMetrics = useMemo(() => {
    let activeSpeed = 0;
    let totalFiles = 0;
    let activeDownloads = 0;
    for (const p of packages) {
      const s = summarizePackage(p);
      activeSpeed += s.totalSpeedBytesPerSec;
      totalFiles += p.items.length;
      activeDownloads += s.activeCount;
    }
    const stagedCount = analysisReport
      ? analysisReport.packages.reduce((acc, p) => acc + p.items.length, 0)
      : 0;
    const enabledHosters = hosters.filter((h) => h.enabled).length;
    const enabledRules = rules.filter((r) => r.enabled).length;
    return { activeSpeed, totalFiles, activeDownloads, stagedCount, enabledHosters, enabledRules };
  }, [packages, analysisReport, hosters, rules]);

  // Real Screen Wake Lock / Anti-Sleep & Screen-Lock Guard (on-demand)
  const hasLiveDownloads = engineRunning && sidebarMetrics.activeDownloads > 0;
  useEffect(() => {
    const keepAwake = shouldKeepSystemAwake(
      settings.preventSleep,
      settings.preventSleepOnlyWhileDownloading,
      hasLiveDownloads
    );

    if (!settings.preventSleep) {
      setWakeLockStatus('inactive');
      return;
    }
    if (!keepAwake) {
      setWakeLockStatus('standby');
      return;
    }

    let cancelled = false;
    let releaseFn: (() => Promise<void>) | null = null;

    const acquire = async () => {
      const handle = await acquireBrowserWakeLock(() => {
        if (!cancelled) setWakeLockStatus('standby');
      });
      if (cancelled) {
        await handle.release();
        return;
      }
      releaseFn = handle.release;
      setWakeLockStatus(handle.status);
    };

    void acquire();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void acquire();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (releaseFn) void releaseFn();
    };
  }, [settings.preventSleep, settings.preventSleepOnlyWhileDownloading, hasLiveDownloads]);

  // Real Clipboard URL Monitoring (global paste interception when not typing in an input)
  useEffect(() => {
    if (!settings.clipboardMonitoring) return;

    const onGlobalPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      const pasted = event.clipboardData?.getData('text') ?? '';
      if (!/https?:\/\/\S+/i.test(pasted)) return;

      const report = analyzeSmartLinks(pasted, rules, settings, hosters);
      if (report.rawUrlCount > 0) {
        setRawLinkInput(pasted);
        setAnalysisReport(report);
        setClipboardCaptures((n) => n + report.rawUrlCount);
        setActiveView('linkgrabber');
        flashNotice(`Presse-papiers : ${report.rawUrlCount} lien(s) capturé(s)`);
      }
    };

    window.addEventListener('paste', onGlobalPaste);
    return () => window.removeEventListener('paste', onGlobalPaste);
  }, [settings, rules, hosters]);

  // Downloads handlers
  const handleToggleEngine = () => {
    setEngineRunning((running) => {
      if (running) {
        setSpeedHistory((h) => [...h.slice(-23), 0]);
        setPackages((prev) =>
          prev.map((pkg) => ({
            ...pkg,
            items: pkg.items.map((it) =>
              it.status === 'downloading' ? { ...it, speedBytesPerSec: 0 } : it
            ),
          }))
        );
      }
      return !running;
    });
  };

  const handleStopAll = () => {
    setEngineRunning(false);
    setSpeedHistory((h) => [...h.slice(-23), 0]);
    setPackages((prev) =>
      prev.map((pkg) => ({
        ...pkg,
        items: pkg.items.map((it) =>
          it.status === 'downloading' || it.status === 'queued'
            ? { ...it, status: 'stopped', speedBytesPerSec: 0 }
            : it
        ),
      }))
    );
  };

  const handleClearCompleted = () => {
    setPackages((prev) =>
      prev
        .map((pkg) => ({
          ...pkg,
          items: pkg.items.filter((it) => it.status !== 'completed'),
        }))
        .filter((pkg) => pkg.items.length > 0)
    );
  };

  const handleToggleExpand = (pkgId: string) => {
    setPackages((prev) =>
      prev.map((p) => (p.id === pkgId ? { ...p, expanded: !p.expanded } : p))
    );
  };

  const handleToggleItemPause = (pkgId: string, itemId: string) => {
    setPackages((prev) =>
      prev.map((p) =>
        p.id !== pkgId
          ? p
          : {
              ...p,
              items: p.items.map((it) => {
                if (it.id !== itemId) return it;
                if (it.status === 'paused' || it.status === 'stopped') {
                  return { ...it, status: 'queued' };
                }
                return { ...it, status: 'paused', speedBytesPerSec: 0 };
              }),
            }
      )
    );
  };

  const handleRetryOrSwitchMirror = (pkgId: string, itemId: string) => {
    setPackages((prev) =>
      prev.map((p) =>
        p.id !== pkgId
          ? p
          : {
              ...p,
              items: p.items.map((it) => (it.id === itemId ? switchToNextMirror(it) : it)),
            }
      )
    );
    setEngineRunning(true);
    flashNotice('Bascule effectuée vers le miroir de secours.');
  };

  const handleSelectMirror = (pkgId: string, itemId: string, mirrorIndex: number) => {
    setPackages((prev) =>
      prev.map((p) =>
        p.id !== pkgId
          ? p
          : {
              ...p,
              items: p.items.map((it) => {
                if (it.id !== itemId || !it.mirrors[mirrorIndex]) return it;
                const m = it.mirrors[mirrorIndex];
                return {
                  ...it,
                  activeMirrorIndex: mirrorIndex,
                  url: m.url,
                  hosterId: m.hosterId,
                  hosterName: m.hosterName,
                  status: it.status === 'error' ? 'queued' : it.status,
                  errorMessage: undefined,
                };
              }),
            }
      )
    );
  };

  const handleDeleteItem = (pkgId: string, itemId: string) => {
    setPackages((prev) =>
      prev
        .map((p) =>
          p.id !== pkgId ? p : { ...p, items: p.items.filter((it) => it.id !== itemId) }
        )
        .filter((p) => p.items.length > 0)
    );
  };

  const handleDeletePackage = (pkgId: string) => {
    setPackages((prev) => prev.filter((p) => p.id !== pkgId));
  };

  const handleChangePackagePriority = (pkgId: string, priority: Priority) => {
    setPackages((prev) =>
      prev.map((p) =>
        p.id !== pkgId
          ? p
          : {
              ...p,
              priority,
              items: p.items.map((it) => ({ ...it, priority })),
            }
      )
    );
  };

  // LinkGrabber handlers
  const handleAnalyzeLinks = (input: string): { ok: boolean; error?: string } => {
    if (!input.trim()) {
      return { ok: false, error: t.lgEmptyError };
    }
    const report = analyzeSmartLinks(input, rules, settings, hosters);
    if (report.rawUrlCount === 0) {
      return { ok: false, error: t.lgNoUrlError };
    }
    setAnalysisReport(report);
    return { ok: true };
  };

  const handleToggleStagedPackage = (pkgId: string) => {
    setAnalysisReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        packages: prev.packages.map((p) => {
          if (p.id !== pkgId) return p;
          const nextSelected = !p.items.every((i) => i.selected);
          return {
            ...p,
            selected: nextSelected,
            items: p.items.map((i) => ({ ...i, selected: nextSelected })),
          };
        }),
      };
    });
  };

  const handleToggleStagedItem = (pkgId: string, itemId: string) => {
    setAnalysisReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        packages: prev.packages.map((p) =>
          p.id !== pkgId
            ? p
            : {
                ...p,
                items: p.items.map((i) => (i.id === itemId ? { ...i, selected: !i.selected } : i)),
              }
        ),
      };
    });
  };

  const handleToggleStagedExpand = (pkgId: string) => {
    setAnalysisReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        packages: prev.packages.map((p) => (p.id === pkgId ? { ...p, expanded: !p.expanded } : p)),
      };
    });
  };

  const handleRenameStagedPackage = (pkgId: string, name: string) => {
    setAnalysisReport((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        packages: prev.packages.map((p) => (p.id === pkgId ? { ...p, name } : p)),
      };
    });
  };

  const handleRestoreIgnored = (itemId: string) => {
    setAnalysisReport((prev) => {
      if (!prev) return prev;
      const target = prev.ignoredItems.find((i) => i.id === itemId);
      if (!target) return prev;
      const restored = { ...target, selected: true, ignoredByRule: undefined };
      return {
        ...prev,
        ignoredByRulesCount: Math.max(0, prev.ignoredByRulesCount - 1),
        ignoredItems: prev.ignoredItems.filter((i) => i.id !== itemId),
        packages: [
          ...prev.packages,
          {
            id: `spkg_restored_${Date.now()}`,
            name: target.filename.replace(/\.[^.]+$/, ''),
            destinationDir: joinOsPath(settings.baseDownloadDir, 'Restaurés', settings.platform),
            priority: 'normal',
            autoExtract: false,
            expanded: true,
            selected: true,
            matchedRules: ['Restauré manuellement'],
            items: [restored],
          },
        ],
      };
    });
  };

  const handleSendToDownloads = (startImmediately: boolean) => {
    if (!analysisReport) return;
    const newPackages = convertStagedPackagesToDownloads(
      analysisReport.packages,
      settings.maxChunksPerFile,
      startImmediately,
      hosters
    );
    if (newPackages.length === 0) return;

    setPackages((prev) => [...newPackages, ...prev]);
    if (startImmediately) {
      setEngineRunning(true);
    }
    setAnalysisReport(null);
    setRawLinkInput('');
    setActiveView('downloads');
    const addedFiles = newPackages.reduce((sum, p) => sum + p.items.length, 0);
    flashNotice(`+${newPackages.length} (${addedFiles})`);
  };

  // Packagizer handlers
  const handleAddRule = (rule: PackagizerRule) => {
    setRules((prev) => [...prev, rule]);
    flashNotice(rule.name);
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  // Hosters handlers
  const handleToggleHoster = (id: string) => {
    setHosters((prev) => prev.map((h) => (h.id === id ? { ...h, enabled: !h.enabled } : h)));
  };

  const handleSetAllHostersEnabled = (enabled: boolean) => {
    setHosters((prev) => prev.map((h) => ({ ...h, enabled })));
  };

  const handleImportHosters = (added: HosterPlugin[]) => {
    setHosters((prev) => [...added, ...prev]);
  };

  const handleDeleteCustomHoster = (id: string) => {
    setHosters((prev) => prev.filter((h) => h.id !== id));
  };

  const handleResetHosters = () => {
    setHosters(BUILTIN_HOSTER_PLUGINS);
    flashNotice(`${BUILTIN_HOSTER_PLUGINS.length}`);
  };

  // Live MCP execution handler
  const handleExecuteMcp = (request: McpJsonRpcRequest): McpJsonRpcResponse => {
    const result = handleMcpRequest(request, {
      packages,
      hosters,
      rules,
      settings,
      engineRunning,
    });
    if (result.nextPackages) setPackages(result.nextPackages);
    if (result.nextHosters) setHosters(result.nextHosters);
    if (result.nextEngineRunning !== undefined) setEngineRunning(result.nextEngineRunning);
    return result.response;
  };

  // Settings handlers
  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleResetWorkspace = () => {
    setPackages(INITIAL_DOWNLOAD_PACKAGES);
    setRules(DEFAULT_PACKAGIZER_RULES);
    setHosters(BUILTIN_HOSTER_PLUGINS);
    setSettings(DEFAULT_SETTINGS);
    setBenchmarkMetrics(null);
    setVolumeLogs(createSeedVolumeLogs());
    setLiveSessionBytes(0);
    loggedCompletionIdsRef.current.clear();
    setAnalysisReport(null);
    setRawLinkInput('');
    setClipboardCaptures(0);
    setEngineRunning(true);
    setMcpEnabled(true);
    flashNotice('OK');
  };

  const primaryNavItems: {
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'downloads', label: t.navDownloads, icon: Download, count: sidebarMetrics.totalFiles },
    {
      id: 'linkgrabber',
      label: t.navLinkGrabber,
      icon: Link2,
      count: sidebarMetrics.stagedCount > 0 ? sidebarMetrics.stagedCount : undefined,
    },
    { id: 'analytics', label: 'Logs & Wrapped', icon: BarChart3, count: volumeLogs.length },
    { id: 'packagizer', label: t.navPackagizer, icon: SlidersHorizontal, count: sidebarMetrics.enabledRules },
    { id: 'hosters', label: t.navHosters, icon: Globe, count: sidebarMetrics.enabledHosters },
  ];

  const systemNavItems: {
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'mcp', label: t.navMcp, icon: Plug, count: MCP_TOOLS.length },
    { id: 'rust-native', label: t.navRustNative, icon: Code2 },
    { id: 'landing', label: 'Page GitHub Pages', icon: PanelTop },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  const renderNavButton = ({
    id,
    label,
    icon: Icon,
    count,
  }: {
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }) => {
    const active = activeView === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => {
          setActiveView(id);
          setMobileMenuOpen(false);
        }}
        aria-current={active ? 'page' : undefined}
        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-all duration-150 whitespace-nowrap ${
          active
            ? 'bg-rose-50/90 dark:bg-rose-500/12 text-[#9E1426] dark:text-rose-300 font-semibold ring-1 ring-inset ring-rose-200/80 dark:ring-rose-500/25'
            : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100/90 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-4 h-4 shrink-0 transition-colors ${
              active ? 'text-[#C41930] dark:text-rose-400' : 'text-slate-400 dark:text-slate-400'
            }`}
          />
          <span className="truncate">{label}</span>
        </span>
        {count !== undefined && (
          <span
            className={`font-mono text-[11px] tabular-nums ${
              active ? 'text-[#9E1426] dark:text-rose-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {count}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#11121A] border-e border-slate-200/90 dark:border-white/[0.08]">
      {/* Brand Mark */}
      <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200/80 dark:border-white/[0.07] shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveView('downloads');
            setMobileMenuOpen(false);
          }}
          className="flex items-center gap-2.5 text-left rounded-md py-1 pe-1.5 hover:opacity-90 transition-opacity"
        >
          <RDownloaderLogo size={28} />
          <span className="font-display text-[15px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            BloodDownloader
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Fermer la navigation"
          className="lg:hidden p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav aria-label="Navigation principale" className="flex-1 px-3 py-3.5 space-y-5 overflow-y-auto">
        <div className="space-y-1">
          <p className="px-3 pb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Transferts
          </p>
          {primaryNavItems.map(renderNavButton)}
        </div>

        <div className="space-y-1 pt-2 border-t border-slate-200/70 dark:border-white/[0.06]">
          <p className="px-3 pb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Système & Intégrations
          </p>
          {systemNavItems.map(renderNavButton)}
        </div>
      </nav>

      {/* Sidebar Footer: Live Guards (Clipboard + Anti-Sleep) + Speed + Language + Theme */}
      <div className="p-3.5 border-t border-slate-200/80 dark:border-white/[0.07] space-y-2.5 text-xs bg-slate-50/70 dark:bg-[#0E0F16]">
        {/* Live System Guards: Clipboard Monitor + Anti-Sleep/Lock */}
        <div className="space-y-1.5">
          <button
            type="button"
            aria-pressed={settings.clipboardMonitoring}
            onClick={() => {
              const next = !settings.clipboardMonitoring;
              handleUpdateSettings({ clipboardMonitoring: next });
              flashNotice(
                next
                  ? 'Surveillance presse-papiers activée'
                  : 'Surveillance presse-papiers en pause'
              );
            }}
            title={
              settings.clipboardMonitoring
                ? 'Surveillance presse-papiers active (cliquez pour suspendre)'
                : 'Surveillance presse-papiers inactive (cliquez pour activer)'
            }
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-all duration-150 ${
              settings.clipboardMonitoring
                ? 'border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/80 dark:bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#181924] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/[0.16]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              {settings.clipboardMonitoring ? (
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ClipboardX className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">Presse-papiers</span>
            </span>
            <span className="inline-flex items-center gap-1.5 shrink-0 text-[10px] font-semibold">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  settings.clipboardMonitoring
                    ? 'bg-emerald-500'
                    : 'bg-slate-300 dark:bg-slate-600'
                }`}
                aria-hidden="true"
              />
              {settings.clipboardMonitoring ? 'Actif' : 'Pause'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={settings.preventSleep}
            onClick={() => {
              const next = !settings.preventSleep;
              handleUpdateSettings({ preventSleep: next });
              flashNotice(
                next
                  ? 'Anti-veille et anti-verrou activés'
                  : 'Anti-veille désactivé'
              );
            }}
            title={
              settings.preventSleep
                ? 'Anti-veille & verrou actif (cliquez pour désactiver)'
                : 'Empêcher la mise en veille et le verrouillage (sur demande)'
            }
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-all duration-150 ${
              settings.preventSleep
                ? 'border-[#C41930]/60 dark:border-rose-500/45 bg-rose-50/85 dark:bg-rose-500/14 text-[#9E1426] dark:text-rose-300'
                : 'border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#181924] text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-white/[0.16]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Coffee className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Anti-veille & verrou</span>
            </span>
            <span className="inline-flex items-center gap-1.5 shrink-0 text-[10px] font-semibold">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  wakeLockStatus === 'active_wakelock' || wakeLockStatus === 'active_fallback'
                    ? 'bg-[#C41930]'
                    : wakeLockStatus === 'standby'
                      ? 'bg-amber-500'
                      : 'bg-slate-300 dark:bg-slate-600'
                }`}
                aria-hidden="true"
              />
              {wakeLockStatus === 'active_wakelock' || wakeLockStatus === 'active_fallback'
                ? 'Actif'
                : wakeLockStatus === 'standby'
                  ? 'Armé'
                  : 'Off'}
            </span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[12px] text-slate-600 dark:text-slate-400">{t.currentSpeed}</span>
          <span className="font-mono text-[12px] font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {formatSpeed(sidebarMetrics.activeSpeed)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="sidebar-lang-select" className="sr-only">
            {t.languageLabel}
          </label>
          <select
            id="sidebar-lang-select"
            value={settings.language}
            onChange={(e) => handleUpdateSettings({ language: e.target.value as LanguageCode })}
            aria-label={t.languageLabel}
            className="flex-1 min-w-0 h-9 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#181924] text-slate-800 dark:text-slate-100 hover:border-slate-300 dark:hover:border-white/[0.18] transition-colors"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.code.toUpperCase()})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              handleUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            aria-label={settings.theme === 'dark' ? t.themeLight : t.themeDark}
            title={settings.theme === 'dark' ? t.themeLight : t.themeDark}
            className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#181924] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-900 dark:hover:text-white transition-colors shrink-0"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#F8F6F4] dark:bg-[#09090D] text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 h-full">{renderSidebarContent()}</aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-68 max-w-[82vw] h-full shadow-2xl">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Fermer le menu latéral"
            onClick={() => setMobileMenuOpen(false)}
            className="flex-1 bg-slate-950/55 backdrop-blur-[2px]"
          />
        </div>
      )}

      {/* Main Content Viewport */}
      <div className="flex-1 flex flex-col min-w-0 h-full">
        {/* Top Bar */}
        <header className="h-14 px-4 lg:px-6 border-b border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-[#11121A]/95 backdrop-blur-md flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir la navigation"
              className="lg:hidden p-2 -ms-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.07] transition-colors"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="lg:hidden shrink-0">
                <RDownloaderLogo size={24} />
              </span>
              <h1 className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-white truncate">
                {viewTitles[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {notification && (
              <span
                role="status"
                aria-live="polite"
                className="hidden md:inline text-xs text-emerald-700 dark:text-emerald-400 font-medium"
              >
                {notification}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !settings.clipboardMonitoring;
                handleUpdateSettings({ clipboardMonitoring: next });
                flashNotice(
                  next
                    ? 'Surveillance presse-papiers activée'
                    : 'Surveillance presse-papiers suspendue'
                );
              }}
              aria-pressed={settings.clipboardMonitoring}
              title={
                settings.clipboardMonitoring
                  ? `Surveillance presse-papiers active (${clipboardCaptures} capturés)`
                  : 'Surveillance presse-papiers désactivée'
              }
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                settings.clipboardMonitoring
                  ? 'border-emerald-300/70 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-500/12 text-emerald-800 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {settings.clipboardMonitoring ? (
                <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ClipboardX className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden xl:inline">
                {settings.clipboardMonitoring ? 'Presse-papiers actif' : 'Presse-papiers coupé'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !settings.preventSleep;
                handleUpdateSettings({ preventSleep: next });
                flashNotice(
                  next
                    ? 'Anti-veille et verrouillage activés'
                    : 'Anti-veille désactivé'
                );
              }}
              aria-pressed={settings.preventSleep}
              title={
                settings.preventSleep
                  ? 'Écran et système maintenus éveillés'
                  : 'Activer anti-veille et anti-verrouillage'
              }
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                settings.preventSleep
                  ? 'border-[#C41930]/60 dark:border-rose-500/45 bg-rose-50/80 dark:bg-rose-500/14 text-[#9E1426] dark:text-rose-300'
                  : 'border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Coffee className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">
                {settings.preventSleep ? 'Anti-veille actif' : 'Anti-veille'}
              </span>
            </button>
            {activeView === 'rust-native' ? (
              <button
                type="button"
                onClick={() => downloadRustProjectZip(hosters, rules)}
                className="rd-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                {t.actionExportRustZip}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveView('linkgrabber')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors shadow-xs whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.actionAddLinks}
              </button>
            )}
          </div>
        </header>

        {/* Active Workspace View */}
        <main className="flex-1 min-h-0 overflow-hidden">
          {activeView === 'downloads' && (
            <DownloadsView
              t={t}
              packages={packages}
              engineRunning={engineRunning}
              speedHistory={speedHistory}
              speedLimitKBps={settings.speedLimitKBps}
              onToggleEngine={handleToggleEngine}
              onStopAll={handleStopAll}
              onClearCompleted={handleClearCompleted}
              onToggleExpand={handleToggleExpand}
              onToggleItemPause={handleToggleItemPause}
              onRetryOrSwitchMirror={handleRetryOrSwitchMirror}
              onDeleteItem={handleDeleteItem}
              onDeletePackage={handleDeletePackage}
              onChangePackagePriority={handleChangePackagePriority}
              onSelectMirror={handleSelectMirror}
              onOpenLinkGrabber={() => setActiveView('linkgrabber')}
            />
          )}

          {activeView === 'linkgrabber' && (
            <LinkGrabberView
              t={t}
              rawInput={rawLinkInput}
              onChangeRawInput={setRawLinkInput}
              report={analysisReport}
              onAnalyze={handleAnalyzeLinks}
              onClearStaged={() => setAnalysisReport(null)}
              onTogglePackageSelected={handleToggleStagedPackage}
              onToggleItemSelected={handleToggleStagedItem}
              onTogglePackageExpanded={handleToggleStagedExpand}
              onRenamePackage={handleRenameStagedPackage}
              onRestoreIgnored={handleRestoreIgnored}
              onSendToDownloads={handleSendToDownloads}
            />
          )}

          {activeView === 'analytics' && (
            <AnalyticsWrappedView
              logs={volumeLogs}
              liveSessionBytes={liveSessionBytes}
              onNotify={flashNotice}
            />
          )}

          {activeView === 'packagizer' && (
            <PackagizerView
              t={t}
              rules={rules}
              hosters={hosters}
              settings={settings}
              onAddRule={handleAddRule}
              onToggleRule={handleToggleRule}
              onDeleteRule={handleDeleteRule}
            />
          )}

          {activeView === 'hosters' && (
            <HostersView
              t={t}
              hosters={hosters}
              onToggleHoster={handleToggleHoster}
              onSetAllEnabled={handleSetAllHostersEnabled}
              onImportHosters={handleImportHosters}
              onDeleteCustomHoster={handleDeleteCustomHoster}
              onResetHosters={handleResetHosters}
            />
          )}

          {activeView === 'mcp' && (
            <McpConnectorView
              t={t}
              mcpEnabled={mcpEnabled}
              onToggleMcpEnabled={() => setMcpEnabled((v) => !v)}
              onExecuteMcp={handleExecuteMcp}
            />
          )}

          {activeView === 'rust-native' && (
            <RustNativeView
              t={t}
              hosters={hosters}
              rules={rules}
              onOpenLanding={() => setActiveView('landing')}
              onNotify={flashNotice}
            />
          )}

          {activeView === 'landing' && <LandingPageView onNotify={flashNotice} />}

          {activeView === 'settings' && (
            <SettingsView
              t={t}
              settings={settings}
              benchmarkMetrics={benchmarkMetrics}
              wakeLockStatus={wakeLockStatus}
              clipboardCaptures={clipboardCaptures}
              onSaveBenchmark={(metrics) => {
                setBenchmarkMetrics(metrics);
                flashNotice(`${metrics.storageLabel} · ${metrics.networkDownloadMbps} Mbit/s`);
              }}
              onUpdateSettings={handleUpdateSettings}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
        </main>
      </div>
    </div>
  );
}
