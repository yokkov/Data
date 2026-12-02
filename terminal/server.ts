import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import {
  MarketDataError,
  createCandleCache,
  fetchXauCandles,
  higherTimeframeOf,
  isChartTimeframe,
} from './src/market/twelveData';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
/** Candles are re-fetched at most once per minute per timeframe (Twelve Data free tier: 8 req/min). */
const CANDLE_CACHE_TTL_MS = 60_000;
const candleCache = createCandleCache(CANDLE_CACHE_TTL_MS);

function getMarketDataApiKey(): string | null {
  const key = process.env.TWELVE_DATA_API_KEY;
  return key && key !== 'MY_TWELVE_DATA_API_KEY' ? key : null;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractJsonBlock(rawText: string): Record<string, unknown> | null {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : rawText.trim();
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, engine: 'XAU/USD ONLY', timestamp: new Date().toISOString() });
  });

  app.get('/api/market/candles', async (req, res) => {
    const timeframe = req.query.timeframe;
    if (!isChartTimeframe(timeframe)) {
      res.status(400).json({ error: 'Timeframe invalide (M5, M15, H1 ou H4).' });
      return;
    }
    const apiKey = getMarketDataApiKey();
    if (!apiKey) {
      res.status(503).json({
        error: 'TWELVE_DATA_API_KEY absente côté serveur : aucune donnée de marché réelle disponible.',
      });
      return;
    }

    const htfTimeframe = higherTimeframeOf(timeframe);
    try {
      const [candles, htfCandles] = await Promise.all([
        candleCache(timeframe, () => fetchXauCandles(timeframe, apiKey, fetch)),
        candleCache(htfTimeframe, () => fetchXauCandles(htfTimeframe, apiKey, fetch)),
      ]);
      res.json({
        source: 'twelvedata',
        timeframe,
        htfTimeframe,
        candles,
        htfCandles,
        fetchedAtIso: new Date().toISOString(),
      });
    } catch (err) {
      if (err instanceof MarketDataError) {
        console.error(`[market-data] ${timeframe}: ${err.message}`);
        res.status(err.httpStatus).json({ error: err.message });
        return;
      }
      console.error('[market-data] unexpected error', err);
      res.status(500).json({ error: 'Erreur interne lors de la récupération des bougies.' });
    }
  });

  app.post('/api/market/live-grounding', async (_req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Clé GEMINI_API_KEY absente côté serveur. Mode SIMULATION / ANALYSE SUR DONNÉES DISPONIBLES maintenu.',
      });
      return;
    }

    try {
      const prompt = `Search the latest real-time market data right now for:
1. XAU/USD (Gold Spot price in USD per ounce)
2. DXY (US Dollar Index) and its daily trend/bias (BULLISH, BEARISH, or NEUTRAL)
3. US10Y (US 10-Year Treasury Yield percentage)
4. Next or most recent high-impact US macro release (NFP Non-Farm Payrolls, CPI, FOMC/Fed, Powell, PCE, or PMI) with previous, consensus, and actual if released.

Respond ONLY with a valid JSON object matching this exact structure (no extra commentary):
{
  "xauPrice": 2650.00,
  "dxyPrice": 105.50,
  "dxyBias": "BULLISH" | "BEARISH" | "NEUTRAL",
  "us10yYield": 4.20,
  "macroNote": "Short French summary of today's Gold/DXY/Fed macro context",
  "nextHighImpactEvent": {
    "title": "US Non-Farm Payrolls (NFP)",
    "dateLabel": "Date & UTC time",
    "previous": "185K",
    "consensus": "190K",
    "actual": null
  }
}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const parsed = extractJsonBlock(response.text ?? '');
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
      const sources: Array<{ title: string; uri: string }> = [];
      for (const c of chunks) {
        const web = (c as { web?: { title?: string; uri?: string } }).web;
        if (web?.uri) {
          sources.push({
            title: web.title || web.uri,
            uri: web.uri,
          });
        }
      }

      if (!parsed) {
        res.status(502).json({
          error: 'Réponse de recherche temps réel non structurée. Mode SIMULATION conservé.',
          sources,
        });
        return;
      }

      res.json({
        xauPrice: typeof parsed.xauPrice === 'number' ? parsed.xauPrice : null,
        dxyPrice: typeof parsed.dxyPrice === 'number' ? parsed.dxyPrice : null,
        dxyBias:
          parsed.dxyBias === 'BULLISH' || parsed.dxyBias === 'BEARISH' || parsed.dxyBias === 'NEUTRAL'
            ? parsed.dxyBias
            : null,
        us10yYield: typeof parsed.us10yYield === 'number' ? parsed.us10yYield : null,
        macroNote: typeof parsed.macroNote === 'string' ? parsed.macroNote : 'Données macro actualisées via Google Search.',
        nextHighImpactEvent:
          parsed.nextHighImpactEvent && typeof parsed.nextHighImpactEvent === 'object'
            ? parsed.nextHighImpactEvent
            : null,
        sources: sources.slice(0, 5),
        fetchedAtIso: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur réseau Gemini Search Grounding';
      res.status(500).json({ error: `Échec du rafraîchissement live : ${msg}` });
    }
  });

  app.post('/api/analyze/chart', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Clé GEMINI_API_KEY absente pour l’analyse multimodale de capture.',
      });
      return;
    }

    const { imageBase64, mimeType, notes } = req.body as {
      imageBase64?: string;
      mimeType?: string;
      notes?: string;
    };

    if (!imageBase64 && !notes) {
      res.status(400).json({ error: 'Fournissez une capture de graphique XAU/USD ou des notes.' });
      return;
    }

    try {
      const parts: Array<
        | { text: string }
        | { inlineData: { mimeType: string; data: string } }
      > = [];

      if (imageBase64) {
        const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, '');
        parts.push({
          inlineData: {
            mimeType: mimeType || 'image/png',
            data: cleanBase64,
          },
        });
      }

      parts.push({
        text: `Tu es un moteur quantitatif institutionnel (SMC/ICT) dédié EXCLUSIVEMENT à XAU/USD.
Vérifie d'abord si l'image/texte concerne XAU/USD (Gold/Or). Si c'est un autre actif (BTC, EURUSD, action, indice), mets isXauUsd=false et refuse l'analyse dans rejectionReason.
Sinon extrais les niveaux observables : prix actuel, biais HTF (BULLISH/BEARISH/NEUTRAL), RSI, ATR, VWAP, type de prise de liquidité (BSL/SSL/NONE), présence MSS/CHoCH, et zone FVG/OB éventuelle.
Notes utilisateur : ${notes || 'Aucune'}.`,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isXauUsd: { type: Type.BOOLEAN },
              rejectionReason: { type: Type.STRING },
              price: { type: Type.NUMBER },
              htfBias: { type: Type.STRING },
              rsi: { type: Type.NUMBER },
              atr: { type: Type.NUMBER },
              vwap: { type: Type.NUMBER },
              sweepType: { type: Type.STRING },
              mssConfirmed: { type: Type.BOOLEAN },
              summaryFr: { type: Type.STRING },
            },
            required: ['isXauUsd', 'summaryFr'],
          },
        },
      });

      const jsonStr = (response.text ?? '{}').trim();
      const result = JSON.parse(jsonStr) as Record<string, unknown>;
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur analyse multimodale';
      res.status(500).json({ error: `Erreur d’analyse capture : ${msg}` });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build dist/index.html missing');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`XAU/USD Institutional Terminal listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();
