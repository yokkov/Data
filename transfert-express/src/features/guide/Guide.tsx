/**
 * Guide pas-à-pas cochable. Verrouillé tant que le pré-vol bloquant n'est pas validé.
 */
import { Lock } from 'lucide-react';
import type { GuideStep, Ticket } from '../../domain/types';
import { Badge, CheckRow, ProgressBar } from '../../components/ui';
import { toggleId } from '../../domain/tickets';

const TAG_BADGE: Record<GuideStep['tag'], { tone: 'source' | 'target' | 'neutral' | 'alert'; label: string }> = {
  source: { tone: 'source', label: 'Source' },
  target: { tone: 'target', label: 'Cible' },
  both: { tone: 'neutral', label: 'Les deux' },
  critical: { tone: 'alert', label: 'Critique' },
};

export function Guide({ steps, ticket, locked, onChange }: { steps: GuideStep[]; ticket: Ticket; locked: boolean; onChange: (patch: Partial<Ticket>) => void }) {
  const done = steps.filter((s) => ticket.stepsDone.includes(s.id)).length;
  const nextId = steps.find((s) => !ticket.stepsDone.includes(s.id))?.id;

  if (locked) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/5 p-8 text-center text-amber-200">
        <Lock className="size-8" />
        <p className="font-semibold">Guide verrouillé</p>
        <p className="max-w-md text-sm text-amber-200/80">Validez tous les points bloquants du pré-vol avant de lancer le transfert. C&apos;est ce qui évite les échecs à 1 % et les pertes WhatsApp.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <ProgressBar value={steps.length ? done / steps.length : 0} />
        <span className="shrink-0 font-mono text-sm tabular-nums text-slate-400">
          {done}/{steps.length}
        </span>
      </div>
      <ol className="flex flex-col gap-2">
        {steps.map((step, index) => {
          const badge = TAG_BADGE[step.critical && step.tag !== 'critical' ? 'critical' : step.tag];
          const isNext = step.id === nextId;
          return (
            <li key={step.id} className={isNext ? 'rounded-xl ring-2 ring-cyan-400/50' : ''}>
              <CheckRow
                checked={ticket.stepsDone.includes(step.id)}
                onToggle={() => onChange({ stepsDone: toggleId(ticket.stepsDone, step.id) })}
                critical={step.critical}
                title={
                  <>
                    <span className="font-mono text-slate-500">{String(index + 1).padStart(2, '0')}</span>
                    {step.title}
                  </>
                }
                badge={<Badge tone={badge.tone}>{badge.label}</Badge>}
                detail={step.detail}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
