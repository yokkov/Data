/**
 * Transfert Express Pro — Suite Boutique
 * Coquille de l'application : navigation, intervention active, SOS global, impression.
 */
import { BarChart3, FolderKanban, LifeBuoy, Settings, Wifi, WifiOff, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildPlan } from './domain/routing';
import { routeKind } from './domain/sos';
import { patchTicket } from './domain/tickets';
import type { Ticket } from './domain/types';
import { useOnline } from './hooks/useOnline';
import { useTickets } from './hooks/useTickets';
import { loadActiveTicketId, loadSettings, saveActiveTicketId, saveSettings, type ShopSettings } from './storage/settings';
import { ActiveIntervention } from './features/tickets/ActiveIntervention';
import { NewIntervention } from './features/tickets/NewIntervention';
import { TicketsList } from './features/tickets/TicketsList';
import { StatsView } from './features/stats/StatsView';
import { SettingsView } from './features/settings/SettingsView';
import { SosDrawer, type SosContext } from './features/sos/SosDrawer';
import { PrintableRecap, type PrintFormat } from './features/recap/PrintableRecap';

type Tab = 'intervention' | 'tickets' | 'stats' | 'settings';

const TABS: { id: Tab; label: string; icon: typeof Zap }[] = [
  { id: 'intervention', label: 'Intervention', icon: Zap },
  { id: 'tickets', label: 'Dossiers', icon: FolderKanban },
  { id: 'stats', label: 'Statistiques', icon: BarChart3 },
  { id: 'settings', label: 'Réglages', icon: Settings },
];

export default function App() {
  const { tickets, loaded, error, clearError, upsert, remove, replaceAll } = useTickets();
  const [settings, setSettings] = useState<ShopSettings>(loadSettings);
  const [tab, setTab] = useState<Tab>('intervention');
  const [activeId, setActiveId] = useState<string | null>(loadActiveTicketId);
  const [sosOpen, setSosOpen] = useState(false);
  const [printJob, setPrintJob] = useState<{ ticket: Ticket; format: PrintFormat } | null>(null);
  const online = useOnline();

  const active = tickets.find((t) => t.id === activeId) ?? null;
  const inProgress = tickets.filter((t) => t.status !== 'done').length;

  useEffect(() => saveActiveTicketId(activeId), [activeId]);
  useEffect(() => saveSettings(settings), [settings]);

  // Le dossier actif a été supprimé ou n'existe plus : on revient à l'accueil.
  useEffect(() => {
    if (loaded && activeId && !active) setActiveId(null);
  }, [loaded, activeId, active]);

  // Impression : on rend la fiche dans #print-root, puis on ouvre la boîte d'impression.
  useEffect(() => {
    if (!printJob) return;
    const done = () => setPrintJob(null);
    window.addEventListener('afterprint', done, { once: true });
    const timer = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', done);
    };
  }, [printJob]);

  const updateActive = useCallback((patch: Partial<Ticket>) => active && upsert(patchTicket(active, patch)), [active, upsert]);
  const print = useCallback((ticket: Ticket, format: PrintFormat) => setPrintJob({ ticket, format }), []);
  const open = (id: string) => {
    setActiveId(id);
    setTab('intervention');
  };

  const sosContext: SosContext | undefined = useMemo(() => {
    if (!active) return undefined;
    return { brands: [active.input.source, active.input.target], tool: buildPlan(active.input).tool, route: routeKind(active.input) };
  }, [active]);

  return (
    <div className="flex min-h-dvh flex-col pb-20 lg:pb-0">
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-screen-2xl items-center gap-3 px-3 py-2 sm:px-5">
          <div className="flex items-center gap-2">
            <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-400 text-slate-950">
              <Zap className="size-5" strokeWidth={2.5} />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold sm:text-base">Transfert Express Pro</div>
              <div className="hidden text-xs text-slate-500 sm:block">Suite Boutique · {settings.shopName}</div>
            </div>
          </div>

          <nav className="ml-6 hidden gap-1 lg:flex" aria-label="Navigation principale">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium ${tab === id ? 'bg-slate-800 text-white' : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'}`}
              >
                <Icon className="size-4" /> {label}
                {id === 'tickets' && inProgress > 0 && <span className="rounded-full bg-amber-500/20 px-2 text-xs text-amber-300">{inProgress}</span>}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <span
              className={`hidden items-center gap-1.5 rounded-full px-3 py-1 text-xs sm:flex ${online ? 'bg-slate-800 text-slate-400' : 'bg-amber-500/15 text-amber-300'}`}
              title="Les données sont enregistrées sur cet appareil : l'app fonctionne sans Wi-Fi."
            >
              {online ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />}
              {online ? 'En ligne' : 'Hors ligne — données locales OK'}
            </span>
            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-rose-400 bg-rose-600 px-4 text-sm font-bold text-white shadow-lg shadow-rose-900/40 hover:bg-rose-500"
            >
              <LifeBuoy className="size-5" /> SOS Blocage
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-3 py-4 sm:px-5 sm:py-6">
        {error && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-amber-500/50 bg-amber-500/10 p-3 text-sm text-amber-200">
            {error}
            <button type="button" className="min-h-11 px-3 underline" onClick={clearError}>
              OK
            </button>
          </div>
        )}

        {tab === 'intervention' &&
          (active ? (
            <ActiveIntervention
              key={active.id}
              ticket={active}
              settings={settings}
              onChange={updateActive}
              onPrint={print}
              onFinished={upsert}
              onLeave={() => setActiveId(null)}
            />
          ) : (
            <NewIntervention
              settings={settings}
              onCreate={(ticket) => {
                upsert(ticket);
                setActiveId(ticket.id);
              }}
            />
          ))}
        {tab === 'tickets' && <TicketsList tickets={tickets} onOpen={open} onDelete={remove} onPrint={print} />}
        {tab === 'stats' && <StatsView tickets={tickets} />}
        {tab === 'settings' && (
          <SettingsView
            settings={settings}
            onSettings={setSettings}
            tickets={tickets}
            onImport={(imported, mode) => {
              if (mode === 'replace') return replaceAll(imported);
              const byId = new Map(tickets.map((t) => [t.id, t]));
              imported.forEach((t) => byId.set(t.id, t));
              replaceAll([...byId.values()]);
            }}
          />
        )}
      </main>

      {/* Barre de navigation basse : smartphone et iPad portrait. */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Navigation">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${tab === id ? 'text-cyan-300' : 'text-slate-500'}`}>
            <Icon className="size-5" />
            {label}
          </button>
        ))}
      </nav>

      <SosDrawer open={sosOpen} onClose={() => setSosOpen(false)} context={sosContext} />
      {printJob && <PrintableRecap ticket={printJob.ticket} settings={settings} format={printJob.format} />}
    </div>
  );
}
