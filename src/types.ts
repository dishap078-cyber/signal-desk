export type SignalDirection = 'BUY' | 'SELL';

export type AllowedMimeType = 'image/png' | 'image/jpeg';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'USDT';

export type StopLossStyle = 'tight' | 'balanced' | 'wide';

export interface RiskSettings {
  riskRewardRatio: number;
  accountCapital: number;
  capitalRiskPercent: number;
  currency: CurrencyCode;
  stopLossStyle: StopLossStyle;
}

export interface UploadedChart {
  fileName: string;
  mimeType: AllowedMimeType;
  sizeBytes: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface ChartSignal {
  id: string;
  signal: SignalDirection;
  targetPrice: string;
  stopLoss: string;
  entryPrice?: string;
  instrument: string;
  timeframe: string;
  fileName: string;
  mimeType: AllowedMimeType;
  createdAt: string;
  thumbnailDataUrl: string;
  riskRewardRatio?: number;
  capitalRiskPercent?: number;
  accountCapital?: number;
  currency?: CurrencyCode;
}

export interface AnalyzeApiResponse {
  signal: SignalDirection;
  targetPrice: string;
  stopLoss: string;
  entryPrice: string;
  instrument: string;
  timeframe: string;
}
