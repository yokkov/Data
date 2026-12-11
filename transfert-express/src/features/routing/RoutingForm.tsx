/**
 * Matrice 3×3 : choix source (cyan), cible (émeraude), volume et données critiques.
 */
import { ArrowRight, Smartphone, HardDrive, ShieldAlert } from 'lucide-react';
import { BRANDS, BRAND_ORDER, CRITICAL_DATA, CRITICAL_ORDER, VOLUMES, VOLUME_ORDER } from '../../domain/catalog';
import type { Brand, CriticalData, MigrationInput } from '../../domain/types';
import { Choice } from '../../components/ui';
import { toggleId } from '../../domain/tickets';

function BrandPicker({ value, onChange, tone, label }: { value: Brand; onChange: (b: Brand) => void; tone: 'source' | 'target'; label: string }) {
  const color = tone === 'source' ? 'text-cyan-300' : 'text-emerald-300';
  return (
    <div className="flex flex-1 flex-col gap-2">
      <span className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider ${color}`}>
        <Smartphone className="size-4" /> {label}
      </span>
      <div className="grid grid-cols-3 gap-2">
        {BRAND_ORDER.map((brand) => (
          <Choice key={brand} tone={tone} selected={value === brand} onClick={() => onChange(brand)} className="flex flex-col items-center py-3">
            <span className="text-sm font-semibold">{BRANDS[brand].label}</span>
            <span className="text-[11px] opacity-70">{BRANDS[brand].os}</span>
          </Choice>
        ))}
      </div>
    </div>
  );
}

export function RoutingForm({ value, onChange }: { value: MigrationInput; onChange: (next: MigrationInput) => void }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-stretch gap-3 lg:flex-row lg:items-end">
        <BrandPicker label="Appareil source" tone="source" value={value.source} onChange={(source) => onChange({ ...value, source })} />
        <ArrowRight className="mx-auto hidden size-6 shrink-0 text-slate-500 lg:mb-5 lg:block" aria-hidden />
        <BrandPicker label="Appareil cible" tone="target" value={value.target} onChange={(target) => onChange({ ...value, target })} />
      </div>

      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          <HardDrive className="size-4" /> Volume de données (source)
        </span>
        <div className="grid grid-cols-3 gap-2">
          {VOLUME_ORDER.map((volume) => (
            <Choice key={volume} tone="neutral" selected={value.volume === volume} onClick={() => onChange({ ...value, volume })}>
              {VOLUMES[volume].label}
            </Choice>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
          <ShieldAlert className="size-4" /> Données critiques à sécuriser
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {CRITICAL_ORDER.map((key: CriticalData) => (
            <Choice
              key={key}
              tone="alert"
              selected={value.critical.includes(key)}
              onClick={() => onChange({ ...value, critical: toggleId(value.critical, key) as CriticalData[] })}
            >
              {CRITICAL_DATA[key]}
            </Choice>
          ))}
        </div>
      </div>
    </div>
  );
}
