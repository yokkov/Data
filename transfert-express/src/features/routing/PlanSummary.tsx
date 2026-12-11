/**
 * Résultat du moteur : outil, liaison, câble, temps de banc, méthode WhatsApp, alertes.
 */
import { AlertTriangle, Cable, Clock, Info, MessageCircle, Wifi, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';
import { TOOLS } from '../../domain/catalog';
import type { Alert, MigrationPlan } from '../../domain/types';

function Tile({ icon, label, value, sub, tone = 'slate' }: { icon: ReactNode; label: string; value: ReactNode; sub?: ReactNode; tone?: 'slate' | 'cyan' | 'emerald' }) {
  const ring = { slate: 'border-slate-800', cyan: 'border-cyan-500/30', emerald: 'border-emerald-500/30' }[tone];
  return (
    <div className={`flex flex-col gap-1 rounded-xl border bg-slate-950/50 p-3 ${ring}`}>
      <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
        {icon} {label}
      </span>
      <span className="text-base font-semibold leading-tight text-slate-100">{value}</span>
      {sub && <span className="text-xs leading-snug text-slate-400">{sub}</span>}
    </div>
  );
}

const ALERT_STYLE: Record<Alert['level'], string> = {
  critical: 'border-amber-400/60 bg-amber-500/15 text-amber-100',
  warning: 'border-amber-500/30 bg-amber-500/5 text-amber-200',
  info: 'border-slate-700 bg-slate-800/50 text-slate-300',
};

export function AlertList({ alerts }: { alerts: Alert[] }) {
  if (!alerts.length) return null;
  return (
    <ul className="flex flex-col gap-2">
      {alerts.map((alert) => (
        <li key={alert.id} className={`flex items-start gap-2 rounded-xl border p-3 text-sm leading-snug ${ALERT_STYLE[alert.level]}`}>
          {alert.level === 'info' ? <Info className="mt-0.5 size-4 shrink-0" /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-400" />}
          <span>
            {alert.level === 'critical' && <strong className="mr-1 uppercase">Critique :</strong>}
            {alert.text}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PlanSummary({ plan }: { plan: MigrationPlan }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Tile icon={<Wrench className="size-3.5" />} label="Outil optimal" value={plan.toolLabel} sub={TOOLS[plan.tool].where} tone="emerald" />
        <Tile
          icon={plan.cable ? <Cable className="size-3.5" /> : <Wifi className="size-3.5" />}
          label={plan.cable ? 'Câble requis' : 'Liaison'}
          value={plan.cable ? plan.cable.label : plan.linkLabel}
          sub={plan.cable ? plan.cable.note : 'Aucun câble : laisser les deux appareils côte à côte, hors Wi-Fi boutique.'}
          tone="cyan"
        />
        <Tile
          icon={<Clock className="size-3.5" />}
          label="Temps estimé sur banc"
          value={`${plan.estimateMinutes.min} – ${plan.estimateMinutes.max} min`}
          sub={`Liaison : ${plan.linkLabel}`}
        />
        {plan.whatsappMethod && <Tile icon={<MessageCircle className="size-3.5" />} label="Méthode WhatsApp" value={plan.whatsappMethod} />}
      </div>
      <AlertList alerts={plan.alerts} />
    </div>
  );
}
