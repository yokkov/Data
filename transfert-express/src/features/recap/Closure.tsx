/**
 * Clôture : contrôles post-transfert, notes, signature, impression et envoi du récap.
 */
import { CheckCircle2, Copy, MessageCircle, MessageSquare, Printer, ReceiptText } from 'lucide-react';
import { useState } from 'react';
import { LEGAL_NOTICE, completeTicket, recapText } from '../../domain/tickets';
import { smsLink, whatsappLink } from '../../domain/share';
import type { Ticket } from '../../domain/types';
import type { ShopSettings } from '../../storage/settings';
import { Button, Card, CardTitle, CheckRow, inputClass } from '../../components/ui';
import { SignaturePad } from './SignaturePad';
import type { PrintFormat } from './PrintableRecap';
import { pauseTimer } from '../../domain/timer';

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Repli pour les contextes non sécurisés (http:// sur le réseau local de la boutique).
    const area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

export function RecapActions({ ticket, settings, onPrint }: { ticket: Ticket; settings: ShopSettings; onPrint: (t: Ticket, f: PrintFormat) => void }) {
  const [copied, setCopied] = useState(false);
  const text = recapText(ticket, settings.shopName);
  const wa = whatsappLink(ticket.clientPhone, text);
  const sms = smsLink(ticket.clientPhone, text);
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-3">
      <Button onClick={() => onPrint(ticket, 'thermal')}>
        <ReceiptText className="size-4" /> Ticket 80 mm
      </Button>
      <Button onClick={() => onPrint(ticket, 'a4')}>
        <Printer className="size-4" /> Fiche A4
      </Button>
      <Button
        onClick={async () => {
          setCopied(await copyText(text));
          window.setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? <CheckCircle2 className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
        {copied ? 'Copié !' : 'Copier le texte'}
      </Button>
      {wa && (
        <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 text-sm font-medium text-emerald-300 hover:bg-emerald-500/25">
          <MessageCircle className="size-4" /> WhatsApp
        </a>
      )}
      {sms && (
        <a href={sms} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-4 text-sm font-medium text-cyan-300 hover:bg-cyan-500/25">
          <MessageSquare className="size-4" /> SMS
        </a>
      )}
    </div>
  );
}

export function Closure({
  ticket,
  settings,
  onChange,
  onPrint,
  onFinished,
}: {
  ticket: Ticket;
  settings: ShopSettings;
  onChange: (patch: Partial<Ticket>) => void;
  onPrint: (t: Ticket, f: PrintFormat) => void;
  onFinished: (t: Ticket) => void;
}) {
  const allOk = ticket.postChecks.every((c) => c.ok);
  const canFinish = allOk && Boolean(ticket.signature);

  const finish = () => {
    const stopped = { ...ticket, ...pauseTimer(ticket, Date.now()) };
    onFinished(completeTicket(stopped));
  };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardTitle icon={<CheckCircle2 className="size-5 text-emerald-400" />}>Validation post-transfert (avec le client)</CardTitle>
        <div className="flex flex-col gap-2">
          {ticket.postChecks.map((check) => (
            <CheckRow
              key={check.id}
              checked={check.ok}
              title={check.label}
              onToggle={() => onChange({ postChecks: ticket.postChecks.map((c) => (c.id === check.id ? { ...c, ok: !c.ok } : c)) })}
            />
          ))}
        </div>
        <label className="mt-4 flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-slate-300">Notes d&apos;intervention</span>
          <textarea className={`${inputClass} min-h-24 py-2`} value={ticket.notes} onChange={(e) => onChange({ notes: e.target.value })} placeholder="Ex. 3 apps bancaires à revalider par le client, vidéos 4K laissées sur iCloud…" />
        </label>
      </Card>

      <Card>
        <CardTitle icon={<ReceiptText className="size-5 text-cyan-400" />}>Décharge & récap client</CardTitle>
        <p className="mb-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm leading-snug text-amber-100">{LEGAL_NOTICE}</p>
        <SignaturePad value={ticket.signature} onChange={(signature) => onChange({ signature })} />
        <div className="mt-4">
          <RecapActions ticket={ticket} settings={settings} onPrint={onPrint} />
        </div>
        <Button tone="primary" className="mt-4 w-full text-base" disabled={!canFinish || ticket.status === 'done'} onClick={finish}>
          <CheckCircle2 className="size-5" />
          {ticket.status === 'done' ? 'Dossier clôturé' : canFinish ? 'Clôturer le dossier' : 'Cochez tous les contrôles + signature'}
        </Button>
      </Card>
    </div>
  );
}
