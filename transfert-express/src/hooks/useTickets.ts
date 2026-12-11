import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Ticket } from '../domain/types';
import { createTicketRepository, type TicketRepository } from '../storage/repository';

/**
 * État des dossiers en mémoire + écriture immédiate dans le repository.
 * Mise à jour optimiste : l'UI ne attend jamais le disque.
 */
export function useTickets(repository?: TicketRepository) {
  const repo = useMemo(() => repository ?? createTicketRepository(), [repository]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    repo
      .list()
      .then(setTickets)
      .catch((err: unknown) => {
        console.error('[tickets] chargement impossible', err);
        setError('Impossible de lire les dossiers enregistrés sur cet appareil.');
      })
      .finally(() => setLoaded(true));
  }, [repo]);

  const persist = useCallback(
    (action: Promise<void>) =>
      action.catch((err: unknown) => {
        console.error('[tickets] écriture impossible', err);
        setError('Écriture locale impossible (stockage plein ?). Exportez vos dossiers.');
      }),
    [],
  );

  const upsert = useCallback(
    (ticket: Ticket) => {
      setTickets((current) => {
        const exists = current.some((t) => t.id === ticket.id);
        return exists ? current.map((t) => (t.id === ticket.id ? ticket : t)) : [ticket, ...current];
      });
      void persist(repo.save(ticket));
    },
    [repo, persist],
  );

  const remove = useCallback(
    (id: string) => {
      setTickets((current) => current.filter((t) => t.id !== id));
      void persist(repo.remove(id));
    },
    [repo, persist],
  );

  const replaceAll = useCallback(
    (next: Ticket[]) => {
      const sorted = [...next].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      setTickets(sorted);
      void persist(repo.replaceAll(sorted));
    },
    [repo, persist],
  );

  return { tickets, loaded, error, clearError: () => setError(null), upsert, remove, replaceAll };
}
