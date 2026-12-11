import { CurrencyCode, RiskSettings } from '../types';

export const DEFAULT_RISK_SETTINGS: RiskSettings = {
  riskRewardRatio: 2,
  accountCapital: 10000,
  capitalRiskPercent: 1,
  currency: 'USD',
  stopLossStyle: 'balanced',
};

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  USDT: 'USDT ',
};

export function formatMoney(amount: number, currency: CurrencyCode): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (currency === 'USDT') {
    return `${formatted} USDT`;
  }
  return `${CURRENCY_SYMBOLS[currency]}${formatted}`;
}

export function formatRatio(ratio: number): string {
  const safe = Number.isFinite(ratio) && ratio > 0 ? ratio : 2;
  const rounded = Number.isInteger(safe) ? safe.toString() : safe.toFixed(1).replace(/\.0$/, '');
  return `1:${rounded}`;
}

export function parseChartPrice(value?: string): number | null {
  if (!value) return null;
  const cleaned = value.replace(/[^0-9.-]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export interface ComputedRiskMetrics {
  maxRiskAmount: number;
  potentialRewardAmount: number;
  effectiveRatio: number;
  suggestedUnits: number | null;
}

export function computeRiskMetrics(
  settings: RiskSettings,
  entryPriceStr?: string,
  targetPriceStr?: string,
  stopLossStr?: string
): ComputedRiskMetrics {
  const capital = Math.max(0, settings.accountCapital || 0);
  const riskPct = Math.max(0, Math.min(100, settings.capitalRiskPercent || 0));
  const maxRiskAmount = (capital * riskPct) / 100;

  const entry = parseChartPrice(entryPriceStr);
  const target = parseChartPrice(targetPriceStr);
  const stop = parseChartPrice(stopLossStr);

  let effectiveRatio = settings.riskRewardRatio;
  let suggestedUnits: number | null = null;

  if (entry !== null && stop !== null) {
    const riskPerUnit = Math.abs(entry - stop);
    if (riskPerUnit > 0) {
      if (maxRiskAmount > 0) {
        suggestedUnits = maxRiskAmount / riskPerUnit;
      }
      if (target !== null) {
        const rewardPerUnit = Math.abs(target - entry);
        if (rewardPerUnit > 0) {
          effectiveRatio = Math.round((rewardPerUnit / riskPerUnit) * 100) / 100;
        }
      }
    }
  }

  const potentialRewardAmount = maxRiskAmount * effectiveRatio;

  return {
    maxRiskAmount,
    potentialRewardAmount,
    effectiveRatio,
    suggestedUnits,
  };
}

export function formatUnits(units: number): string {
  if (!Number.isFinite(units) || units <= 0) return '—';
  if (units >= 1000) {
    return units.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  if (units >= 1) {
    return units.toLocaleString('en-US', { maximumFractionDigits: 3 });
  }
  return units.toLocaleString('en-US', { maximumFractionDigits: 5 });
}
