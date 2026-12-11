/**
 * Chronomètre de banc : durée cumulée enregistrée dans le ticket (survit au rechargement).
 */
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { useNow } from '../../hooks/useNow';
import { elapsedSec, pauseTimer, resetTimer, startTimer } from '../../domain/timer';
import { formatDuration, formatEur } from '../../domain/tickets';
import type { Ticket } from '../../domain/types';
import { Button } from '../../components/ui';

export function BenchTimer({ ticket, onChange, estimateMax, compact = false }: { ticket: Ticket; onChange: (patch: Partial<Ticket>) => void; estimateMax?: number; compact?: boolean }) {
  const running = Boolean(ticket.timerStartedAt);
  const now = useNow(running);
  const seconds = elapsedSec(ticket, now);
  const over = estimateMax ? seconds > estimateMax * 60 : false;
  const hourly = seconds > 60 && ticket.priceEur > 0 ? ticket.priceEur / (seconds / 3600) : null;

  const toggle = () => onChange(running ? pauseTimer(ticket, Date.now()) : startTimer(ticket, Date.now()));

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggle}
        className={`inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 font-mono text-base tabular-nums ${running ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : 'border-slate-700 bg-slate-800 text-slate-300'}`}
        aria-label={running ? 'Mettre le chrono en pause' : 'Démarrer le chrono'}
      >
        {running ? <Pause className="size-4" /> : <Play className="size-4" />}
        {formatDuration(seconds)}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/60 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
        <Timer className="size-4" /> Chronomètre de banc
        {running && <span className="ml-auto size-2 animate-pulse rounded-full bg-emerald-400" aria-label="en cours" />}
      </div>
      <div className={`font-mono text-5xl font-bold tabular-nums tracking-tight ${over ? 'text-amber-300' : running ? 'text-emerald-300' : 'text-slate-200'}`}>{formatDuration(seconds)}</div>
      <div className="flex flex-wrap gap-2 text-xs text-slate-400">
        {estimateMax ? <span>Estimation max : {estimateMax} min{over && <strong className="ml-1 text-amber-300">— dépassée</strong>}</span> : null}
        {hourly !== null && <span>· Rentabilité : {formatEur(hourly)}/h</span>}
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Button tone={running ? 'alert' : 'primary'} onClick={toggle} className="text-base">
          {running ? <Pause className="size-5" /> : <Play className="size-5" />}
          {running ? 'Pause' : seconds > 0 ? 'Reprendre' : 'Démarrer'}
        </Button>
        <Button
          tone="ghost"
          aria-label="Remettre le chrono à zéro"
          onClick={() => {
            if (window.confirm('Remettre le chronomètre à zéro ?')) onChange(resetTimer());
          }}
        >
          <RotateCcw className="size-5" />
        </Button>
      </div>
    </div>
  );
}
