import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowUpRight,
  CandlestickChart,
  Download,
  History,
  Menu,
  Moon,
  SlidersHorizontal,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { ChartUploadZone } from './components/ChartUploadZone';
import { RiskSettingsView } from './components/RiskSettingsView';
import { SharedSignalView } from './components/SharedSignalView';
import { SignalHistoryView } from './components/SignalHistoryView';
import { SignalOutputPanel } from './components/SignalOutputPanel';
import { AnalyzeApiResponse, ChartSignal, RiskSettings, UploadedChart } from './types';
import { exportSignalsCsv } from './utils/exportSignals';
import {
  createChartThumbnail,
  prepareImageForAnalysis,
  processChartFile,
} from './utils/fileHelpers';
import {
  computeRiskMetrics,
  DEFAULT_RISK_SETTINGS,
  formatMoney,
  formatRatio,
} from './utils/riskMath';
import { generateSampleChartImage, SampleChartSpec } from './utils/sampleCharts';
import { parseSharedSignalFromHash } from './utils/shareLink';

type WorkspaceView = 'desk' | 'history' | 'settings';

const STORAGE_KEY_HISTORY = 'signaldesk_signals_v1';
const STORAGE_KEY_THEME = 'signaldesk_theme_v1';
const STORAGE_KEY_RISK = 'signaldesk_risk_settings_v1';
const MAX_SAVED_SIGNALS = 50;

function loadSavedSignals(): ChartSignal[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function loadInitialTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage read error
  }
  return 'dark';
}

function loadRiskSettings(): RiskSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RISK);
    if (!raw) return DEFAULT_RISK_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<RiskSettings>;
    return {
      riskRewardRatio:
        typeof parsed.riskRewardRatio === 'number' && parsed.riskRewardRatio >= 0.5
          ? parsed.riskRewardRatio
          : DEFAULT_RISK_SETTINGS.riskRewardRatio,
      accountCapital:
        typeof parsed.accountCapital === 'number' && parsed.accountCapital >= 0
          ? parsed.accountCapital
          : DEFAULT_RISK_SETTINGS.accountCapital,
      capitalRiskPercent:
        typeof parsed.capitalRiskPercent === 'number' && parsed.capitalRiskPercent > 0
          ? parsed.capitalRiskPercent
          : DEFAULT_RISK_SETTINGS.capitalRiskPercent,
      currency:
        parsed.currency && ['USD', 'EUR', 'GBP', 'INR', 'USDT'].includes(parsed.currency)
          ? parsed.currency
          : DEFAULT_RISK_SETTINGS.currency,
      stopLossStyle:
        parsed.stopLossStyle && ['tight', 'balanced', 'wide'].includes(parsed.stopLossStyle)
          ? parsed.stopLossStyle
          : DEFAULT_RISK_SETTINGS.stopLossStyle,
    };
  } catch {
    return DEFAULT_RISK_SETTINGS;
  }
}

export default function App() {
  const [view, setView] = useState<WorkspaceView>('desk');
  const [theme, setTheme] = useState<'dark' | 'light'>(loadInitialTheme);
  const [riskSettings, setRiskSettings] = useState<RiskSettings>(loadRiskSettings);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sharedSignal, setSharedSignal] = useState<ChartSignal | null>(() =>
    parseSharedSignalFromHash(window.location.hash)
  );

  const [uploadedChart, setUploadedChart] = useState<UploadedChart | null>(null);
  const [activeSignal, setActiveSignal] = useState<ChartSignal | null>(null);
  const [signals, setSignals] = useState<ChartSignal[]>(loadSavedSignals);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const headerFileInputRef = useRef<HTMLInputElement | null>(null);
  const analysisAbortRef = useRef<AbortController | null>(null);

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // Ignore quota errors
    }
  }, [theme]);

  // Listen for shared signal hash changes
  useEffect(() => {
    const onHashChange = () => {
      setSharedSignal(parseSharedSignalFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Persist signal log cleanly in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(signals.slice(0, MAX_SAVED_SIGNALS)));
    } catch {
      try {
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(signals.slice(0, 15)));
      } catch {
        // Ignore storage write failure
      }
    }
  }, [signals]);

  // Persist risk settings in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_RISK, JSON.stringify(riskSettings));
    } catch {
      // Ignore storage write failure
    }
  }, [riskSettings]);

  const handleFileSelected = useCallback(async (file: File) => {
    setFileError(null);
    setAnalysisError(null);
    try {
      const processed = await processChartFile(file);
      setUploadedChart(processed);
      setActiveSignal(null);
      setView('desk');
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Unable to load chart screenshot.');
    }
  }, []);

  // Allow pasting PNG/JPEG screenshots directly with Ctrl+V / Cmd+V
  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (view !== 'desk') return;
      const items = event.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (!blob) continue;

          if (item.type === 'image/png' || item.type === 'image/jpeg') {
            const ext = item.type === 'image/png' ? 'png' : 'jpg';
            const namedFile = new File([blob], `pasted-chart-${Date.now()}.${ext}`, {
              type: item.type,
            });
            handleFileSelected(namedFile);
          } else {
            setFileError(
              'Pasted image is not PNG or JPEG. Please paste or upload a PNG, JPEG, or JPG screenshot.'
            );
          }
          break;
        }
      }
    };

    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [view, handleFileSelected]);

  // Escape key closes lightbox or mobile drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleLoadSample = (spec: SampleChartSpec) => {
    setFileError(null);
    setAnalysisError(null);
    try {
      const sample = generateSampleChartImage(spec);
      setUploadedChart(sample);
      setActiveSignal(null);
      setView('desk');
    } catch (err) {
      setFileError(err instanceof Error ? err.message : 'Could not load sample chart.');
    }
  };

  const handleAnalyze = async () => {
    if (!uploadedChart || isAnalyzing) return;

    analysisAbortRef.current?.abort();
    const controller = new AbortController();
    analysisAbortRef.current = controller;

    setIsAnalyzing(true);
    setAnalysisError(null);
    setFileError(null);

    try {
      const [optimized, thumbnailPromise] = await Promise.all([
        prepareImageForAnalysis(uploadedChart.dataUrl, uploadedChart.mimeType),
        createChartThumbnail(uploadedChart.dataUrl),
      ]);

      const response = await fetch('/api/analyze-chart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          imageBase64: optimized.dataUrl,
          mimeType: optimized.mimeType,
          fileName: uploadedChart.fileName,
          riskRewardRatio: riskSettings.riskRewardRatio,
          stopLossStyle: riskSettings.stopLossStyle,
        }),
      });

      const payload = (await response.json()) as AnalyzeApiResponse & { error?: string };

      if (!response.ok) {
        throw new Error(payload.error || 'Unable to analyze this chart screenshot.');
      }

      const newSignal: ChartSignal = {
        id: `sig-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        signal: payload.signal,
        targetPrice: payload.targetPrice,
        stopLoss: payload.stopLoss,
        entryPrice: payload.entryPrice,
        instrument: payload.instrument,
        timeframe: payload.timeframe,
        fileName: uploadedChart.fileName,
        mimeType: uploadedChart.mimeType,
        createdAt: new Date().toISOString(),
        thumbnailDataUrl: thumbnailPromise,
        riskRewardRatio: riskSettings.riskRewardRatio,
        capitalRiskPercent: riskSettings.capitalRiskPercent,
        accountCapital: riskSettings.accountCapital,
        currency: riskSettings.currency,
      };

      setActiveSignal(newSignal);
      setSignals((prev) => [newSignal, ...prev].slice(0, MAX_SAVED_SIGNALS));
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'Could not reach the chart analysis service. Please try again.'
      );
    } finally {
      if (analysisAbortRef.current === controller) {
        setIsAnalyzing(false);
      }
    }
  };

  const handleClearChart = () => {
    analysisAbortRef.current?.abort();
    setIsAnalyzing(false);
    setUploadedChart(null);
    setActiveSignal(null);
    setFileError(null);
    setAnalysisError(null);
  };

  const handleSelectHistorySignal = (entry: ChartSignal) => {
    setActiveSignal(entry);
    setUploadedChart({
      fileName: entry.fileName,
      mimeType: entry.mimeType,
      sizeBytes: Math.round((entry.thumbnailDataUrl.length * 3) / 4),
      dataUrl: entry.thumbnailDataUrl,
      width: 640,
      height: 384,
    });
    setFileError(null);
    setAnalysisError(null);
    setView('desk');
    setMobileNavOpen(false);
  };

  const handleUpdateSignalMeta = (
    id: string,
    updates: { instrument: string; timeframe: string }
  ) => {
    setActiveSignal((prev) => (prev && prev.id === id ? { ...prev, ...updates } : prev));
    setSignals((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...updates } : item))
    );
  };

  const handleDeleteSignal = (id: string) => {
    setSignals((prev) => prev.filter((item) => item.id !== id));
    if (activeSignal?.id === id) {
      setActiveSignal(null);
    }
  };

  const handleClearAllSignals = () => {
    setSignals([]);
    setActiveSignal(null);
  };

  const handleHeaderUploadClick = () => {
    if (view !== 'desk') {
      setView('desk');
    }
    headerFileInputRef.current?.click();
  };

  const handleHeaderFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
    e.target.value = '';
  };

  const recentSignals = signals.slice(0, 6);

  const navItems = [
    {
      id: 'desk' as const,
      label: 'Signal Desk',
      icon: CandlestickChart,
      meta: null as string | null,
    },
    {
      id: 'history' as const,
      label: 'Signal History',
      icon: History,
      meta: String(signals.length),
    },
    {
      id: 'settings' as const,
      label: 'Risk Settings',
      icon: SlidersHorizontal,
      meta: formatRatio(riskSettings.riskRewardRatio),
    },
  ];

  if (sharedSignal) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="relative min-h-screen flex bg-slate-50 dark:bg-[#080C14] text-slate-900 dark:text-slate-100">
          <AmbientBackdrop activeDirection={sharedSignal.signal} />
          <SharedSignalView
            signal={sharedSignal}
            onOpenDesk={() => {
              window.history.replaceState(null, '', window.location.pathname + window.location.search);
              setSharedSignal(null);
            }}
          />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen flex bg-slate-50 dark:bg-[#080C14] text-slate-900 dark:text-slate-100">
        {/* Dynamic Animated Atmospheric Backdrop */}
        <AmbientBackdrop activeDirection={view === 'desk' ? activeSignal?.signal : null} />

        <input
          ref={headerFileInputRef}
          type="file"
          accept=".png,.jpeg,.jpg,image/png,image/jpeg"
          onChange={handleHeaderFileInput}
          className="hidden"
          aria-label="Upload chart screenshot"
        />

        {/* Mobile Sidebar Backdrop */}
        <AnimatePresence>
          {mobileNavOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-xs lg:hidden no-print"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
          )}
        </AnimatePresence>

        {/* Left Sidebar Navigation */}
        <aside
          className={`no-print fixed lg:static inset-y-0 left-0 z-40 w-64 shrink-0 flex flex-col bg-white/90 dark:bg-[#0D1422]/88 backdrop-blur-md border-r border-slate-200/90 dark:border-slate-800/90 transition-transform duration-200 lg:translate-x-0 ${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Brand Zone: Single text element wordmark */}
          <div className="h-16 px-6 flex items-center justify-between border-b border-slate-200/90 dark:border-slate-800/90">
            <button
              type="button"
              onClick={() => {
                setView('desk');
                setMobileNavOpen(false);
              }}
              className="text-lg font-extrabold tracking-tight font-display bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-700 dark:from-white dark:via-blue-200 dark:to-indigo-300 bg-clip-text text-transparent whitespace-nowrap shrink-0 cursor-pointer"
            >
              SignalDesk
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 rounded-md cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Workspace Links with Spring Sliding Indicator */}
          <nav className="p-4 space-y-1" aria-label="Primary workspace navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setView(item.id);
                    setMobileNavOpen(false);
                  }}
                  className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'text-blue-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-nav-active"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="absolute inset-0 bg-blue-50/90 dark:bg-blue-600/20 border border-blue-200/70 dark:border-blue-500/30 rounded-lg"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-3">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-600 dark:text-blue-400' : ''
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.meta !== null && (
                    <span
                      className={`relative z-10 text-xs font-mono tabular-nums ${
                        isActive
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Recent Signals Quick-Access List */}
          <div className="flex-1 overflow-y-auto px-4 py-3 border-t border-slate-200/90 dark:border-slate-800/90">
            <div className="px-2 mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              Recent Signals
            </div>
            {recentSignals.length === 0 ? (
              <p className="px-2 text-xs text-slate-400 dark:text-slate-500 leading-relaxed">
                Analyzed charts will appear here for one-click reload and export.
              </p>
            ) : (
              <ul className="space-y-1">
                {recentSignals.map((item) => {
                  const isBuy = item.signal === 'BUY';
                  const isSelected = view === 'desk' && activeSignal?.id === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectHistorySignal(item)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? 'bg-slate-100 dark:bg-slate-800/80'
                            : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {item.instrument || item.fileName}
                          </div>
                          <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
                            TP {item.targetPrice}
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-0.5 text-xs font-display font-bold shrink-0 ${
                            isBuy
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isBuy ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          <span>{item.signal}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Sidebar Footer Controls */}
          <div className="p-4 border-t border-slate-200/90 dark:border-slate-800/90 space-y-2">
            {signals.length > 0 && (
              <button
                type="button"
                onClick={() => exportSignalsCsv(signals)}
                className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export All CSV ({signals.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Light Theme</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Dark Theme</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="relative z-10 flex-1 min-w-0 flex flex-col">
          {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
          <header className="no-print h-16 px-6 bg-white/85 dark:bg-[#0D1422]/85 backdrop-blur-md border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-6 sticky top-0 z-20">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                  SignalDesk
                </span>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                  /
                </span>
                <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {view === 'desk'
                    ? 'Signal Desk'
                    : view === 'history'
                      ? 'Signal History'
                      : 'Risk Settings'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleHeaderUploadClick}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-sm shadow-blue-600/25 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Screenshot</span>
            </button>
          </header>

          {/* Workspace Viewport */}
          <main className="flex-1 w-full max-w-[1380px] mx-auto px-6 py-6 lg:py-8">
            {/* Page Intro */}
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight font-display text-slate-900 dark:text-slate-50 text-balance">
                  {view === 'desk'
                    ? 'Subscriber Chart Signal Desk'
                    : view === 'history'
                      ? 'Subscriber Signal History'
                      : 'Risk & Position Settings'}
                </h1>
                <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
                  {view === 'desk'
                    ? 'Upload any PNG, JPEG, or JPG chart screenshot to get a direct Buy or Sell call with Target Price, Stop Loss, and instant subscriber exports.'
                    : view === 'history'
                      ? 'Review, filter, and export all analyzed chart signals as PNG cards, CSV spreadsheets, or JSON feeds.'
                      : 'Configure your Risk-to-Reward ratio, account capital, capital risk per trade, and stop loss placement.'}
                </p>
              </div>
              {view === 'desk' && (
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums no-print">
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    R:R {formatRatio(riskSettings.riskRewardRatio)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Risk {riskSettings.capitalRiskPercent}% (
                    {formatMoney(
                      computeRiskMetrics(riskSettings).maxRiskAmount,
                      riskSettings.currency
                    )}
                    )
                  </span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => setView('settings')}
                    className="font-sans font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Edit Risk Settings
                  </button>
                </div>
              )}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                {view === 'desk' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    <div className="lg:col-span-8 flex flex-col">
                      <ChartUploadZone
                        chart={uploadedChart}
                        isAnalyzing={isAnalyzing}
                        fileError={fileError}
                        onFileSelected={handleFileSelected}
                        onLoadSample={handleLoadSample}
                        onAnalyze={handleAnalyze}
                        onClear={handleClearChart}
                        onOpenLightbox={() => setLightboxOpen(true)}
                      />
                    </div>

                    <div className="lg:col-span-4 flex flex-col">
                      <SignalOutputPanel
                        signal={activeSignal}
                        riskSettings={riskSettings}
                        fullImageDataUrl={uploadedChart?.dataUrl}
                        isAnalyzing={isAnalyzing}
                        error={analysisError}
                        hasUploadedChart={Boolean(uploadedChart)}
                        onRetry={handleAnalyze}
                        onUpdateMeta={handleUpdateSignalMeta}
                        onOpenSettings={() => setView('settings')}
                      />
                    </div>
                  </div>
                ) : view === 'history' ? (
                  <SignalHistoryView
                    signals={signals}
                    onSelectSignal={handleSelectHistorySignal}
                    onDeleteSignal={handleDeleteSignal}
                    onClearAll={handleClearAllSignals}
                    onGoToDesk={() => setView('desk')}
                  />
                ) : (
                  <RiskSettingsView
                    settings={riskSettings}
                    onChange={setRiskSettings}
                    onGoToDesk={() => setView('desk')}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Animated Fullscreen Chart Lightbox Modal */}
        <AnimatePresence>
          {lightboxOpen && uploadedChart && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              role="dialog"
              aria-modal="true"
              aria-label="Expanded chart screenshot"
              className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex flex-col p-4 sm:p-8 no-print"
              onClick={() => setLightboxOpen(false)}
            >
              <div
                className="flex items-center justify-between gap-4 pb-4 text-slate-200 max-w-6xl w-full mx-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-sm font-medium truncate">{uploadedChart.fileName}</div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="flex-1 flex items-center justify-center max-w-6xl w-full mx-auto overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={uploadedChart.dataUrl}
                  alt={`Full size chart ${uploadedChart.fileName}`}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain rounded-lg border border-slate-800"
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
