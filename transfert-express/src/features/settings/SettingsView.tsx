/**
 * Réglages boutique + sauvegarde/restauration (JSON) et export CSV pour la compta.
 */
import { Download, FileJson, FileSpreadsheet, Store, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { parseTicketsJson, ticketsToCsv } from '../../domain/tickets';
import type { Ticket } from '../../domain/types';
import type { ShopSettings } from '../../storage/settings';
import { Button, Card, CardTitle, Field, inputClass } from '../../components/ui';

function download(filename: string, content: string, mime: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

const stamp = () => new Date().toISOString().slice(0, 10);

export function SettingsView({
  settings,
  onSettings,
  tickets,
  onImport,
}: {
  settings: ShopSettings;
  onSettings: (s: ShopSettings) => void;
  tickets: Ticket[];
  onImport: (tickets: Ticket[], mode: 'merge' | 'replace') => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const importFile = async (file: File) => {
    try {
      const parsed = parseTicketsJson(await file.text());
      const replace = window.confirm(`${parsed.length} dossier(s) valides trouvés.\n\nOK = remplacer tous les dossiers actuels\nAnnuler = fusionner avec les dossiers actuels`);
      onImport(parsed, replace ? 'replace' : 'merge');
      setMessage({ ok: true, text: `${parsed.length} dossier(s) importé(s).` });
    } catch (error) {
      console.error('[import]', error);
      setMessage({ ok: false, text: 'Import impossible : fichier JSON invalide.' });
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardTitle icon={<Store className="size-5 text-cyan-400" />}>Boutique</CardTitle>
        <div className="flex flex-col gap-3">
          <Field label="Nom affiché sur les tickets">
            <input className={inputClass} value={settings.shopName} onChange={(e) => onSettings({ ...settings, shopName: e.target.value })} />
          </Field>
          <Field label="Coordonnées (adresse, téléphone, SIRET)">
            <input className={inputClass} value={settings.shopContact} onChange={(e) => onSettings({ ...settings, shopContact: e.target.value })} placeholder="12 rue du Port — 01 23 45 67 89" />
          </Field>
          <Field label="Tarif par défaut (€)">
            <input className={inputClass} inputMode="decimal" value={settings.defaultPriceEur} onChange={(e) => onSettings({ ...settings, defaultPriceEur: Number(e.target.value.replace(',', '.')) || 0 })} />
          </Field>
        </div>
      </Card>
      <Card>
        <CardTitle icon={<Download className="size-5 text-emerald-400" />}>Sauvegarde & exports</CardTitle>
        <p className="mb-4 text-sm text-slate-400">
          Les {tickets.length} dossier(s) sont stockés sur <strong>cet appareil</strong> (IndexedDB) et restent disponibles sans Wi-Fi. Exportez régulièrement une sauvegarde JSON.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button tone="target" onClick={() => download(`transfert-express-${stamp()}.json`, JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), tickets }, null, 2), 'application/json')}>
            <FileJson className="size-4" /> Export JSON (sauvegarde)
          </Button>
          <Button tone="source" onClick={() => download(`transfert-express-${stamp()}.csv`, ticketsToCsv(tickets), 'text/csv;charset=utf-8')}>
            <FileSpreadsheet className="size-4" /> Export CSV (Excel)
          </Button>
          <Button className="sm:col-span-2" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" /> Restaurer / importer un JSON
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importFile(file);
              e.target.value = '';
            }}
          />
        </div>
        {message && <p className={`mt-3 text-sm ${message.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{message.text}</p>}
      </Card>
    </div>
  );
}
