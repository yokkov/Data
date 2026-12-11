/**
 * Tiroir latéral « SOS Blocage », accessible en 1 clic depuis n'importe quel écran.
 * Filtrable par symptôme et, si une intervention est en cours, par marques/outil concernés.
 */
import { LifeBuoy, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SOS_ENTRIES, relevantFixes, type RouteKind, type SymptomId } from '../../domain/sos';
import type { Brand, ToolId } from '../../domain/types';
import { Choice } from '../../components/ui';
import { TOOLS } from '../../domain/catalog';

export interface SosContext {
  brands: Brand[];
  tool: ToolId;
  route: RouteKind;
}

export function SosDrawer({ open, onClose, context }: { open: boolean; onClose: () => void; context?: SosContext }) {
  const [symptom, setSymptom] = useState<SymptomId>('stuck');
  const [onlyRelevant, setOnlyRelevant] = useState(true);

  // Fermeture au clavier (PC de comptoir).
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const entry = SOS_ENTRIES.find((e) => e.id === symptom) ?? SOS_ENTRIES[0];
  const fixes = relevantFixes(entry, onlyRelevant ? context : undefined);

  return (
    <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div className={`absolute inset-0 bg-black/60 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="SOS Blocage"
        className={`absolute right-0 top-0 flex h-full w-full max-w-lg flex-col border-l border-rose-500/40 bg-slate-950 shadow-2xl transition-transform duration-200 ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <header className="flex items-center gap-3 border-b border-slate-800 bg-rose-600/15 p-4">
          <LifeBuoy className="size-6 text-rose-400" />
          <div className="flex-1">
            <h2 className="text-lg font-bold text-rose-100">SOS Blocage</h2>
            <p className="text-xs text-rose-200/70">Solutions classées de la plus rapide à la plus lourde</p>
          </div>
          <button type="button" onClick={onClose} className="flex size-11 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-800" aria-label="Fermer">
            <X className="size-6" />
          </button>
        </header>

        <div className="flex flex-col gap-2 border-b border-slate-800 p-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {SOS_ENTRIES.map((e) => (
              <Choice key={e.id} tone="alert" selected={symptom === e.id} onClick={() => setSymptom(e.id)} className="text-left">
                {e.label}
              </Choice>
            ))}
          </div>
          {context && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-slate-300">
              <input type="checkbox" className="size-5 accent-rose-500" checked={onlyRelevant} onChange={(e) => setOnlyRelevant(e.target.checked)} />
              Seulement ce qui concerne l&apos;intervention en cours ({TOOLS[context.tool].label})
            </label>
          )}
        </div>

        <ol className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          <li className="text-sm text-slate-400">{entry.short}</li>
          {fixes.map((fix, index) => (
            <li key={fix.title} className="flex gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-rose-500/20 font-mono text-sm font-bold text-rose-300">{index + 1}</span>
              <div className="flex flex-col gap-1">
                <span className="font-semibold text-slate-100">{fix.title}</span>
                <span className="text-sm leading-snug text-slate-400">{fix.detail}</span>
              </div>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}
