import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  Image as ImageIcon,
  Link2,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { ChartSignal, RiskSettings } from '../types';
import {
  exportSignalCardPng,
  exportSignalsCsv,
  exportSignalsJson,
  formatSignalPlainText,
  formatSignalTimestamp,
} from '../utils/exportSignals';
import { computeRiskMetrics, formatMoney, formatRatio, formatUnits } from '../utils/riskMath';
import { buildSignalShareUrl } from '../utils/shareLink';

interface SignalOutputPanelProps {
  signal: ChartSignal | null;
  riskSettings: RiskSettings;
  fullImageDataUrl?: string;
  isAnalyzing: boolean;
  error: string | null;
  hasUploadedChart: boolean;
  onRetry: () => void;
  onUpdateMeta: (id: string, updates: { instrument: string; timeframe: string }) => void;
  onOpenSettings: () => void;
}

export const SignalOutputPanel: React.FC<SignalOutputPanelProps> = ({
  signal,
  riskSettings,
  fullImageDataUrl,
  isAnalyzing,
  error,
  hasUploadedChart,
  onRetry,
  onUpdateMeta,
  onOpenSettings,
}) => {
  const [copiedField, setCopiedField] = useState<'all' | 'target' | 'stop' | 'link' | null>(null);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const liveMetrics = signal
    ? computeRiskMetrics(
        {
          ...riskSettings,
          riskRewardRatio: signal.riskRewardRatio ?? riskSettings.riskRewardRatio,
        },
        signal.entryPrice,
        signal.targetPrice,
        signal.stopLoss
      )
    : null;

  const handleCopy = async (text: string, field: 'all' | 'target' | 'stop' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
    } catch {
      setExportError('Clipboard access was blocked by the browser.');
    }
  };

  const handleDownloadPng = async () => {
    if (!signal) return;
    setExportError(null);
    setIsExportingPng(true);
    try {
      await exportSignalCardPng(signal, fullImageDataUrl);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export PNG signal card.');
    } finally {
      setIsExportingPng(false);
    }
  };

  const isBuy = signal?.signal === 'BUY';

  return (
    <aside
      aria-label="Chart signal output"
      className="flex flex-col bg-white/90 dark:bg-[#111827]/85 backdrop-blur-md border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden shadow-xs"
    >
      {/* Header */}
      <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
            Trade Signal
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Buy or Sell · Target Price · Stop Loss
          </p>
        </div>
        {signal && (
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
            {formatSignalTimestamp(signal.createdAt)}
          </span>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 p-6 flex flex-col justify-between gap-6">
        <AnimatePresence mode="wait">
          {isAnalyzing ? (
            /* Geometry-matched skeleton loader */
            <motion.div
              key="loading"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col gap-6"
              aria-busy="true"
              aria-label="Analyzing chart screenshot"
            >
              <div className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="h-3.5 w-24 rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                <div className="h-9 w-44 rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
              </div>
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="h-3.5 w-20 rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                <div className="h-9 w-40 rounded bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
              </div>
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="h-10 w-full rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                <div className="grid grid-cols-3 gap-2">
                  <div className="h-9 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                  <div className="h-9 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                  <div className="h-9 rounded-lg bg-slate-100 dark:bg-slate-800/70 animate-pulse" />
                </div>
              </div>
            </motion.div>
          ) : error ? (
            /* Error State */
            <motion.div
              key="error"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col justify-center py-6"
            >
              <div
                role="alert"
                className="p-5 rounded-xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/60"
              >
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-rose-800 dark:text-rose-200 leading-relaxed">
                      {error}
                    </p>
                    {hasUploadedChart && (
                      <button
                        type="button"
                        onClick={onRetry}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Retry Analysis</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          ) : !signal ? (
            /* Empty State */
            <motion.div
              key="empty"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="flex-1 flex flex-col justify-between gap-6 py-2"
            >
              <div className="space-y-6">
                <div className="py-8 px-5 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#0B0F17]/40 text-center">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {hasUploadedChart
                      ? 'Screenshot ready for analysis'
                      : 'No chart analyzed yet'}
                  </p>
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {hasUploadedChart
                      ? 'Click Analyze Chart to generate a strict Buy or Sell signal with Target Price and Stop Loss.'
                      : 'Upload a PNG, JPEG, or JPG chart screenshot to receive a Buy or Sell call with exact price levels.'}
                  </p>
                </div>

                <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Target Price
                  </div>
                  <div className="mt-1.5 text-2xl font-mono font-semibold tabular-nums text-slate-300 dark:text-slate-700">
                    —
                  </div>
                </div>

                <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Stop Loss
                  </div>
                  <div className="mt-1.5 text-2xl font-mono font-semibold tabular-nums text-slate-300 dark:text-slate-700">
                    —
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono tabular-nums">
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    R:R {formatRatio(riskSettings.riskRewardRatio)}
                  </span>{' '}
                  · Risk {riskSettings.capitalRiskPercent}%
                </span>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Risk Settings
                </button>
              </div>
            </motion.div>
          ) : (
            /* Populated Strict Signal Output with Crisp Staggered Reveal */
            <motion.div
              key={signal.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col justify-between gap-6"
            >
              <div className="space-y-5">
                {/* Optional editable instrument / timeframe tags for clean exports */}
                <div className="grid grid-cols-3 gap-2.5 no-print">
                  <div className="col-span-2">
                    <label
                      htmlFor="signal-instrument"
                      className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Instrument
                    </label>
                    <input
                      id="signal-instrument"
                      type="text"
                      value={signal.instrument}
                      placeholder="e.g. BTC/USD"
                      onChange={(e) =>
                        onUpdateMeta(signal.id, {
                          instrument: e.target.value,
                          timeframe: signal.timeframe,
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm font-medium text-slate-900 dark:text-slate-100 bg-slate-50/90 dark:bg-[#0B0F17]/80 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 transition-colors"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="signal-timeframe"
                      className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                    >
                      Timeframe
                    </label>
                    <input
                      id="signal-timeframe"
                      type="text"
                      value={signal.timeframe}
                      placeholder="4H"
                      onChange={(e) =>
                        onUpdateMeta(signal.id, {
                          instrument: signal.instrument,
                          timeframe: e.target.value,
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm font-mono font-medium text-slate-900 dark:text-slate-100 bg-slate-50/90 dark:bg-[#0B0F17]/80 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-500 transition-colors"
                    />
                  </div>
                </div>

                {/* Dominant Focal Anchor: Strict BUY or SELL with Sheen + Effective Directional Palette */}
                <motion.div
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  className={`relative overflow-hidden p-5 rounded-xl border ${
                    isBuy
                      ? 'bg-gradient-to-br from-emerald-50 via-emerald-50/90 to-teal-50/80 dark:from-emerald-950/55 dark:via-emerald-950/35 dark:to-teal-950/30 border-emerald-300/90 dark:border-emerald-700/70 shadow-sm shadow-emerald-500/10'
                      : 'bg-gradient-to-br from-rose-50 via-red-50/90 to-orange-50/60 dark:from-rose-950/55 dark:via-red-950/35 dark:to-rose-950/25 border-rose-300/90 dark:border-rose-700/70 shadow-sm shadow-rose-500/10'
                  }`}
                >
                  {/* One-shot diagonal sheen sweep */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 w-1/2 animate-verdict-sheen ${
                      isBuy
                        ? 'bg-gradient-to-r from-transparent via-emerald-300/30 dark:via-emerald-400/20 to-transparent'
                        : 'bg-gradient-to-r from-transparent via-rose-300/30 dark:via-rose-400/20 to-transparent'
                    }`}
                  />

                  <div className="relative flex items-center justify-between gap-4">
                    <div>
                      <span
                        className={`text-xs font-semibold ${
                          isBuy
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-rose-800 dark:text-rose-300'
                        }`}
                      >
                        Action
                      </span>
                      <div
                        className={`mt-1 text-4xl sm:text-5xl font-extrabold tracking-tight font-display leading-none ${
                          isBuy
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {signal.signal}
                      </div>
                    </div>
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 border ${
                        isBuy
                          ? 'bg-emerald-500/15 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-500/15 border-rose-500/25 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {isBuy ? (
                        <ArrowUpRight className="w-7 h-7" />
                      ) : (
                        <ArrowDownRight className="w-7 h-7" />
                      )}
                    </div>
                  </div>
                </motion.div>

                {/* Target Price */}
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-end justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Target Price
                    </div>
                    <div className="mt-1 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400 truncate">
                      {signal.targetPrice}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(signal.targetPrice, 'target')}
                    aria-label="Copy target price"
                    className="no-print inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {copiedField === 'target' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </motion.div>

                {/* Stop Loss */}
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: 0.11, ease: [0.16, 1, 0.3, 1] }}
                  className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-end justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Stop Loss
                    </div>
                    <div className="mt-1 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400 truncate">
                      {signal.stopLoss}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(signal.stopLoss, 'stop')}
                    aria-label="Copy stop loss price"
                    className="no-print inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {copiedField === 'stop' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </motion.div>

                {/* Derived Risk Sizing Summary */}
                {liveMetrics && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="pt-4 border-t border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Risk Plan
                      </span>
                      <button
                        type="button"
                        onClick={onOpenSettings}
                        className="no-print text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Adjust Settings
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Risk : Reward</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                          {formatRatio(liveMetrics.effectiveRatio)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Capital Risk ({riskSettings.capitalRiskPercent}%)
                        </div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                          -{formatMoney(liveMetrics.maxRiskAmount, riskSettings.currency)}
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500 dark:text-slate-400">Est. Reward</div>
                        <div className="mt-0.5 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                          +{formatMoney(liveMetrics.potentialRewardAmount, riskSettings.currency)}
                        </div>
                      </div>
                      {liveMetrics.suggestedUnits !== null && (
                        <div>
                          <div className="text-slate-500 dark:text-slate-400">Position Size</div>
                          <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {formatUnits(liveMetrics.suggestedUnits)} units
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Export Controls */}
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2.5 no-print">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Export Signal for Subscribers
                </div>

                {exportError && (
                  <p className="text-xs text-rose-600 dark:text-rose-400 mb-2">{exportError}</p>
                )}

                <button
                  type="button"
                  onClick={() => handleCopy(buildSignalShareUrl(signal), 'link')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-sm shadow-blue-600/20 rounded-lg transition-all duration-150 active:scale-[0.985] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  {copiedField === 'link' ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Public Share Link Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4" />
                      <span>Copy Public Share Link</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={isExportingPng}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-white rounded-lg transition-all duration-150 active:scale-[0.985] whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  {isExportingPng ? (
                    <>
                      <Download className="w-4 h-4 animate-bounce" />
                      <span>Rendering PNG Card...</span>
                    </>
                  ) : (
                    <>
                      <ImageIcon className="w-4 h-4" />
                      <span>Download Signal Card (PNG)</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy(formatSignalPlainText(signal), 'all')}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {copiedField === 'all' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Text</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => exportSignalsCsv([signal])}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportSignalsJson([signal])}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>PDF</span>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
};
