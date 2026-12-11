/**
 * Fiche récap imprimable (ticket thermique 80 mm ou A4), rendue dans #print-root via un portail.
 * Styles en ligne volontairement simples : noir sur blanc, lisible sur imprimante thermique.
 */
import { createPortal } from 'react-dom';
import { BRANDS, CRITICAL_DATA, TOOLS } from '../../domain/catalog';
import { buildPlan } from '../../domain/routing';
import { LEGAL_NOTICE, formatDuration, formatEur } from '../../domain/tickets';
import type { Ticket } from '../../domain/types';
import type { ShopSettings } from '../../storage/settings';

export type PrintFormat = 'thermal' | 'a4';

const PAGE_CSS: Record<PrintFormat, string> = {
  thermal: '@page { size: 80mm auto; margin: 3mm; } #print-root { width: 74mm; font-size: 11px; }',
  a4: '@page { size: A4; margin: 15mm; } #print-root { font-size: 12.5px; }',
};

export function PrintableRecap({ ticket, settings, format }: { ticket: Ticket; settings: ShopSettings; format: PrintFormat }) {
  const root = document.getElementById('print-root');
  if (!root) return null;
  const plan = buildPlan(ticket.input);
  const date = new Date(ticket.completedAt ?? ticket.createdAt);
  const row = (label: string, value: string) => (
    <tr>
      <td style={{ padding: '2px 6px 2px 0', color: '#444', verticalAlign: 'top', whiteSpace: 'nowrap' }}>{label}</td>
      <td style={{ padding: '2px 0', fontWeight: 600 }}>{value}</td>
    </tr>
  );

  return createPortal(
    <div style={{ fontFamily: 'system-ui, sans-serif', color: '#000', lineHeight: 1.35 }}>
      <style>{PAGE_CSS[format]}</style>
      <div style={{ textAlign: 'center', borderBottom: '1px dashed #000', paddingBottom: 6, marginBottom: 6 }}>
        <div style={{ fontSize: '1.4em', fontWeight: 800 }}>{settings.shopName}</div>
        {settings.shopContact && <div>{settings.shopContact}</div>}
        <div style={{ marginTop: 4, fontWeight: 700 }}>FICHE DE TRANSFERT DE DONNÉES</div>
        <div>
          N° {ticket.id} — {date.toLocaleString('fr-FR')}
        </div>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <tbody>
          {row('Client', ticket.clientName)}
          {ticket.clientPhone && row('Téléphone', ticket.clientPhone)}
          {row('Source', `${BRANDS[ticket.input.source].label} ${ticket.sourceModel}`.trim())}
          {row('Cible', `${BRANDS[ticket.input.target].label} ${ticket.targetModel}`.trim())}
          {ticket.imei && row('IMEI / N° série', ticket.imei)}
          {row('Outil', TOOLS[plan.tool].label)}
          {row('Données prioritaires', ticket.input.critical.map((k) => CRITICAL_DATA[k]).join(', ') || '—')}
          {ticket.durationSec > 0 && row('Durée', formatDuration(ticket.durationSec))}
          {row('Prestation', formatEur(ticket.priceEur))}
        </tbody>
      </table>
      <div style={{ borderTop: '1px dashed #000', marginTop: 6, paddingTop: 6 }}>
        <div style={{ fontWeight: 700, marginBottom: 3 }}>Validation post-transfert</div>
        {ticket.postChecks.map((check) => (
          <div key={check.id}>
            {check.ok ? '[X]' : '[ ]'} {check.label}
          </div>
        ))}
      </div>
      {ticket.notes && (
        <div style={{ borderTop: '1px dashed #000', marginTop: 6, paddingTop: 6 }}>
          <div style={{ fontWeight: 700 }}>Notes</div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{ticket.notes}</div>
        </div>
      )}
      <div style={{ border: '1.5px solid #000', marginTop: 8, padding: 6, fontSize: '0.92em' }}>
        <strong>IMPORTANT — </strong>
        {LEGAL_NOTICE}
      </div>
      <div style={{ marginTop: 8 }}>
        <div>Signature du client (« bon pour accord, données vérifiées ») :</div>
        {ticket.signature ? (
          <img src={ticket.signature} alt="Signature client" style={{ width: '100%', maxWidth: format === 'a4' ? 320 : '100%', border: '1px solid #999', marginTop: 4 }} />
        ) : (
          <div style={{ height: 70, borderBottom: '1px solid #000' }} />
        )}
      </div>
      <div style={{ textAlign: 'center', marginTop: 10, fontSize: '0.85em' }}>Merci de votre confiance</div>
    </div>,
    root,
  );
}
