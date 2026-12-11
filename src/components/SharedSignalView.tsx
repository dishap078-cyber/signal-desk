import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  FileSpreadsheet,
  Link2,
} from 'lucide-react';
import { ChartSignal } from '../types';
import {
  exportSignalsCsv,
  formatSignalPlainText,
  formatSignalTimestamp,
} from '../utils/exportSignals';
import { computeRiskMetrics, formatMoney, formatRatio, formatUnits } from '../utils/riskMath';
import { buildSignalShareUrl } from '../utils/shareLink';

interface SharedSignalViewProps {
  signal: ChartSignal;
  onOpenDesk: () => void;
}

export const SharedSignalView: React.FC<SharedSignalViewProps> = ({ signal, onOpenDesk }) => {
  const [copied, setCopied] = useState<'link' | 'text' | null>(null);
  const isBuy = signal.signal === 'BUY';

  const hasRiskPlan =
    typeof signal.riskRewardRatio === 'number' &&
    typeof signal.capitalRiskPercent === 'number';

  const riskMetrics =
    hasRiskPlan && typeof signal.accountCapital === 'number' && signal.currency
      ? computeRiskMetrics(
          {
            riskRewardRatio: signal.riskRewardRatio!,
            capitalRiskPercent: signal.capitalRiskPercent!,
            accountCapital: signal.accountCapital,
            currency: signal.currency,
            stopLossStyle: 'balanced',
          },
          signal.entryPrice,
          signal.targetPrice,
          signal.stopLoss
        )
      : null;

  const copyText = async (value: string, key: 'link' | 'text') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  return (
    <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-10">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-lg bg-white/92 dark:bg-[#111827]/88 backdrop-blur-md border border-slate-200/90 dark:border-slate-800/90 rounded-2xl overflow-hidden shadow-sm"
      >
        {/* Top Bar */}
        <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-4">
          <span className="text-base font-extrabold tracking-tight font-display bg-gradient-to-r from-slate-900 via-blue-800 to-indigo-700 dark:from-white dark:via-blue-200 dark:to-indigo-300 bg-clip-text text-transparent">
            SignalDesk
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {formatSignalTimestamp(signal.createdAt)}
          </span>
        </div>

        <div className="p-6 space-y-6">
          {/* Instrument Metadata */}
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Shared Subscriber Signal
            </div>
            <div className="mt-1 flex items-baseline gap-2.5">
              <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-50">
                {signal.instrument || 'Chart Signal'}
              </h1>
              {signal.timeframe && (
                <span className="text-sm font-mono text-slate-500 dark:text-slate-400">
                  · {signal.timeframe}
                </span>
              )}
            </div>
          </div>

          {/* Decisive BUY / SELL Card */}
          <div
            className={`relative overflow-hidden p-5 rounded-xl border ${
              isBuy
                ? 'bg-gradient-to-br from-emerald-50 via-emerald-50/90 to-teal-50/80 dark:from-emerald-950/55 dark:via-emerald-950/35 dark:to-teal-950/30 border-emerald-300/90 dark:border-emerald-700/70'
                : 'bg-gradient-to-br from-rose-50 via-red-50/90 to-orange-50/60 dark:from-rose-950/55 dark:via-red-950/35 dark:to-rose-950/25 border-rose-300/90 dark:border-rose-700/70'
            }`}
          >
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
                  className={`mt-1 text-5xl font-extrabold tracking-tight font-display leading-none ${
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
          </div>

          {/* Target Price & Stop Loss */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="pt-3">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Target Price
              </div>
              <div className="mt-1 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {signal.targetPrice}
              </div>
            </div>

            <div className="pt-3 sm:border-l sm:border-slate-200 dark:sm:border-slate-800 sm:pl-4">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Stop Loss
              </div>
              <div className="mt-1 text-2xl sm:text-3xl font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                {signal.stopLoss}
              </div>
            </div>
          </div>

          {/* Risk Plan if shared */}
          {hasRiskPlan && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Risk : Reward</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                  {formatRatio(riskMetrics?.effectiveRatio ?? signal.riskRewardRatio!)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Capital Risk</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                  {signal.capitalRiskPercent}%
                  {riskMetrics && signal.currency
                    ? ` · -${formatMoney(riskMetrics.maxRiskAmount, signal.currency)}`
                    : ''}
                </div>
              </div>
              {riskMetrics && signal.currency && (
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Est. Reward</div>
                  <div className="mt-0.5 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    +{formatMoney(riskMetrics.potentialRewardAmount, signal.currency)}
                  </div>
                </div>
              )}
              {riskMetrics?.suggestedUnits !== null && riskMetrics?.suggestedUnits !== undefined && (
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Position Size</div>
                  <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatUnits(riskMetrics.suggestedUnits)} units
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyText(buildSignalShareUrl(signal), 'link')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              {copied === 'link' ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Copy Share Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => copyText(formatSignalPlainText(signal), 'text')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied === 'text' ? (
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
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenDesk}
            className="w-full inline-flex items-center justify-center gap-2 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Analyze a new chart in SignalDesk</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};
