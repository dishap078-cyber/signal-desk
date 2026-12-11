import { ChartSignal, CurrencyCode } from '../types';

interface CompactSharedPayload {
  s: 'BUY' | 'SELL';
  tp: string;
  sl: string;
  ep?: string;
  i?: string;
  tf?: string;
  rr?: number;
  cr?: number;
  cap?: number;
  cur?: CurrencyCode;
  t: string;
}

const VALID_CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'INR', 'USDT'];

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64url: string): string {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64url.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildSignalShareUrl(entry: ChartSignal): string {
  const compact: CompactSharedPayload = {
    s: entry.signal,
    tp: entry.targetPrice,
    sl: entry.stopLoss,
    t: entry.createdAt,
  };
  if (entry.entryPrice) compact.ep = entry.entryPrice;
  if (entry.instrument) compact.i = entry.instrument;
  if (entry.timeframe) compact.tf = entry.timeframe;
  if (typeof entry.riskRewardRatio === 'number') compact.rr = entry.riskRewardRatio;
  if (typeof entry.capitalRiskPercent === 'number') compact.cr = entry.capitalRiskPercent;
  if (typeof entry.accountCapital === 'number') compact.cap = entry.accountCapital;
  if (entry.currency) compact.cur = entry.currency;

  const encoded = toBase64Url(JSON.stringify(compact));
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#signal=${encoded}`;
}

export function parseSharedSignalFromHash(hash: string): ChartSignal | null {
  try {
    if (!hash || !hash.startsWith('#signal=')) return null;
    const encoded = hash.slice('#signal='.length).trim();
    if (!encoded || encoded.length > 4000) return null;

    const rawJson = fromBase64Url(encoded);
    const parsed = JSON.parse(rawJson) as Partial<CompactSharedPayload>;

    if (parsed.s !== 'BUY' && parsed.s !== 'SELL') return null;
    if (typeof parsed.tp !== 'string' || !parsed.tp.trim()) return null;
    if (typeof parsed.sl !== 'string' || !parsed.sl.trim()) return null;

    const safeCurrency =
      parsed.cur && VALID_CURRENCIES.includes(parsed.cur) ? parsed.cur : undefined;

    return {
      id: `shared-${Date.now()}`,
      signal: parsed.s,
      targetPrice: parsed.tp.trim().slice(0, 40),
      stopLoss: parsed.sl.trim().slice(0, 40),
      entryPrice: typeof parsed.ep === 'string' ? parsed.ep.trim().slice(0, 40) : undefined,
      instrument: typeof parsed.i === 'string' ? parsed.i.trim().slice(0, 40) : '',
      timeframe: typeof parsed.tf === 'string' ? parsed.tf.trim().slice(0, 16) : '',
      fileName: 'shared-signal',
      mimeType: 'image/png',
      createdAt:
        typeof parsed.t === 'string' && !Number.isNaN(new Date(parsed.t).getTime())
          ? parsed.t
          : new Date().toISOString(),
      thumbnailDataUrl: '',
      riskRewardRatio:
        typeof parsed.rr === 'number' && Number.isFinite(parsed.rr) ? parsed.rr : undefined,
      capitalRiskPercent:
        typeof parsed.cr === 'number' && Number.isFinite(parsed.cr) ? parsed.cr : undefined,
      accountCapital:
        typeof parsed.cap === 'number' && Number.isFinite(parsed.cap) ? parsed.cap : undefined,
      currency: safeCurrency,
    };
  } catch {
    return null;
  }
}
