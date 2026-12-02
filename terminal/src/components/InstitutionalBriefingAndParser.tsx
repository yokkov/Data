import { useState } from 'react';
import { FileCode2, Upload, ExternalLink, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { InstitutionalBriefing, ParsedTradingViewSignal } from '../types/trading';

interface InstitutionalBriefingAndParserProps {
  briefing: InstitutionalBriefing;
  groundingSources: Array<{ title: string; uri: string }>;
  onApplyParsedSignal: (signal: ParsedTradingViewSignal) => void;
  onAnalyzeImage: (file: File, notes: string) => Promise<void>;
  isAnalyzingImage: boolean;
  parserFeedback: { ok: boolean; message: string } | null;
  onRawParseRequest: (raw: string) => void;
}

const PRESET_LONG_JSON = JSON.stringify(
  {
    ticker: 'OANDA:XAUUSD',
    price: 2648.5,
    rsi: 36.4,
    atr: 14.8,
    vwap: 2652.2,
    ema50: 2654.0,
    ema200: 2628.5,
    htf_bias: 'bullish',
    sweep: 'SSL',
    mss: true,
  },
  null,
  2
);

const PRESET_SHORT_JSON = JSON.stringify(
  {
    ticker: 'XAUUSD',
    price: 2674.2,
    rsi: 71.8,
    atr: 16.4,
    vwap: 2666.0,
    ema50: 2661.5,
    ema200: 2639.0,
    htf_bias: 'bearish',
    sweep: 'BSL',
    mss: true,
  },
  null,
  2
);

const PRESET_REJECT_BTC = JSON.stringify(
  {
    ticker: 'BTCUSD',
    price: 96400,
    rsi: 62,
  },
  null,
  2
);

export function InstitutionalBriefingAndParser({
  briefing,
  groundingSources,
  onAnalyzeImage,
  isAnalyzingImage,
  parserFeedback,
  onRawParseRequest,
}: InstitutionalBriefingAndParserProps) {
  const [rawInput, setRawInput] = useState(PRESET_LONG_JSON);
  const [imageNotes, setImageNotes] = useState('');
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onAnalyzeImage(file, imageNotes);
    e.target.value = '';
  };

  const handleCopyTemplate = async () => {
    try {
      await navigator.clipboard.writeText(rawInput);
      setCopiedWebhook(true);
      window.setTimeout(() => setCopiedWebhook(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left 7 cols: Structured 3-Part Institutional Analysis */}
      <section
        aria-label="Analyse institutionnelle structurée XAU/USD"
        className="terminal-panel rounded-lg p-4 xl:col-span-7 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white">
            Briefing Quantitatif XAU/USD
          </h2>
          <span className="font-mono text-[11px] text-[#00f0ff]">SMC · ICT · LIQUIDITY FLOW</span>
        </div>

        <div className="flex flex-col gap-2.5 text-xs leading-relaxed">
          <div className="rounded border border-slate-800 bg-[#080410] p-3">
            <h3 className="font-mono text-[11px] font-bold text-[#00f0ff] mb-1">
              1. Contexte Macro &amp; Session
            </h3>
            <p className="text-slate-200">{briefing.contexteMacro}</p>
          </div>

          <div className="rounded border border-slate-800 bg-[#080410] p-3">
            <h3 className="font-mono text-[11px] font-bold text-[#b829ea] mb-1">
              2. Lecture Institutionnelle
            </h3>
            <p className="text-slate-200">{briefing.lectureInstitutionnelle}</p>
          </div>

          <div className="rounded border border-[#00ff9d]/30 bg-[#080410] p-3">
            <h3 className="font-mono text-[11px] font-bold text-[#00ff9d] mb-1">
              3. Plan d&apos;Exécution XAU/USD
            </h3>
            <p className="font-mono text-[11px] text-slate-100">{briefing.planExecution}</p>
          </div>
        </div>

        {groundingSources.length > 0 && (
          <div className="border-t border-slate-800 pt-2">
            <div className="font-mono text-[10px] text-slate-400 mb-1">
              Sources Google Search Grounding :
            </div>
            <div className="flex flex-wrap gap-2">
              {groundingSources.map((s) => (
                <a
                  key={s.uri}
                  href={s.uri}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-slate-800 bg-[#080410] px-2 py-0.5 font-mono text-[10px] text-[#00f0ff] hover:border-[#00f0ff]/60"
                >
                  <span className="max-w-[180px] truncate">{s.title}</span>
                  <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Right 5 cols: TradingView Webhook JSON / Indicator & Screenshot Parser */}
      <section
        aria-label="Parser TradingView et indicateurs XAU/USD"
        className="terminal-panel-cyan rounded-lg p-4 xl:col-span-5 flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-sm font-semibold text-white flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-[#00f0ff]" aria-hidden="true" />
            <span>Parser TradingView / Indicateurs</span>
          </h2>
          <div className="flex items-center gap-1 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setRawInput(PRESET_LONG_JSON)}
              className="rounded border border-slate-700 bg-[#080410] px-2 py-0.5 text-[#00ff9d] hover:border-[#00ff9d]/50 cursor-pointer"
            >
              JSON Long
            </button>
            <button
              type="button"
              onClick={() => setRawInput(PRESET_SHORT_JSON)}
              className="rounded border border-slate-700 bg-[#080410] px-2 py-0.5 text-[#ff2a6d] hover:border-[#ff2a6d]/50 cursor-pointer"
            >
              JSON Short
            </button>
            <button
              type="button"
              onClick={() => setRawInput(PRESET_REJECT_BTC)}
              className="rounded border border-slate-700 bg-[#080410] px-2 py-0.5 text-slate-300 hover:border-slate-500 cursor-pointer"
            >
              Test Rejet BTC
            </button>
          </div>
        </div>

        <div>
          <label htmlFor="tv-parser-input" className="sr-only">
            Données JSON webhook TradingView ou valeurs d&apos;indicateurs XAU/USD
          </label>
          <textarea
            id="tv-parser-input"
            rows={5}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            placeholder='{"ticker":"XAUUSD","price":2648.5,"rsi":36,"atr":14.5,"vwap":2652,"htf_bias":"bullish","sweep":"SSL","mss":true}'
            className="w-full rounded border border-slate-700 bg-[#080410] p-2.5 font-mono text-[11px] text-slate-100 focus:border-[#00f0ff] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRawParseRequest(rawInput)}
            className="rounded border border-[#00f0ff]/60 bg-[#00f0ff]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#00f0ff] hover:bg-[#00f0ff]/25 cursor-pointer whitespace-nowrap"
          >
            Analyser Signal XAU/USD
          </button>

          <label className="inline-flex items-center gap-1.5 rounded border border-[#b829ea]/50 bg-[#b829ea]/15 px-3 py-1.5 font-mono text-xs font-semibold text-purple-200 hover:bg-[#b829ea]/25 cursor-pointer whitespace-nowrap">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isAnalyzingImage ? 'Analyse capture...' : 'Capture Graphique'}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              disabled={isAnalyzingImage}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={handleCopyTemplate}
            className="rounded border border-slate-700 bg-[#080410] px-2.5 py-1.5 font-mono text-[11px] text-slate-300 hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            {copiedWebhook ? 'Copié ✓' : 'Copier JSON'}
          </button>
        </div>

        <input
          type="text"
          value={imageNotes}
          onChange={(e) => setImageNotes(e.target.value)}
          aria-label="Notes optionnelles pour la capture de graphique"
          placeholder="Notes capture optionnelles (ex: H1 SSL swept @ 2642)..."
          className="w-full rounded border border-slate-800 bg-[#080410] px-2.5 py-1 font-mono text-[11px] text-slate-300 focus:border-[#b829ea] focus:outline-none"
        />

        {parserFeedback && (
          <div
            role="status"
            data-testid="parser-feedback"
            className={`flex items-start gap-2 rounded border p-2 font-mono text-[11px] ${
              parserFeedback.ok
                ? 'border-[#00ff9d]/50 bg-[#00ff9d]/10 text-[#00ff9d]'
                : 'border-[#ff2a6d]/60 bg-[#ff2a6d]/15 text-[#ff8fab]'
            }`}
          >
            {parserFeedback.ok ? (
              <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            )}
            <span>{parserFeedback.message}</span>
          </div>
        )}
      </section>
    </div>
  );
}
