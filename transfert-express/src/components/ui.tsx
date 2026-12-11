/**
 * Primitives d'interface. Toutes les cibles tactiles font au moins 44 px (min-h-11).
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Tone = 'neutral' | 'source' | 'target' | 'alert' | 'sos' | 'primary' | 'ghost' | 'danger';

const TONES: Record<Tone, string> = {
  neutral: 'bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700',
  source: 'bg-cyan-500/15 text-cyan-300 hover:bg-cyan-500/25 border border-cyan-500/40',
  target: 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 border border-emerald-500/40',
  alert: 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 border border-amber-500/40',
  sos: 'bg-rose-600 text-white hover:bg-rose-500 border border-rose-400 shadow-lg shadow-rose-900/40',
  primary: 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 border border-emerald-300 font-semibold',
  ghost: 'bg-transparent text-slate-300 hover:bg-slate-800 border border-transparent',
  danger: 'bg-transparent text-rose-300 hover:bg-rose-500/10 border border-rose-500/30',
};

export function Button({
  tone = 'neutral',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone }) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 ${TONES[tone]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-4 backdrop-blur sm:p-5 ${className}`}>{children}</section>;
}

export function CardTitle({ icon, children, right }: { icon?: ReactNode; children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-100">
        {icon}
        {children}
      </h2>
      {right}
    </div>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

/** Bouton bascule (choix de marque, volume, donnée critique). */
export function Choice({
  selected,
  onClick,
  tone,
  children,
  className = '',
}: {
  selected: boolean;
  onClick: () => void;
  tone: 'source' | 'target' | 'neutral' | 'alert';
  children: ReactNode;
  className?: string;
}) {
  const on: Record<typeof tone, string> = {
    source: 'border-cyan-400 bg-cyan-500/20 text-cyan-200 ring-2 ring-cyan-400/40',
    target: 'border-emerald-400 bg-emerald-500/20 text-emerald-200 ring-2 ring-emerald-400/40',
    neutral: 'border-slate-300 bg-slate-700 text-white ring-2 ring-slate-400/30',
    alert: 'border-amber-400 bg-amber-500/20 text-amber-200 ring-2 ring-amber-400/40',
  };
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition ${selected ? on[tone] : 'border-slate-700 bg-slate-800/60 text-slate-300 hover:border-slate-500'} ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-slate-300">{label}</span>
      {children}
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'min-h-11 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 text-base text-slate-100 placeholder:text-slate-600 focus:border-cyan-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/30';

export function ProgressBar({ value, tone = 'target' }: { value: number; tone?: 'target' | 'source' | 'alert' }) {
  const colors = { target: 'bg-emerald-400', source: 'bg-cyan-400', alert: 'bg-amber-400' };
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className={`h-full rounded-full transition-all ${colors[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Case à cocher large, tactile. */
export function CheckRow({
  checked,
  onToggle,
  title,
  detail,
  critical,
  badge,
  disabled,
}: {
  checked: boolean;
  onToggle: () => void;
  title: ReactNode;
  detail?: ReactNode;
  critical?: boolean;
  badge?: ReactNode;
  disabled?: boolean;
}) {
  const border = checked ? 'border-emerald-500/50 bg-emerald-500/5' : critical ? 'border-amber-500/50 bg-amber-500/5' : 'border-slate-800 bg-slate-950/40';
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={`flex min-h-14 w-full items-start gap-3 rounded-xl border p-3 text-left transition hover:border-slate-600 disabled:cursor-not-allowed ${border}`}
    >
      <span
        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2 text-sm font-bold ${checked ? 'border-emerald-400 bg-emerald-400 text-slate-950' : critical ? 'border-amber-400' : 'border-slate-500'}`}
        aria-hidden
      >
        {checked ? '✓' : ''}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={`flex flex-wrap items-center gap-2 font-medium ${checked ? 'text-slate-400 line-through decoration-slate-600' : critical ? 'text-amber-200' : 'text-slate-100'}`}>
          {title}
          {badge}
        </span>
        {detail && <span className="text-sm leading-snug text-slate-400">{detail}</span>}
      </span>
    </button>
  );
}
