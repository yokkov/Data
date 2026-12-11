/**
 * Statistiques boutique : volume, temps moyen, CA, rentabilité horaire, répartition par marque.
 */
import { BarChart3, Clock, Euro, Gauge, Repeat } from 'lucide-react';
import type { ReactNode } from 'react';
import { BRANDS, BRAND_ORDER } from '../../domain/catalog';
import { computeStats, formatDuration, formatEur } from '../../domain/tickets';
import type { Brand, Ticket } from '../../domain/types';
import { Card, CardTitle } from '../../components/ui';

function Kpi({ icon, label, value, sub }: { icon: ReactNode; label: string; value: string; sub?: string }) {
  return (
    <Card className="flex flex-col gap-1">
      <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
        {icon} {label}
      </span>
      <span className="font-mono text-3xl font-bold tabular-nums text-slate-100">{value}</span>
      {sub && <span className="text-xs text-slate-500">{sub}</span>}
    </Card>
  );
}

function BrandBars({ title, data, color }: { title: string; data: Record<Brand, number>; color: string }) {
  const total = Object.values(data).reduce((a, b) => a + b, 0);
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-slate-300">{title}</h3>
      {BRAND_ORDER.map((brand) => {
        const pct = total ? (data[brand] / total) * 100 : 0;
        return (
          <div key={brand} className="grid grid-cols-[72px_1fr_64px] items-center gap-3 text-sm">
            <span className="text-slate-400">{BRANDS[brand].label}</span>
            <div className="h-3 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="text-right font-mono tabular-nums text-slate-300">
              {data[brand]} <span className="text-slate-500">({Math.round(pct)}%)</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function StatsView({ tickets }: { tickets: Ticket[] }) {
  const stats = computeStats(tickets);
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Repeat className="size-4" />} label="Transferts" value={String(stats.count)} sub={`${stats.doneCount} terminés`} />
        <Kpi icon={<Clock className="size-4" />} label="Temps moyen" value={stats.avgDurationSec ? formatDuration(stats.avgDurationSec) : '—'} sub="dossiers terminés chronométrés" />
        <Kpi icon={<Euro className="size-4" />} label="CA prestations" value={formatEur(stats.revenueEur)} sub="dossiers terminés" />
        <Kpi icon={<Gauge className="size-4" />} label="Rentabilité" value={stats.revenuePerHour ? `${Math.round(stats.revenuePerHour)} €/h` : '—'} sub="par heure de banc" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle icon={<BarChart3 className="size-5 text-cyan-400" />}>Répartition par marque</CardTitle>
          <div className="flex flex-col gap-6">
            <BrandBars title="Appareils source" data={stats.bySource} color="bg-cyan-400" />
            <BrandBars title="Appareils cible" data={stats.byTarget} color="bg-emerald-400" />
          </div>
        </Card>
        <Card>
          <CardTitle icon={<Repeat className="size-5 text-emerald-400" />}>Parcours les plus fréquents</CardTitle>
          {stats.topRoutes.length === 0 ? (
            <p className="text-sm text-slate-500">Pas encore de données.</p>
          ) : (
            <ol className="flex flex-col gap-2">
              {stats.topRoutes.map((r, i) => (
                <li key={r.route} className="flex min-h-11 items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/40 px-3">
                  <span className="font-mono text-slate-500">{i + 1}</span>
                  <span className="flex-1">{r.route}</span>
                  <span className="font-mono tabular-nums text-slate-300">{r.count}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
