import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Candle,
  DirectionalBias,
  InstitutionalZone,
  LiquidityPool,
  PremiumDiscountMatrix,
  Timeframe,
  TradePlan,
} from '../types/trading';

interface XauChartWorkspaceProps {
  candles: Candle[];
  pools: LiquidityPool[];
  zones: InstitutionalZone[];
  pdMatrix: PremiumDiscountMatrix;
  tradePlan: TradePlan;
  timeframe: Timeframe;
  bias: DirectionalBias;
  midnightNyOpen: number | null;
  londonOpen: number | null;
  midnightNyIndex: number | null;
  londonOpenIndex: number | null;
  onTimeframeChange: (tf: Timeframe) => void;
  onBiasChange: (bias: DirectionalBias) => void;
}

export function XauChartWorkspace({
  candles,
  pools,
  zones,
  pdMatrix,
  tradePlan,
  timeframe,
  bias,
  midnightNyOpen,
  londonOpen,
  midnightNyIndex,
  londonOpenIndex,
  onTimeframeChange,
  onBiasChange,
}: XauChartWorkspaceProps) {
  const [chartTab, setChartTab] = useState<'SMC_CANVAS' | 'TRADINGVIEW'>('SMC_CANVAS');
  const [showLiquidity, setShowLiquidity] = useState(true);
  const [showPoi, setShowPoi] = useState(true);
  const [showPdMatrix, setShowPdMatrix] = useState(true);
  const [showOpens, setShowOpens] = useState(true);
  const [visibleCount, setVisibleCount] = useState(48);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 860, height: 390 });

  const startOffset = Math.max(0, candles.length - visibleCount);
  const visibleCandles = useMemo(() => candles.slice(startOffset), [candles, startOffset]);

  const activeCandle = useMemo(() => {
    if (visibleCandles.length === 0) return null;
    if (hoveredIndex !== null && visibleCandles[hoveredIndex]) return visibleCandles[hoveredIndex];
    return visibleCandles[visibleCandles.length - 1];
  }, [visibleCandles, hoveredIndex]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(320, Math.floor(entry.contentRect.width));
        const h = w < 640 ? 310 : 390;
        setCanvasSize({ width: w, height: h });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (chartTab !== 'SMC_CANVAS') return;
    const canvas = canvasRef.current;
    if (!canvas || visibleCandles.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const { width, height } = canvasSize;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padLeft = 14;
    const padRight = 76;
    const padTop = 20;
    const padBottom = 28;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    // Deep dark violet background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#080410');
    bgGrad.addColorStop(0.65, '#0e061b');
    bgGrad.addColorStop(1, '#140826');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle retro-futuristic synthwave horizon grid in bottom 38%
    const horizonY = padTop + plotH * 0.62;
    ctx.save();
    ctx.beginPath();
    ctx.rect(padLeft, horizonY, plotW, height - padBottom - horizonY);
    ctx.clip();

    ctx.strokeStyle = 'rgba(184, 41, 234, 0.14)';
    ctx.lineWidth = 1;
    const vanishX = padLeft + plotW * 0.5;
    for (let i = -8; i <= 8; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * 24, horizonY);
      ctx.lineTo(vanishX + i * 115, height - padBottom);
      ctx.stroke();
    }
    const hRows = 6;
    for (let r = 0; r <= hRows; r++) {
      const t = Math.pow(r / hRows, 1.7);
      const y = horizonY + t * (height - padBottom - horizonY);
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
    }
    ctx.restore();

    const prices: number[] = [];
    for (const c of visibleCandles) {
      prices.push(c.high, c.low);
    }
    if (showLiquidity) {
      for (const p of pools) prices.push(p.price);
    }
    prices.push(tradePlan.stopLoss, tradePlan.tp1, tradePlan.tp2);
    const rawMin = Math.min(...prices);
    const rawMax = Math.max(...prices);
    const span = Math.max(4, rawMax - rawMin);
    const minP = rawMin - span * 0.08;
    const maxP = rawMax + span * 0.08;

    const priceToY = (p: number) => padTop + ((maxP - p) / (maxP - minP)) * plotH;
    const stepX = plotW / visibleCandles.length;
    const indexToX = (idx: number) => padLeft + (idx + 0.5) * stepX;

    const setupYs = [
      priceToY(tradePlan.tp2),
      priceToY(tradePlan.tp1),
      priceToY(tradePlan.entryMid),
      priceToY(tradePlan.stopLoss),
    ];

    // Horizontal price gridlines (skip axis text within 16px of a setup badge)
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const gridSteps = 5;
    for (let i = 0; i <= gridSteps; i++) {
      const p = minP + ((maxP - minP) * i) / gridSteps;
      const y = priceToY(p);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      const tooCloseToBadge = setupYs.some((sy) => Math.abs(sy - y) < 16);
      if (!tooCloseToBadge) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(p.toFixed(2), padLeft + plotW + 6, y);
      }
    }

    // Institutional Time Anchors: Midnight NY Open & London Open
    if (showOpens) {
      const nyLocal = midnightNyIndex !== null ? midnightNyIndex - startOffset : -1;
      const ldnLocal = londonOpenIndex !== null ? londonOpenIndex - startOffset : -1;
      if (midnightNyOpen !== null && nyLocal >= 0 && nyLocal < visibleCandles.length) {
        const nx = indexToX(nyLocal);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(184, 41, 234, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(nx, padTop);
        ctx.lineTo(nx, padTop + plotH);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#d8b4fe';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`NY 00:00 (${midnightNyOpen.toFixed(1)})`, nx + 4, padTop + 10);
      }
      if (londonOpen !== null && ldnLocal >= 0 && ldnLocal < visibleCandles.length) {
        const lx = indexToX(ldnLocal);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, padTop);
        ctx.lineTo(lx, padTop + plotH);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = '#67e8f9';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`LDN OPEN (${londonOpen.toFixed(1)})`, lx + 4, padTop + 22);
      }
    }

    // Premium / Discount 50% Equilibrium Overlay
    if (showPdMatrix) {
      const eqY = priceToY(pdMatrix.equilibrium);
      const highY = priceToY(pdMatrix.swingHigh);
      const lowY = priceToY(pdMatrix.swingLow);

      ctx.fillStyle = 'rgba(255, 42, 109, 0.045)';
      ctx.fillRect(padLeft, highY, plotW, Math.max(0, eqY - highY));

      ctx.fillStyle = 'rgba(0, 255, 157, 0.045)';
      ctx.fillRect(padLeft, eqY, plotW, Math.max(0, lowY - eqY));

      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, eqY);
      ctx.lineTo(padLeft + plotW, eqY);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#00f0ff';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText('EQ 50%', padLeft + plotW - 50, eqY - 8);
    }

    // Order Blocks & Fair Value Gaps
    if (showPoi) {
      for (const z of zones) {
        const sIdx = Math.max(0, z.startIndex - startOffset);
        const eIdx = Math.min(visibleCandles.length - 1, z.endIndex - startOffset);
        if (eIdx < 0) continue;
        const x1 = padLeft + sIdx * stepX;
        const x2 = padLeft + (eIdx + 1) * stepX;
        const yTop = priceToY(z.top);
        const yBot = priceToY(z.bottom);
        const h = Math.max(4, yBot - yTop);
        const isBullZone = z.direction === 'BULLISH';

        ctx.fillStyle =
          z.kind === 'FVG'
            ? isBullZone
              ? 'rgba(0, 255, 157, 0.14)'
              : 'rgba(255, 42, 109, 0.14)'
            : 'rgba(184, 41, 234, 0.16)';
        ctx.fillRect(x1, yTop, x2 - x1, h);

        ctx.strokeStyle =
          z.kind === 'FVG'
            ? isBullZone
              ? 'rgba(0, 255, 157, 0.55)'
              : 'rgba(255, 42, 109, 0.55)'
            : 'rgba(184, 41, 234, 0.65)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x1, yTop, x2 - x1, h);

        ctx.fillStyle = isBullZone ? '#00ff9d' : '#ff8fab';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(z.kind === 'FVG' ? 'FVG' : 'OB', x1 + 4, yTop + 9);
      }
    }

    // BSL / SSL Liquidity Pools
    if (showLiquidity) {
      for (const pool of pools) {
        const y = priceToY(pool.price);
        ctx.save();
        ctx.setLineDash(pool.swept ? [2, 3] : [6, 4]);
        ctx.strokeStyle =
          pool.type === 'BSL' ? 'rgba(255, 42, 109, 0.65)' : 'rgba(0, 240, 255, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = pool.type === 'BSL' ? '#ff5c8d' : '#00f0ff';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(
          `${pool.type}${pool.swept ? ' SWEPT' : ''} ${pool.price.toFixed(2)}`,
          padLeft + 6,
          pool.type === 'BSL' ? y - 8 : y + 10
        );

        if (pool.swept && pool.sweepCandleIndex !== undefined) {
          const localSweep = pool.sweepCandleIndex - startOffset;
          if (localSweep >= 0 && localSweep < visibleCandles.length) {
            const sx = indexToX(localSweep);
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.arc(sx, y, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Setup Trade Plan Levels: ENTRY, SL, TP1, TP2
    const drawSetupLine = (price: number, color: string, tag: string) => {
      const y = priceToY(price);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(padLeft + plotW * 0.56, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.fillRect(padLeft + plotW + 2, y - 9, padRight - 6, 18);
      ctx.fillStyle = '#080410';
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillText(price.toFixed(1), padLeft + plotW + 6, y);

      ctx.fillStyle = color;
      ctx.font = 'bold 10px "JetBrains Mono", monospace';
      ctx.fillText(tag, padLeft + plotW * 0.57, y - 8);
    };

    drawSetupLine(tradePlan.tp2, '#00ff9d', `TP2 (1:${tradePlan.rrTp2})`);
    drawSetupLine(tradePlan.tp1, '#34d399', `TP1 (1:${tradePlan.rrTp1})`);
    drawSetupLine(tradePlan.entryMid, '#00f0ff', 'ENTRY');
    drawSetupLine(tradePlan.stopLoss, '#ff2a6d', 'SL');

    // Candlesticks
    const candleW = Math.max(3, Math.min(14, stepX * 0.64));
    for (let i = 0; i < visibleCandles.length; i++) {
      const c = visibleCandles[i];
      const x = indexToX(i);
      const isUp = c.close >= c.open;
      const color = isUp ? '#00ff9d' : '#ff2a6d';
      const yHigh = priceToY(c.high);
      const yLow = priceToY(c.low);
      const yOpen = priceToY(c.open);
      const yClose = priceToY(c.close);

      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, yHigh);
      ctx.lineTo(x, yLow);
      ctx.stroke();

      const bodyTop = Math.min(yOpen, yClose);
      const bodyH = Math.max(2, Math.abs(yClose - yOpen));
      ctx.fillStyle = color;
      ctx.fillRect(x - candleW / 2, bodyTop, candleW, bodyH);

      const labelEvery = Math.max(4, Math.floor(visibleCandles.length / 6));
      if (i % labelEvery === 0 || i === visibleCandles.length - 1) {
        ctx.fillStyle = '#64748b';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(c.label, x, height - 11);
        ctx.textAlign = 'left';
      }
    }

    // Hover crosshair
    if (hoveredIndex !== null && visibleCandles[hoveredIndex]) {
      const hx = indexToX(hoveredIndex);
      const hy = priceToY(visibleCandles[hoveredIndex].close);
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padTop);
      ctx.lineTo(hx, padTop + plotH);
      ctx.moveTo(padLeft, hy);
      ctx.lineTo(padLeft + plotW, hy);
      ctx.stroke();
      ctx.restore();
    }
  }, [
    visibleCandles,
    startOffset,
    pools,
    zones,
    pdMatrix,
    tradePlan,
    canvasSize,
    chartTab,
    showLiquidity,
    showPoi,
    showPdMatrix,
    showOpens,
    midnightNyOpen,
    londonOpen,
    midnightNyIndex,
    londonOpenIndex,
    hoveredIndex,
  ]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || visibleCandles.length === 0) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const padLeft = 14;
    const padRight = 76;
    const plotW = canvasSize.width - padLeft - padRight;
    if (x < padLeft || x > padLeft + plotW) {
      setHoveredIndex(null);
      return;
    }
    const idx = Math.min(
      visibleCandles.length - 1,
      Math.max(0, Math.floor(((x - padLeft) / plotW) * visibleCandles.length))
    );
    setHoveredIndex(idx);
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    setVisibleCount((prev) => {
      const delta = e.deltaY > 0 ? 4 : -4;
      return Math.max(20, Math.min(candles.length, prev + delta));
    });
  };

  return (
    <section
      aria-label="Graphique institutionnel XAU/USD"
      className="terminal-panel rounded-lg p-4 flex flex-col gap-3"
    >
      {/* Chart Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-sm font-semibold tracking-wide text-white mr-2">
            Structure XAU/USD · {timeframe}
          </h2>

          <div role="tablist" aria-label="Timeframe XAU/USD" className="flex items-center gap-1 rounded bg-[#080410] p-0.5 border border-slate-800">
            {(['M5', 'M15', 'H1', 'H4'] as Timeframe[]).map((tf) => (
              <button
                key={tf}
                type="button"
                role="tab"
                aria-selected={timeframe === tf}
                onClick={() => onTimeframeChange(tf)}
                className={`px-2.5 py-1 font-mono text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                  timeframe === tf
                    ? 'bg-[#b829ea]/30 text-[#00f0ff] border border-[#b829ea]/60'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Biais structurel" className="flex items-center gap-1 rounded bg-[#080410] p-0.5 border border-slate-800">
            <button
              type="button"
              onClick={() => onBiasChange('BULLISH')}
              className={`px-2.5 py-1 font-mono text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                bias === 'BULLISH'
                  ? 'bg-[#00ff9d]/20 text-[#00ff9d] border border-[#00ff9d]/50'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Scénario Long (SSL)
            </button>
            <button
              type="button"
              onClick={() => onBiasChange('BEARISH')}
              className={`px-2.5 py-1 font-mono text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
                bias === 'BEARISH'
                  ? 'bg-[#ff2a6d]/20 text-[#ff2a6d] border border-[#ff2a6d]/50'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Scénario Short (BSL)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {chartTab === 'SMC_CANVAS' && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setShowLiquidity((v) => !v)}
                className={`px-2 py-1 rounded border cursor-pointer whitespace-nowrap ${
                  showLiquidity
                    ? 'border-[#00f0ff]/50 bg-[#00f0ff]/10 text-[#00f0ff]'
                    : 'border-slate-800 text-slate-500'
                }`}
              >
                BSL/SSL
              </button>
              <button
                type="button"
                onClick={() => setShowPoi((v) => !v)}
                className={`px-2 py-1 rounded border cursor-pointer whitespace-nowrap ${
                  showPoi
                    ? 'border-[#b829ea]/50 bg-[#b829ea]/15 text-purple-200'
                    : 'border-slate-800 text-slate-500'
                }`}
              >
                OB/FVG
              </button>
              <button
                type="button"
                onClick={() => setShowPdMatrix((v) => !v)}
                className={`px-2 py-1 rounded border cursor-pointer whitespace-nowrap ${
                  showPdMatrix
                    ? 'border-[#00ff9d]/50 bg-[#00ff9d]/10 text-[#00ff9d]'
                    : 'border-slate-800 text-slate-500'
                }`}
              >
                P/D 50%
              </button>
              <button
                type="button"
                onClick={() => setShowOpens((v) => !v)}
                className={`px-2 py-1 rounded border cursor-pointer whitespace-nowrap ${
                  showOpens
                    ? 'border-purple-400/50 bg-purple-500/15 text-purple-200'
                    : 'border-slate-800 text-slate-500'
                }`}
              >
                NY/LDN Opens
              </button>
            </div>
          )}

          <div role="tablist" aria-label="Source graphique" className="flex items-center gap-1 rounded bg-[#080410] p-0.5 border border-slate-800">
            <button
              type="button"
              role="tab"
              aria-selected={chartTab === 'SMC_CANVAS'}
              onClick={() => setChartTab('SMC_CANVAS')}
              className={`px-2.5 py-1 font-mono text-xs rounded cursor-pointer whitespace-nowrap ${
                chartTab === 'SMC_CANVAS'
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Quant SMC
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chartTab === 'TRADINGVIEW'}
              onClick={() => setChartTab('TRADINGVIEW')}
              className={`px-2.5 py-1 font-mono text-xs rounded cursor-pointer whitespace-nowrap ${
                chartTab === 'TRADINGVIEW'
                  ? 'bg-[#00f0ff]/20 text-[#00f0ff]'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              TradingView Live
            </button>
          </div>
        </div>
      </div>

      {/* OHLC Readout + P/D Bar Gauge */}
      {chartTab === 'SMC_CANVAS' && activeCandle && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-y border-slate-800/80 py-1.5 font-mono text-xs tabular-nums">
          <div className="flex flex-wrap items-center gap-3 text-slate-300">
            <span className="text-slate-500">{activeCandle.label} UTC</span>
            <span>
              O <strong className="text-white">{activeCandle.open.toFixed(2)}</strong>
            </span>
            <span>
              H <strong className="text-[#00ff9d]">{activeCandle.high.toFixed(2)}</strong>
            </span>
            <span>
              L <strong className="text-[#ff2a6d]">{activeCandle.low.toFixed(2)}</strong>
            </span>
            <span>
              C <strong className="text-white">{activeCandle.close.toFixed(2)}</strong>
            </span>
            <span className="text-slate-400">Vol {activeCandle.volume}</span>
            {visibleCount < candles.length && (
              <button
                type="button"
                onClick={() => setVisibleCount(candles.length)}
                className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-[#00f0ff] cursor-pointer"
              >
                Reset Zoom ({visibleCount}/{candles.length})
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="text-slate-400">Matrice P/D:</span>
            <div className="relative h-2 w-24 overflow-hidden rounded-full bg-slate-800" aria-hidden="true">
              <div className="absolute inset-y-0 left-0 w-1/2 bg-[#00ff9d]/30" />
              <div className="absolute inset-y-0 right-0 w-1/2 bg-[#ff2a6d]/30" />
              <div
                className="absolute top-0 bottom-0 w-1 bg-white"
                style={{ left: `${Math.max(2, Math.min(96, pdMatrix.positionPercent))}%` }}
              />
            </div>
            <span
              className={`font-semibold ${
                pdMatrix.zone === 'DISCOUNT'
                  ? 'text-[#00ff9d]'
                  : pdMatrix.zone === 'PREMIUM'
                    ? 'text-[#ff2a6d]'
                    : 'text-[#00f0ff]'
              }`}
            >
              {pdMatrix.zone} ({pdMatrix.positionPercent}%)
            </span>
          </div>
        </div>
      )}

      {/* Chart Surface */}
      <div ref={containerRef} className="relative w-full overflow-hidden rounded border border-[#b829ea]/25 bg-[#080410]">
        {chartTab === 'SMC_CANVAS' ? (
          <canvas
            ref={canvasRef}
            data-testid="xau-smc-canvas"
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoveredIndex(null)}
            onWheel={handleWheel}
            style={{ width: canvasSize.width, height: canvasSize.height }}
            className="block w-full cursor-crosshair"
          />
        ) : (
          <div className="h-[390px] w-full bg-[#080410]">
            <iframe
              title="TradingView OANDA:XAUUSD"
              src="https://s.tradingview.com/widgetembed/?symbol=OANDA%3AXAUUSD&interval=15&hidesidetoolbar=0&symboledit=0&saveimage=0&toolbarbg=080410&theme=dark&style=1&timezone=Etc%2FUTC"
              className="h-full w-full border-0"
              loading="lazy"
            />
          </div>
        )}
      </div>

      {/* Active Setup Levels Strip */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        <div className="rounded border border-[#00f0ff]/35 bg-[#0a0616] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">ENTRY ZONE</div>
          <div className="font-mono text-xs font-bold tabular-nums text-[#00f0ff]">
            {tradePlan.entryLow.toFixed(2)} – {tradePlan.entryHigh.toFixed(2)}
          </div>
        </div>
        <div className="rounded border border-[#ff2a6d]/40 bg-[#0a0616] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">STOP LOSS (INV.)</div>
          <div className="font-mono text-xs font-bold tabular-nums text-[#ff2a6d]">
            {tradePlan.stopLoss.toFixed(2)}
          </div>
        </div>
        <div className="rounded border border-[#00ff9d]/35 bg-[#0a0616] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">TP1 (INT. LIQ.)</div>
          <div className="font-mono text-xs font-bold tabular-nums text-[#00ff9d]">
            {tradePlan.tp1.toFixed(2)}
          </div>
        </div>
        <div className="rounded border border-[#00ff9d]/50 bg-[#0a0616] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">TP2 (EXT. LIQ.)</div>
          <div className="font-mono text-xs font-bold tabular-nums text-[#00ff9d]">
            {tradePlan.tp2.toFixed(2)}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded border border-[#b829ea]/45 bg-[#0a0616] px-3 py-2">
          <div className="font-mono text-[10px] text-slate-400">RATIO R:R MAX</div>
          <div className="font-mono text-xs font-bold tabular-nums text-white">
            1:{tradePlan.rrTp2.toFixed(2)} ({tradePlan.direction})
          </div>
        </div>
      </div>
    </section>
  );
}
