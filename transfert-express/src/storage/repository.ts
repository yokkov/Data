/**
 * Couche d'accès aux données (pattern Repository).
 *
 * L'UI ne dépend que de l'interface TicketRepository : pour passer sur
 * Supabase ou Firebase, il suffit d'écrire une nouvelle implémentation
 * (ex. SupabaseTicketRepository, table `tickets` avec une colonne jsonb)
 * et de la retourner dans createTicketRepository().
 */
import { createStore, del, get, set, values, clear, setMany } from 'idb-keyval';
import type { Ticket } from '../domain/types';

export interface TicketRepository {
  list(): Promise<Ticket[]>;
  get(id: string): Promise<Ticket | undefined>;
  save(ticket: Ticket): Promise<void>;
  remove(id: string): Promise<void>;
  /** Remplace tout le contenu (restauration d'un export JSON). */
  replaceAll(tickets: Ticket[]): Promise<void>;
}

/** IndexedDB : pas de limite pratique de 5 Mo (les signatures PNG pèsent ~20-60 Ko). */
export class IndexedDbTicketRepository implements TicketRepository {
  private readonly store = createStore('transfert-express-pro', 'tickets');

  async list(): Promise<Ticket[]> {
    const all = await values<Ticket>(this.store);
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get(id: string): Promise<Ticket | undefined> {
    return get<Ticket>(id, this.store);
  }

  save(ticket: Ticket): Promise<void> {
    return set(ticket.id, ticket, this.store);
  }

  remove(id: string): Promise<void> {
    return del(id, this.store);
  }

  async replaceAll(tickets: Ticket[]): Promise<void> {
    await clear(this.store);
    await setMany(tickets.map((ticket) => [ticket.id, ticket]), this.store);
  }
}

/** Repli localStorage (navigation privée ancienne génération, IndexedDB indisponible). */
export class LocalStorageTicketRepository implements TicketRepository {
  private readonly key = 'txp.tickets';

  private read(): Ticket[] {
    try {
      const raw = localStorage.getItem(this.key);
      return raw ? (JSON.parse(raw) as Ticket[]) : [];
    } catch (error) {
      console.error('[storage] lecture localStorage impossible', error);
      return [];
    }
  }

  private write(tickets: Ticket[]): void {
    localStorage.setItem(this.key, JSON.stringify(tickets));
  }

  async list(): Promise<Ticket[]> {
    return this.read().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async get(id: string): Promise<Ticket | undefined> {
    return this.read().find((ticket) => ticket.id === id);
  }

  async save(ticket: Ticket): Promise<void> {
    this.write([...this.read().filter((t) => t.id !== ticket.id), ticket]);
  }

  async remove(id: string): Promise<void> {
    this.write(this.read().filter((ticket) => ticket.id !== id));
  }

  async replaceAll(tickets: Ticket[]): Promise<void> {
    this.write(tickets);
  }
}

export function createTicketRepository(): TicketRepository {
  return typeof indexedDB !== 'undefined' ? new IndexedDbTicketRepository() : new LocalStorageTicketRepository();
}
