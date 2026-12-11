import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg']);
const MAX_BASE64_LENGTH = 15 * 1024 * 1024; // ~11 MB binary image

interface AnalyzeChartPayload {
  imageBase64?: string;
  mimeType?: string;
  fileName?: string;
  riskRewardRatio?: number;
  stopLossStyle?: 'tight' | 'balanced' | 'wide';
}

interface RawGeminiSignal {
  isChart: boolean;
  invalidReason?: string;
  signal: 'BUY' | 'SELL';
  entryPrice: string;
  targetPrice: string;
  stopLoss: string;
  instrument: string;
  timeframe: string;
}

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | undefined;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('MISSING_API_KEY');
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clampRiskReward(raw?: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 2;
  return Math.min(10, Math.max(0.5, Math.round(raw * 100) / 100));
}

function normalizeStopStyle(raw?: string): 'tight' | 'balanced' | 'wide' {
  if (raw === 'tight' || raw === 'wide') return raw;
  return 'balanced';
}

async function analyzeWithRetry(
  ai: GoogleGenAI,
  imageBase64: string,
  mimeType: string,
  riskRewardRatio: number,
  stopLossStyle: 'tight' | 'balanced' | 'wide'
): Promise<RawGeminiSignal> {
  const stopHint =
    stopLossStyle === 'tight'
      ? 'tight stop just beyond the nearest micro swing'
      : stopLossStyle === 'wide'
        ? 'wide structural stop beyond major swing support/resistance'
        : 'balanced stop beyond the recent swing low/high';

  const systemInstruction = [
    'Technical chart reader. Inspect the price chart and Y-axis price scale.',
    'If the image is NOT a financial price chart, set isChart=false with a short invalidReason.',
    'If isChart=true: commit strictly to BUY or SELL (never HOLD/WAIT).',
    `Read exact prices from the Y-axis with matching decimals: set entryPrice to the latest candle close/current price, place stopLoss as a ${stopHint}, and calibrate targetPrice to match a 1:${riskRewardRatio} Risk:Reward ratio (|targetPrice - entryPrice| = ${riskRewardRatio} * |entryPrice - stopLoss|).`,
    'For BUY: targetPrice > entryPrice > stopLoss. For SELL: targetPrice < entryPrice < stopLoss.',
    'Extract visible instrument ticker and timeframe, or "" if absent. Return only JSON.',
  ].join(' ');

  const imagePart = {
    inlineData: {
      mimeType,
      data: imageBase64,
    },
  };

  const textPart = {
    text: `Return BUY or SELL with exact entryPrice, targetPrice, and stopLoss from the chart Y-axis calibrated to a 1:${riskRewardRatio} risk-reward ratio.`,
  };

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash-lite',
        contents: { parts: [imagePart, textPart] },
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.MINIMAL,
          },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isChart: {
                type: Type.BOOLEAN,
                description: 'True if the screenshot shows a financial or trading price chart.',
              },
              invalidReason: {
                type: Type.STRING,
                description: 'Brief reason only when isChart is false.',
              },
              signal: {
                type: Type.STRING,
                enum: ['BUY', 'SELL'],
                description: 'Strict trade direction: BUY or SELL.',
              },
              entryPrice: {
                type: Type.STRING,
                description: 'Latest visible price on the chart Y-axis.',
              },
              targetPrice: {
                type: Type.STRING,
                description: 'Exact target price read from the chart price scale.',
              },
              stopLoss: {
                type: Type.STRING,
                description: 'Exact stop loss price read from the chart price scale.',
              },
              instrument: {
                type: Type.STRING,
                description: 'Visible ticker or asset pair, or empty string if absent.',
              },
              timeframe: {
                type: Type.STRING,
                description: 'Visible chart timeframe (e.g., 15m, 1H, 4H, 1D), or empty string if absent.',
              },
            },
            required: [
              'isChart',
              'signal',
              'entryPrice',
              'targetPrice',
              'stopLoss',
              'instrument',
              'timeframe',
            ],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Empty response returned from chart analysis model.');
      }

      const parsed = JSON.parse(rawText) as RawGeminiSignal;
      return parsed;
    } catch (error: unknown) {
      lastError = error;
      const status = (error as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw error;
      }
      if (attempt < 1) {
        await sleep(350);
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze-chart', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType, riskRewardRatio, stopLossStyle } =
        req.body as AnalyzeChartPayload;

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please upload a chart screenshot before analyzing.' });
        return;
      }

      if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())) {
        res.status(400).json({
          error: 'Unsupported file format. Please upload a PNG, JPEG, or JPG chart screenshot.',
        });
        return;
      }

      const cleanedBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      if (!cleanedBase64 || cleanedBase64.length > MAX_BASE64_LENGTH) {
        res.status(413).json({
          error: 'Screenshot file is too large. Please upload an image under 10 MB.',
        });
        return;
      }

      const safeRatio = clampRiskReward(riskRewardRatio);
      const safeStopStyle = normalizeStopStyle(stopLossStyle);

      const ai = getGeminiClient();
      const result = await analyzeWithRetry(
        ai,
        cleanedBase64,
        mimeType.toLowerCase(),
        safeRatio,
        safeStopStyle
      );

      if (!result.isChart) {
        res.status(422).json({
          error:
            result.invalidReason?.trim() ||
            'This image does not appear to contain a readable trading chart. Please upload a clear candlestick or price chart screenshot.',
        });
        return;
      }

      const normalizedSignal = result.signal === 'SELL' ? 'SELL' : 'BUY';
      const targetPrice = String(result.targetPrice ?? '').trim();
      const stopLoss = String(result.stopLoss ?? '').trim();
      const entryPrice = String(result.entryPrice ?? '').trim();

      if (!targetPrice || !stopLoss) {
        res.status(422).json({
          error:
            'Could not read a clear price axis from this screenshot. Please include the chart price scale on the right and try again.',
        });
        return;
      }

      res.json({
        signal: normalizedSignal,
        targetPrice,
        stopLoss,
        entryPrice,
        instrument: String(result.instrument ?? '').trim(),
        timeframe: String(result.timeframe ?? '').trim(),
      });
    } catch (error: unknown) {
      const errObj = error as { message?: string; status?: number };
      const message = errObj?.message || 'Unable to analyze chart screenshot.';

      if (message === 'MISSING_API_KEY') {
        res.status(500).json({
          error: 'Gemini API key is not configured. Please check Settings > Secrets.',
        });
        return;
      }

      if (errObj?.status === 403 || errObj?.status === 401 || message.includes('API_KEY_INVALID')) {
        res.status(403).json({
          error: 'API key error. Please verify your Gemini API key in Settings > Secrets.',
        });
        return;
      }

      if (errObj?.status === 429 || message.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Rate limit reached. Please wait a moment and try analyzing the chart again.',
        });
        return;
      }

      console.error('Chart analysis error:', error);
      res.status(500).json({
        error: 'Chart analysis failed unexpectedly. Please try again with a clear PNG, JPEG, or JPG screenshot.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SignalDesk server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
