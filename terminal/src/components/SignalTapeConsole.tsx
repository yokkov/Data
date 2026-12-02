import { useState } from 'react';
import { Terminal, Trash2 } from 'lucide-react';
import type { SignalTapeEntry } from '../types/trading';

interface SignalTapeConsoleProps {
  entries: SignalTapeEntry[];
  onClear: () => void;
}

export function SignalTapeConsole({ entries, onClear }: SignalTapeConsoleProps) {
  const [filter, setFilter] = useState<'ALL' | 'ALERT' | 'SETUP' | 'SCAN'>('ALL');

  const filtered = entries.filter((e) => (filter === 'ALL' ? true : e.tag === filter));

  return (
    <section
      aria-label="Console d'exécution et Signal Tape"
      className="terminal-panel rounded-lg p-3.5 flex flex-col gap-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xs font-semibold tracking-wider text-white flex items-center gap-2">
          <Terminal className="h-3.5 w-3.5 text-[#00f0ff]" aria-hidden="true" />
          <span>LIVE EXECUTION &amp; SIGNAL TAPE — XAU/USD</span>
        </h2>

        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          {(['ALL', 'SCAN', 'ALERT', 'SETUP'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-2 py-0.5 rounded border cursor-pointer ${
                filter === tab
                  ? 'border-[#00f0ff]/60 bg-[#00f0ff]/15 text-[#00f0ff]'
                  : 'border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
          <button
            type="button"
            onClick={onClear}
            aria-label="Vider la console de signaux"
            className="ml-1 inline-flex items-center gap-1 rounded border border-slate-800 px-2 py-0.5 text-slate-400 hover:text-white cursor-pointer"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            <span>Effacer</span>
          </button>
        </div>
      </div>

      <div
        data-testid="signal-tape-log"
        className="max-h-40 overflow-y-auto rounded border border-slate-800/90 bg-[#06030c] p-2.5 font-mono text-[11px] leading-relaxed"
      >
        {filtered.length === 0 ? (
          <div className="text-slate-500">Aucun événement enregistré pour ce filtre.</div>
        ) : (
          <ul className="flex flex-col gap-1">
            {filtered.map((entry) => {
              const colorClass =
                entry.severity === 'bull'
                  ? 'text-[#00ff9d]'
                  : entry.severity === 'bear'
                    ? 'text-[#ff2a6d]'
                    : entry.severity === 'warn'
                      ? 'text-amber-300'
                      : 'text-slate-200';
              return (
                <li key={entry.id} className="flex items-start gap-2">
                  <span className="text-slate-500 shrink-0 tabular-nums">[{entry.timestamp}]</span>
                  <span className={`font-bold shrink-0 ${colorClass}`}>{entry.tag}</span>
                  <span className={colorClass}>{entry.message}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
