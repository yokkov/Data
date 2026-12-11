/**
 * Historique des dossiers de la boutique, avec recherche et filtre de statut.
 */
import { ArrowRight, FolderOpen, Printer, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { BRANDS } from '../../domain/catalog';
import { formatDuration, formatEur } from '../../domain/tickets';
import type { Ticket, TicketStatus } from '../../domain/types';
import { Badge, Button, Card, Choice, inputClass } from '../../components/ui';
import type { PrintFormat } from '../recap/PrintableRecap';

const STATUS_LABEL: Record<TicketStatus, string> = { draft: 'Brouillon', inProgress: 'En cours', done: 'Terminé' };

export function TicketsList({
  tickets,
  onOpen,
  onDelete,
  onPrint,
}: {
  tickets: Ticket[];
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onPrint: (t: Ticket, f: PrintFormat) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<TicketStatus | 'all'>('all');
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((t) => {
      if (status !== 'all' && t.status !== status) return false;
      if (!q) return true;
      return [t.clientName, t.clientPhone, t.id, t.imei, t.sourceModel, t.targetModel].some((v) => v.toLowerCase().includes(q));
    });
  }, [tickets, query, status]);

  return (
    <Card>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
          <input className={`${inputClass} pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, téléphone, IMEI, n° de dossier…" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['all', 'inProgress', 'done'] as const).map((s) => (
            <Choice key={s} tone="neutral" selected={status === s} onClick={() => setStatus(s)}>
              {s === 'all' ? 'Tous' : STATUS_LABEL[s]}
            </Choice>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="flex flex-col items-center gap-2 py-12 text-center text-slate-500">
          <FolderOpen className="size-8" />
          {tickets.length ? 'Aucun dossier ne correspond.' : 'Aucun dossier pour l’instant.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((t) => (
            <li key={t.id} className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{t.clientName}</span>
                  <Badge tone={t.status === 'done' ? 'target' : 'alert'}>{STATUS_LABEL[t.status]}</Badge>
                  {t.signature && <Badge>Signé</Badge>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-sm">
                  <span className="text-cyan-300">
                    {BRANDS[t.input.source].label} {t.sourceModel}
                  </span>
                  <ArrowRight className="size-3.5 text-slate-500" />
                  <span className="text-emerald-300">
                    {BRANDS[t.input.target].label} {t.targetModel}
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  {new Date(t.createdAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })} · {formatDuration(t.durationSec)} · {formatEur(t.priceEur)} · <span className="font-mono">{t.id}</span>
                </div>
              </div>
              <div className="grid grid-cols-[1fr_auto_auto] gap-2">
                <Button tone={t.status === 'done' ? 'neutral' : 'source'} onClick={() => onOpen(t.id)}>
                  {t.status === 'done' ? 'Ouvrir' : 'Reprendre'}
                </Button>
                <Button tone="ghost" aria-label="Imprimer le ticket 80 mm" onClick={() => onPrint(t, 'thermal')}>
                  <Printer className="size-4" />
                </Button>
                <Button
                  tone="danger"
                  aria-label="Supprimer le dossier"
                  onClick={() => {
                    if (window.confirm(`Supprimer définitivement le dossier de ${t.clientName} ?`)) onDelete(t.id);
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
