/**
 * Checklist pré-vol bloquante. Le stockage est vérifié automatiquement à partir des valeurs saisies.
 */
import { HardDrive, Lock, LockOpen } from 'lucide-react';
import { STORAGE_MARGIN, preflightReady, storageOk } from '../../domain/preflight';
import type { PreflightItem, Ticket } from '../../domain/types';
import { Badge, CheckRow, ProgressBar, inputClass } from '../../components/ui';
import { toggleId } from '../../domain/tickets';

function StorageCheck({ ticket, onChange }: { ticket: Ticket; onChange: (patch: Partial<Ticket>) => void }) {
  const values = ticket.storageCheck ?? { sourceUsedGb: 0, targetFreeGb: 0 };
  const ok = storageOk(values.sourceUsedGb, values.targetFreeGb);
  const update = (key: 'sourceUsedGb' | 'targetFreeGb', raw: string) => {
    const next = { ...values, [key]: Math.max(0, Number(raw.replace(',', '.')) || 0) };
    const passes = storageOk(next.sourceUsedGb, next.targetFreeGb);
    const without = ticket.preflightDone.filter((id) => id !== 'storage');
    onChange({ storageCheck: next, preflightDone: passes ? [...without, 'storage'] : without });
  };
  const needed = values.sourceUsedGb ? Math.ceil(values.sourceUsedGb * STORAGE_MARGIN) : null;
  return (
    <div className={`rounded-xl border p-3 ${ok ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-amber-500/50 bg-amber-500/5'}`}>
      <div className="mb-2 flex items-center gap-2 font-medium">
        <HardDrive className="size-4 text-slate-400" />
        Stockage libre cible ≥ données source + 15 %
        <Badge tone={ok ? 'target' : 'alert'}>{ok ? 'OK' : 'À vérifier'}</Badge>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs text-cyan-300">
          Utilisé sur la source (Go)
          <input inputMode="decimal" className={inputClass} value={values.sourceUsedGb || ''} placeholder="ex. 74" onChange={(e) => update('sourceUsedGb', e.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-emerald-300">
          Libre sur la cible (Go)
          <input inputMode="decimal" className={inputClass} value={values.targetFreeGb || ''} placeholder="ex. 110" onChange={(e) => update('targetFreeGb', e.target.value)} />
        </label>
      </div>
      {needed && <p className="mt-2 text-xs text-slate-400">Il faut au moins {needed} Go libres sur la cible.</p>}
    </div>
  );
}

export function Preflight({ items, ticket, onChange }: { items: PreflightItem[]; ticket: Ticket; onChange: (patch: Partial<Ticket>) => void }) {
  const blocking = items.filter((item) => item.blocking);
  const doneBlocking = blocking.filter((item) => ticket.preflightDone.includes(item.id)).length;
  const ready = preflightReady(items, ticket.preflightDone);
  return (
    <div className="flex flex-col gap-3">
      <div className={`flex items-center gap-3 rounded-xl border p-3 ${ready ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : 'border-amber-500/50 bg-amber-500/10 text-amber-200'}`}>
        {ready ? <LockOpen className="size-5 shrink-0" /> : <Lock className="size-5 shrink-0" />}
        <div className="flex flex-1 flex-col gap-1.5">
          <span className="text-sm font-semibold">
            {ready ? 'Pré-vol validé : le guide est déverrouillé' : `Guide verrouillé — ${doneBlocking}/${blocking.length} points bloquants validés`}
          </span>
          <ProgressBar value={blocking.length ? doneBlocking / blocking.length : 1} tone={ready ? 'target' : 'alert'} />
        </div>
      </div>
      {items.map((item) =>
        item.auto === 'storage' ? (
          <StorageCheck key={item.id} ticket={ticket} onChange={onChange} />
        ) : (
          <CheckRow
            key={item.id}
            checked={ticket.preflightDone.includes(item.id)}
            onToggle={() => onChange({ preflightDone: toggleId(ticket.preflightDone, item.id) })}
            title={item.label}
            detail={item.detail}
            critical={item.blocking}
            badge={item.blocking ? <Badge tone="alert">Bloquant</Badge> : <Badge>Conseillé</Badge>}
          />
        ),
      )}
    </div>
  );
}
