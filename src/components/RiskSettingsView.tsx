import React from 'react';
import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import { CurrencyCode, RiskSettings, StopLossStyle } from '../types';
import {
  computeRiskMetrics,
  DEFAULT_RISK_SETTINGS,
  formatMoney,
  formatRatio,
} from '../utils/riskMath';

interface RiskSettingsViewProps {
  settings: RiskSettings;
  onChange: (next: RiskSettings) => void;
  onGoToDesk: () => void;
}

const RR_PRESETS = [1.5, 2, 3, 4];
const RISK_PCT_PRESETS = [0.5, 1, 2, 3];
const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR', 'USDT'];
const STOP_STYLES: { value: StopLossStyle; label: string; hint: string }[] = [
  {
    value: 'tight',
    label: 'Tight',
    hint: 'Places stop loss close to the nearest micro swing for intraday setups.',
  },
  {
    value: 'balanced',
    label: 'Balanced',
    hint: 'Places stop loss beyond the most recent clear swing high or low.',
  },
  {
    value: 'wide',
    label: 'Wide',
    hint: 'Places stop loss past major structure to tolerate higher volatility.',
  },
];

const SPRING_TAB = { type: 'spring' as const, stiffness: 420, damping: 32 };

export const RiskSettingsView: React.FC<RiskSettingsViewProps> = ({
  settings,
  onChange,
  onGoToDesk,
}) => {
  const metrics = computeRiskMetrics(settings);
  const breakEvenWinRate =
    settings.riskRewardRatio > 0
      ? (100 / (1 + settings.riskRewardRatio)).toFixed(1)
      : '50.0';
  const rewardPctOfCapital = (settings.capitalRiskPercent * settings.riskRewardRatio)
    .toFixed(2)
    .replace(/\.00$/, '');

  const updateField = <K extends keyof RiskSettings>(key: K, value: RiskSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const activeStopMeta =
    STOP_STYLES.find((s) => s.value === settings.stopLossStyle) ?? STOP_STYLES[1];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Main Settings Form */}
      <section
        aria-label="Risk and position settings"
        className="lg:col-span-8 bg-white/90 dark:bg-[#111827]/85 backdrop-blur-md border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden flex flex-col shadow-xs"
      >
        <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800/90 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
              Trade Risk Parameters
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Applied automatically to every new chart analysis and subscriber export.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_RISK_SETTINGS)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
        </div>

        <div className="p-6 divide-y divide-slate-200 dark:divide-slate-800">
          {/* Risk Reward Ratio */}
          <div className="pb-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <label
                htmlFor="rr-input"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Risk-to-Reward Ratio
              </label>
              <span className="text-xs font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                Active · {formatRatio(settings.riskRewardRatio)}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Calibrates the Target Price distance relative to your Stop Loss on every analyzed chart.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="Risk reward presets"
                className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-[#0B0F17]/90 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                {RR_PRESETS.map((preset) => {
                  const active = settings.riskRewardRatio === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateField('riskRewardRatio', preset)}
                      className={`relative px-3.5 py-1.5 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                        active
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="rr-preset-pill"
                          transition={SPRING_TAB}
                          className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                        />
                      )}
                      <span className="relative z-10">1:{preset}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">1 :</span>
                <input
                  id="rr-input"
                  type="number"
                  min={0.5}
                  max={10}
                  step={0.1}
                  value={settings.riskRewardRatio}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isFinite(val)) {
                      updateField('riskRewardRatio', Math.min(10, Math.max(0.5, val)));
                    }
                  }}
                  className="w-24 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50/90 dark:bg-[#0B0F17]/80 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
                />
              </div>
            </div>
          </div>

          {/* Account Capital & Currency */}
          <div className="py-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <label
                htmlFor="capital-input"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Account Capital & Currency
              </label>
              <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-400 font-semibold">
                {formatMoney(settings.accountCapital, settings.currency)}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Used to compute your exact capital at risk, projected profit, and suggested unit size per signal.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <input
                id="capital-input"
                type="number"
                min={0}
                step={100}
                value={settings.accountCapital}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  updateField('accountCapital', Number.isFinite(val) && val >= 0 ? val : 0);
                }}
                className="w-44 px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50/90 dark:bg-[#0B0F17]/80 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
              />

              <div
                role="group"
                aria-label="Account currency"
                className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-[#0B0F17]/90 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                {CURRENCIES.map((code) => {
                  const active = settings.currency === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => updateField('currency', code)}
                      className={`relative px-3 py-1.5 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="currency-pill"
                          transition={SPRING_TAB}
                          className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{code}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Capital Risk Per Trade */}
          <div className="py-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <label
                htmlFor="risk-pct-input"
                className="text-sm font-semibold text-slate-900 dark:text-slate-100"
              >
                Capital Risk per Trade (%)
              </label>
              <span className="text-xs font-mono font-semibold tabular-nums text-rose-600 dark:text-rose-400">
                {settings.capitalRiskPercent}% · {formatMoney(metrics.maxRiskAmount, settings.currency)}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Maximum percentage of total capital exposed if the Stop Loss level is hit.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <div
                role="group"
                aria-label="Capital risk presets"
                className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-[#0B0F17]/90 border border-slate-200 dark:border-slate-800 rounded-lg"
              >
                {RISK_PCT_PRESETS.map((pct) => {
                  const active = settings.capitalRiskPercent === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => updateField('capitalRiskPercent', pct)}
                      className={`relative px-3.5 py-1.5 text-xs font-mono font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                        active
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="risk-pct-pill"
                          transition={SPRING_TAB}
                          className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{pct}%</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="risk-pct-input"
                  type="number"
                  min={0.1}
                  max={25}
                  step={0.1}
                  value={settings.capitalRiskPercent}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    if (Number.isFinite(val)) {
                      updateField('capitalRiskPercent', Math.min(25, Math.max(0.1, val)));
                    }
                  }}
                  className="w-24 px-3 py-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 bg-slate-50/90 dark:bg-[#0B0F17]/80 border border-slate-200 dark:border-slate-800 rounded-lg focus:outline-none focus:border-blue-600 dark:focus:border-blue-500"
                />
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">%</span>
              </div>
            </div>
          </div>

          {/* Stop Loss Placement */}
          <div className="pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Stop Loss Placement
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                {settings.stopLossStyle}
              </span>
            </div>

            <div
              role="group"
              aria-label="Stop loss placement style"
              className="inline-flex items-center gap-1 p-1 bg-slate-100/90 dark:bg-[#0B0F17]/90 border border-slate-200 dark:border-slate-800 rounded-lg"
            >
              {STOP_STYLES.map((style) => {
                const active = settings.stopLossStyle === style.value;
                return (
                  <button
                    key={style.value}
                    type="button"
                    onClick={() => updateField('stopLossStyle', style.value)}
                    className={`relative px-4 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="stop-style-pill"
                        transition={SPRING_TAB}
                        className="absolute inset-0 bg-white dark:bg-slate-800 rounded-md shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{style.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              {activeStopMeta.hint}
            </p>
          </div>
        </div>
      </section>

      {/* Live Risk Calculator Summary */}
      <aside
        aria-label="Per-trade risk summary"
        className="lg:col-span-4 bg-white/90 dark:bg-[#111827]/85 backdrop-blur-md border border-slate-200/90 dark:border-slate-800/90 rounded-xl overflow-hidden flex flex-col justify-between shadow-xs"
      >
        <div>
          <div className="px-6 py-4 border-b border-slate-200/90 dark:border-slate-800/90">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-display">
              Per-Trade Risk Summary
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Live calculation from your settings
            </p>
          </div>

          <div className="p-6 divide-y divide-slate-200 dark:divide-slate-800">
            <div className="pb-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">Target Risk : Reward</div>
              <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                {formatRatio(settings.riskRewardRatio)}
              </div>
            </div>

            <div className="py-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Max Capital Risk ({settings.capitalRiskPercent}%)
              </div>
              <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">
                -{formatMoney(metrics.maxRiskAmount, settings.currency)}
              </div>
            </div>

            <div className="py-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Projected Reward (+{rewardPctOfCapital}%)
              </div>
              <div className="mt-1 text-2xl font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                +{formatMoney(metrics.potentialRewardAmount, settings.currency)}
              </div>
            </div>

            <div className="pt-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Break-Even Win Rate
              </div>
              <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {breakEvenWinRate}%
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Minimum win rate required to stay net-positive at {formatRatio(settings.riskRewardRatio)}.
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onGoToDesk}
            className="w-full inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-sm shadow-blue-600/25 rounded-lg transition-all duration-150 active:scale-[0.985] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            Back to Signal Desk
          </button>
        </div>
      </aside>
    </div>
  );
};
