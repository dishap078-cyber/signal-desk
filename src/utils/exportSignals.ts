import { ChartSignal } from '../types';
import { formatMoney, formatRatio } from './riskMath';

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'chart';
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(value: string): string {
  const safe = String(value ?? '');
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function formatSignalTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatSignalPlainText(entry: ChartSignal): string {
  const headerParts = [entry.instrument || 'Chart Signal', entry.timeframe].filter(Boolean);
  const prefix = headerParts.join(' · ');
  const lines = [
    prefix,
    `Signal: ${entry.signal}`,
    `Target Price: ${entry.targetPrice}`,
    `Stop Loss: ${entry.stopLoss}`,
  ];
  if (entry.riskRewardRatio) {
    const riskSummary = [
      `R:R ${formatRatio(entry.riskRewardRatio)}`,
      entry.capitalRiskPercent ? `Risk ${entry.capitalRiskPercent}%` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    lines.push(riskSummary);
  }
  return lines.join('\n');
}

export function exportSignalsCsv(entries: ChartSignal[], filename?: string): void {
  const headers = [
    'Timestamp',
    'Instrument',
    'Timeframe',
    'Signal',
    'Target Price',
    'Stop Loss',
    'Risk Reward Ratio',
    'Capital Risk %',
    'Risk Amount',
    'File Name',
  ];

  const rows = entries.map((item) => {
    const riskAmount =
      item.accountCapital !== undefined && item.capitalRiskPercent !== undefined && item.currency
        ? formatMoney((item.accountCapital * item.capitalRiskPercent) / 100, item.currency)
        : '—';

    return [
      item.createdAt,
      item.instrument || 'Unlabeled',
      item.timeframe || '—',
      item.signal,
      item.targetPrice,
      item.stopLoss,
      item.riskRewardRatio ? formatRatio(item.riskRewardRatio) : '—',
      item.capitalRiskPercent !== undefined ? `${item.capitalRiskPercent}%` : '—',
      riskAmount,
      item.fileName,
    ];
  });

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const targetName =
    filename ||
    (entries.length === 1
      ? `signaldesk-${slugify(entries[0].instrument || entries[0].signal)}-${entries[0].signal.toLowerCase()}.csv`
      : `signaldesk-signals-${new Date().toISOString().slice(0, 10)}.csv`);
  triggerDownload(blob, targetName);
}

export function exportSignalsJson(entries: ChartSignal[], filename?: string): void {
  const payload = entries.map((item) => ({
    id: item.id,
    createdAt: item.createdAt,
    instrument: item.instrument || null,
    timeframe: item.timeframe || null,
    signal: item.signal,
    targetPrice: item.targetPrice,
    stopLoss: item.stopLoss,
    riskRewardRatio: item.riskRewardRatio ? formatRatio(item.riskRewardRatio) : null,
    capitalRiskPercent: item.capitalRiskPercent ?? null,
    accountCapital: item.accountCapital ?? null,
    currency: item.currency ?? null,
    fileName: item.fileName,
  }));

  const jsonContent = JSON.stringify(entries.length === 1 ? payload[0] : payload, null, 2);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  const targetName =
    filename ||
    (entries.length === 1
      ? `signaldesk-${slugify(entries[0].instrument || entries[0].signal)}-${entries[0].signal.toLowerCase()}.json`
      : `signaldesk-signals-${new Date().toISOString().slice(0, 10)}.json`);
  triggerDownload(blob, targetName);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load chart image for export.'));
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function exportSignalCardPng(
  entry: ChartSignal,
  fullImageDataUrl?: string
): Promise<void> {
  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas export is unavailable in this browser.');
  }

  const isBuy = entry.signal === 'BUY';
  const accentColor = isBuy ? '#22C55E' : '#EF4444';
  const accentBg = isBuy ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)';
  const accentBorder = isBuy ? 'rgba(34, 197, 94, 0.35)' : 'rgba(239, 68, 68, 0.35)';

  // Canvas background
  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(0, 0, width, height);

  // Header bar
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, width, 76);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 76.5);
  ctx.lineTo(width, 76.5);
  ctx.stroke();

  // Wordmark
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('SignalDesk', 36, 46);

  // Right header metadata
  const metaParts = [
    entry.instrument || 'Chart Signal',
    entry.timeframe,
    formatSignalTimestamp(entry.createdAt),
  ].filter(Boolean);
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(metaParts.join('  ·  '), width - 36, 44);
  ctx.textAlign = 'left';

  // Left chart container
  const chartX = 36;
  const chartY = 108;
  const chartW = 796;
  const chartH = 576;

  drawRoundedRect(ctx, chartX, chartY, chartW, chartH, 12);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Draw uploaded chart image inside frame with contain math
  const sourceUrl = fullImageDataUrl || entry.thumbnailDataUrl;
  if (sourceUrl) {
    try {
      const img = await loadImage(sourceUrl);
      const pad = 12;
      const innerW = chartW - pad * 2;
      const innerH = chartH - pad * 2;
      const scale = Math.min(innerW / img.naturalWidth, innerH / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const drawX = chartX + pad + (innerW - drawW) / 2;
      const drawY = chartY + pad + (innerH - drawH) / 2;

      ctx.save();
      drawRoundedRect(ctx, chartX + 1, chartY + 1, chartW - 2, chartH - 2, 11);
      ctx.clip();
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      ctx.restore();
    } catch {
      // Proceed gracefully with empty dark frame
    }
  }

  // Right signal panel
  const panelX = 860;
  const panelY = 108;
  const panelW = 384;
  const panelH = 576;

  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 12);
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Panel kicker
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Subscriber Signal', panelX + 32, panelY + 48);

  // Instrument title
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
  const titleText = entry.instrument || 'Uploaded Chart';
  ctx.fillText(titleText.slice(0, 20), panelX + 32, panelY + 84);

  if (entry.timeframe) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(`Timeframe · ${entry.timeframe}`, panelX + 32, panelY + 112);
  }

  // BUY / SELL verdict box
  const boxY = panelY + 144;
  const boxH = 128;
  drawRoundedRect(ctx, panelX + 32, boxY, panelW - 64, boxH, 10);
  ctx.fillStyle = accentBg;
  ctx.fill();
  ctx.strokeStyle = accentBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.font = '600 13px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Action', panelX + 56, boxY + 34);

  ctx.fillStyle = accentColor;
  ctx.font = '800 54px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(entry.signal, panelX + 56, boxY + 98);

  // Direction arrow symbol
  ctx.font = '700 42px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(isBuy ? '↗' : '↘', panelX + panelW - 56, boxY + 94);
  ctx.textAlign = 'left';

  // Divider above Target Price
  const targetY = boxY + boxH + 46;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 32, targetY - 22);
  ctx.lineTo(panelX + panelW - 32, targetY - 22);
  ctx.stroke();

  // Target Price row
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Target Price', panelX + 32, targetY + 6);

  ctx.fillStyle = '#22C55E';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(entry.targetPrice, panelX + 32, targetY + 52);

  // Divider above Stop Loss
  const stopY = targetY + 108;
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 32, stopY - 24);
  ctx.lineTo(panelX + panelW - 32, stopY - 24);
  ctx.stroke();

  // Stop Loss row
  ctx.fillStyle = '#94A3B8';
  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Stop Loss', panelX + 32, stopY + 4);

  ctx.fillStyle = '#EF4444';
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText(entry.stopLoss, panelX + 32, stopY + 50);

  // Footer metadata inside panel
  const riskLineParts = [
    entry.riskRewardRatio ? `R:R ${formatRatio(entry.riskRewardRatio)}` : '',
    entry.capitalRiskPercent !== undefined ? `Capital Risk ${entry.capitalRiskPercent}%` : '',
  ].filter(Boolean);

  if (riskLineParts.length > 0) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.fillText(riskLineParts.join('  ·  '), panelX + 32, panelY + panelH - 52);
  }

  ctx.fillStyle = '#64748B';
  ctx.font = '400 12px "DM Sans", system-ui, sans-serif';
  ctx.fillText(`Source: ${entry.fileName.slice(0, 34)}`, panelX + 32, panelY + panelH - 26);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) {
    throw new Error('Failed to generate PNG signal card.');
  }

  const filename = `signaldesk-${slugify(entry.instrument || 'chart')}-${entry.signal.toLowerCase()}.png`;
  triggerDownload(blob, filename);
}
