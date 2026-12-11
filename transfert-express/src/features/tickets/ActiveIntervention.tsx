/**
 * Intervention en cours : 1. Plan & pré-vol → 2. Guide + chrono → 3. Clôture.
 */
import { ArrowRight, ClipboardCheck, ListChecks, PlaneTakeoff, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BRANDS } from '../../domain/catalog';
import { preflightReady } from '../../domain/preflight';
import { buildPlan } from '../../domain/routing';
import type { Ticket } from '../../domain/types';
import type { ShopSettings } from '../../storage/settings';
import { Badge, Button, Card, CardTitle } from '../../components/ui';
import { PlanSummary } from '../routing/PlanSummary';
import { Preflight } from '../routing/Preflight';
import { Guide } from '../guide/Guide';
import { BenchTimer } from '../guide/BenchTimer';
import { Closure } from '../recap/Closure';
import type { PrintFormat } from '../recap/PrintableRecap';

type Stage = 'preflight' | 'guide' | 'closure';

const STAGES: { id: Stage; label: string; icon: typeof ListChecks }[] = [
  { id: 'preflight', label: 'Plan & pré-vol', icon: PlaneTakeoff },
  { id: 'guide', label: 'Guide pas-à-pas', icon: ListChecks },
  { id: 'closure', label: 'Clôture & récap', icon: ClipboardCheck },
];

export function ActiveIntervention({
  ticket,
  settings,
  onChange,
  onPrint,
  onFinished,
  onLeave,
}: {
  ticket: Ticket;
  settings: ShopSettings;
  onChange: (patch: Partial<Ticket>) => void;
  onPrint: (t: Ticket, f: PrintFormat) => void;
  onFinished: (t: Ticket) => void;
  onLeave: () => void;
}) {
  const plan = useMemo(() => buildPlan(ticket.input), [ticket.input]);
  const ready = preflightReady(plan.preflight, ticket.preflightDone);
  const [stage, setStage] = useState<Stage>(ticket.status === 'done' ? 'closure' : ready ? 'guide' : 'preflight');
  const stepsDone = plan.steps.filter((s) => ticket.stepsDone.includes(s.id)).length;

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-lg font-bold">{ticket.clientName}</h2>
            <span className="font-mono text-xs text-slate-500">{ticket.id}</span>
            {ticket.status === 'done' && <Badge tone="target">Clôturé</Badge>}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-lg bg-cyan-500/15 px-2 py-1 font-medium text-cyan-300">
              {BRANDS[ticket.input.source].label} {ticket.sourceModel}
            </span>
            <ArrowRight className="size-4 text-slate-500" />
            <span className="rounded-lg bg-emerald-500/15 px-2 py-1 font-medium text-emerald-300">
              {BRANDS[ticket.input.target].label} {ticket.targetModel}
            </span>
            <span className="text-slate-400">· {plan.toolLabel}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <BenchTimer ticket={ticket} onChange={onChange} compact />
          <Button tone="ghost" onClick={onLeave} aria-label="Quitter l'intervention">
            <X className="size-5" /> <span className="hidden sm:inline">Fermer</span>
          </Button>
        </div>
      </Card>

      <nav className="grid grid-cols-3 gap-2" aria-label="Étapes de l'intervention">
        {STAGES.map(({ id, label, icon: Icon }, index) => {
          const active = stage === id;
          const hint = id === 'preflight' ? (ready ? '✓' : '!') : id === 'guide' ? `${stepsDone}/${plan.steps.length}` : ticket.status === 'done' ? '✓' : '';
          return (
            <button
              key={id}
              type="button"
              onClick={() => setStage(id)}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl border px-2 text-center text-xs font-semibold transition sm:flex-row sm:gap-2 sm:text-sm ${active ? 'border-cyan-400 bg-cyan-500/15 text-cyan-100' : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-600'}`}
            >
              <Icon className="size-5" />
              <span>
                {index + 1}. {label}
              </span>
              {hint && <span className={`font-mono ${hint === '!' ? 'text-amber-400' : 'text-slate-500'}`}>{hint}</span>}
            </button>
          );
        })}
      </nav>

      {stage === 'preflight' && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card>
            <CardTitle icon={<PlaneTakeoff className="size-5 text-emerald-400" />}>Plan de migration</CardTitle>
            <PlanSummary plan={plan} />
          </Card>
          <Card>
            <CardTitle icon={<ListChecks className="size-5 text-amber-400" />}>Checklist pré-vol</CardTitle>
            <Preflight items={plan.preflight} ticket={ticket} onChange={onChange} />
            <Button tone="primary" className="mt-4 w-full text-base" disabled={!ready} onClick={() => setStage('guide')}>
              Passer au guide <ArrowRight className="size-5" />
            </Button>
          </Card>
        </div>
      )}

      {stage === 'guide' && (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <Card>
            <CardTitle icon={<ListChecks className="size-5 text-cyan-400" />}>Guide — {plan.toolLabel}</CardTitle>
            <Guide steps={plan.steps} ticket={ticket} locked={!ready} onChange={onChange} />
            {ready && (
              <Button tone="primary" className="mt-4 w-full text-base" onClick={() => setStage('closure')}>
                Passer à la clôture <ArrowRight className="size-5" />
              </Button>
            )}
          </Card>
          <div className="flex flex-col gap-4 xl:sticky xl:top-24 xl:self-start">
            <BenchTimer ticket={ticket} onChange={onChange} estimateMax={plan.estimateMinutes.max} />
          </div>
        </div>
      )}

      {stage === 'closure' && <Closure ticket={ticket} settings={settings} onChange={onChange} onPrint={onPrint} onFinished={onFinished} />}
    </div>
  );
}
