/**
 * Écran de démarrage : matrice de routage + fiche client rapide, avec aperçu du plan en direct.
 */
import { Play, Route, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { buildPlan } from '../../domain/routing';
import { createTicket, type TicketDraft } from '../../domain/tickets';
import type { MigrationInput, Ticket } from '../../domain/types';
import type { ShopSettings } from '../../storage/settings';
import { Button, Card, CardTitle, Field, inputClass } from '../../components/ui';
import { RoutingForm } from '../routing/RoutingForm';
import { PlanSummary } from '../routing/PlanSummary';
import { startTimer } from '../../domain/timer';

const DEFAULT_INPUT: MigrationInput = { source: 'apple', target: 'samsung', volume: 'medium', critical: ['whatsapp', 'media', 'contactsSms'] };

export function NewIntervention({ settings, onCreate }: { settings: ShopSettings; onCreate: (ticket: Ticket) => void }) {
  const [input, setInput] = useState<MigrationInput>(DEFAULT_INPUT);
  const [client, setClient] = useState({ clientName: '', clientPhone: '', sourceModel: '', targetModel: '', imei: '', price: String(settings.defaultPriceEur) });
  const plan = useMemo(() => buildPlan(input), [input]);
  const price = Number(client.price.replace(',', '.'));
  const valid = client.clientName.trim().length > 1 && Number.isFinite(price) && price >= 0;

  const set = (key: keyof typeof client) => (event: React.ChangeEvent<HTMLInputElement>) => setClient({ ...client, [key]: event.target.value });

  const create = (startNow: boolean) => {
    const draft: TicketDraft = {
      clientName: client.clientName,
      clientPhone: client.clientPhone.trim(),
      sourceModel: client.sourceModel.trim(),
      targetModel: client.targetModel.trim(),
      imei: client.imei.trim(),
      priceEur: Math.round(price * 100) / 100,
      input,
    };
    const ticket = createTicket(draft);
    onCreate(startNow ? { ...ticket, ...startTimer(ticket, Date.now()) } : ticket);
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-4">
        <Card>
          <CardTitle icon={<Route className="size-5 text-cyan-400" />}>Moteur de routage</CardTitle>
          <RoutingForm value={input} onChange={setInput} />
        </Card>
        <Card>
          <CardTitle icon={<UserRound className="size-5 text-slate-400" />}>Dossier client</CardTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Nom du client *">
              <input className={inputClass} value={client.clientName} onChange={set('clientName')} placeholder="Mme Martin" autoComplete="off" />
            </Field>
            <Field label="Téléphone (pour l'envoi du récap)">
              <input className={inputClass} value={client.clientPhone} onChange={set('clientPhone')} placeholder="06 12 34 56 78" inputMode="tel" autoComplete="off" />
            </Field>
            <Field label="Modèle source">
              <input className={`${inputClass} border-cyan-500/30`} value={client.sourceModel} onChange={set('sourceModel')} placeholder="iPhone 12 128 Go" />
            </Field>
            <Field label="Modèle cible">
              <input className={`${inputClass} border-emerald-500/30`} value={client.targetModel} onChange={set('targetModel')} placeholder="Galaxy S24" />
            </Field>
            <Field label="IMEI / N° de série (optionnel)">
              <input className={`${inputClass} font-mono`} value={client.imei} onChange={set('imei')} placeholder="35 ••••••• ••••••" />
            </Field>
            <Field label="Tarif prestation (€)">
              <input className={inputClass} value={client.price} onChange={set('price')} inputMode="decimal" />
            </Field>
          </div>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <Button tone="primary" className="text-base" disabled={!valid} onClick={() => create(true)}>
              <Play className="size-5" /> Ouvrir + démarrer le chrono
            </Button>
            <Button disabled={!valid} onClick={() => create(false)}>
              Ouvrir le dossier sans chrono
            </Button>
          </div>
        </Card>
      </div>
      <div className="xl:sticky xl:top-24 xl:self-start">
        <Card>
          <CardTitle icon={<Route className="size-5 text-emerald-400" />}>Plan calculé</CardTitle>
          <PlanSummary plan={plan} />
        </Card>
      </div>
    </div>
  );
}
