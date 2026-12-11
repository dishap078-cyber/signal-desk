import { UploadedChart } from '../types';

export interface SampleChartSpec {
  id: string;
  label: string;
  symbol: string;
  timeframe: string;
  fileName: string;
  bias: 'bullish' | 'bearish';
}

export const SAMPLE_CHARTS: SampleChartSpec[] = [
  {
    id: 'btc-breakout',
    label: 'BTC/USD 4H',
    symbol: 'BTC/USD',
    timeframe: '4H',
    fileName: 'btcusd-4h-chart.png',
    bias: 'bullish',
  },
  {
    id: 'xau-rejection',
    label: 'XAU/USD 1H',
    symbol: 'XAU/USD',
    timeframe: '1H',
    fileName: 'xauusd-1h-chart.png',
    bias: 'bearish',
  },
];

interface Candle {
  open: number;
  high: number;
  low: number;
  close: number;
}

function buildSampleCandles(bias: 'bullish' | 'bearish'): { candles: Candle[]; decimals: number } {
  if (bias === 'bullish') {
    const closes = [
      91200, 91550, 91300, 91800, 92150, 91900, 92400, 92850, 92600, 93100,
      93450, 93200, 92950, 93350, 93700, 93550, 93950, 94300, 94150, 94600,
      94950, 94750, 95200, 95650, 95400, 95900, 96350, 96800, 96600, 97250,
    ];
    const candles: Candle[] = closes.map((close, idx) => {
      const open = idx === 0 ? 90950 : closes[idx - 1];
      const wickUp = 180 + ((idx * 73) % 260);
      const wickDown = 140 + ((idx * 59) % 240);
      return {
        open,
        close,
        high: Math.max(open, close) + wickUp,
        low: Math.min(open, close) - wickDown,
      };
    });
    return { candles, decimals: 2 };
  }

  const closes = [
    2698.4, 2694.2, 2696.8, 2691.5, 2688.0, 2690.6, 2684.5, 2681.2, 2683.4, 2678.0,
    2674.5, 2676.9, 2671.2, 2667.8, 2670.1, 2665.4, 2661.0, 2663.2, 2658.6, 2654.2,
    2656.5, 2651.0, 2647.4, 2649.1, 2643.8, 2639.5, 2641.2, 2635.6, 2631.4, 2627.8,
  ];
  const candles: Candle[] = closes.map((close, idx) => {
    const open = idx === 0 ? 2701.5 : closes[idx - 1];
    const wickUp = 2.1 + ((idx * 17) % 34) / 10;
    const wickDown = 1.9 + ((idx * 13) % 28) / 10;
    return {
      open,
      close,
      high: Math.max(open, close) + wickUp,
      low: Math.min(open, close) - wickDown,
    };
  });
  return { candles, decimals: 2 };
}

export function generateSampleChartImage(spec: SampleChartSpec): UploadedChart {
  const width = 1200;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not generate sample chart.');
  }

  const { candles, decimals } = buildSampleCandles(spec.bias);
  const allHighs = candles.map((c) => c.high);
  const allLows = candles.map((c) => c.low);
  const rawMax = Math.max(...allHighs);
  const rawMin = Math.min(...allLows);
  const padPrice = (rawMax - rawMin) * 0.16;
  const maxPrice = rawMax + padPrice;
  const minPrice = rawMin - padPrice;

  const plotLeft = 42;
  const plotTop = 64;
  const plotRight = width - 122;
  const plotBottom = height - 56;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  const priceToY = (price: number) =>
    plotTop + ((maxPrice - price) / (maxPrice - minPrice)) * plotH;

  // Dark TradingView-style background
  ctx.fillStyle = '#0D131F';
  ctx.fillRect(0, 0, width, height);

  // Header ticker bar
  ctx.fillStyle = '#F1F5F9';
  ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${spec.symbol} · ${spec.timeframe}`, plotLeft, 38);

  const latest = candles[candles.length - 1];
  ctx.fillStyle = spec.bias === 'bullish' ? '#22C55E' : '#EF4444';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(
    `O ${latest.open.toFixed(decimals)}   H ${latest.high.toFixed(decimals)}   L ${latest.low.toFixed(decimals)}   C ${latest.close.toFixed(decimals)}`,
    plotLeft + 210,
    38
  );

  // Horizontal gridlines & right Y-axis labels
  const steps = 8;
  ctx.lineWidth = 1;
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const price = maxPrice - ratio * (maxPrice - minPrice);
    const y = Math.round(plotTop + ratio * plotH) + 0.5;

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.beginPath();
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(price.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }), plotRight + 12, y + 4);
  }

  // Right price axis separator
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.beginPath();
  ctx.moveTo(plotRight + 0.5, plotTop);
  ctx.lineTo(plotRight + 0.5, plotBottom);
  ctx.stroke();

  // Moving average line (EMA 7)
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let ema = candles[0].close;
  const k = 2 / (7 + 1);
  const slotW = plotW / candles.length;
  candles.forEach((c, idx) => {
    ema = c.close * k + ema * (1 - k);
    const x = plotLeft + idx * slotW + slotW * 0.5;
    const y = priceToY(ema);
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Candlesticks
  const bodyW = Math.max(8, Math.floor(slotW * 0.56));
  candles.forEach((c, idx) => {
    const cx = Math.round(plotLeft + idx * slotW + slotW * 0.5);
    const isUp = c.close >= c.open;
    const color = isUp ? '#22C55E' : '#EF4444';

    // Wick
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, priceToY(c.high));
    ctx.lineTo(cx, priceToY(c.low));
    ctx.stroke();

    // Body
    const yOpen = priceToY(c.open);
    const yClose = priceToY(c.close);
    const bodyTop = Math.min(yOpen, yClose);
    const bodyH = Math.max(3, Math.abs(yClose - yOpen));
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(cx - bodyW / 2), Math.round(bodyTop), bodyW, Math.round(bodyH));
  });

  // Current price dashed line & Y-axis tag
  const lastY = priceToY(latest.close);
  const lastColor = spec.bias === 'bullish' ? '#22C55E' : '#EF4444';
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = lastColor;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(plotLeft, lastY);
  ctx.lineTo(plotRight, lastY);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = lastColor;
  ctx.fillRect(plotRight + 2, lastY - 12, 114, 24);
  ctx.fillStyle = '#0B0F17';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.fillText(
    latest.close.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
    plotRight + 10,
    lastY + 4
  );

  // Bottom time axis labels
  ctx.fillStyle = '#64748B';
  ctx.font = '500 12px "JetBrains Mono", monospace';
  const timeLabels = ['Dec 06', 'Dec 07', 'Dec 08', 'Dec 09', 'Dec 10'];
  timeLabels.forEach((lbl, idx) => {
    const x = plotLeft + (idx / (timeLabels.length - 1)) * (plotW - 50);
    ctx.fillText(lbl, x, plotBottom + 28);
  });

  const dataUrl = canvas.toDataURL('image/png');
  const approxBytes = Math.round((dataUrl.length * 3) / 4);

  return {
    fileName: spec.fileName,
    mimeType: 'image/png',
    sizeBytes: approxBytes,
    dataUrl,
    width,
    height,
  };
}
