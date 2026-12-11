/** Chronomètre de banc stocké dans le ticket : durée cumulée + horodatage de reprise. */
import type { Ticket } from './types';

export function elapsedSec(ticket: Pick<Ticket, 'durationSec' | 'timerStartedAt'>, nowMs: number): number {
  if (!ticket.timerStartedAt) return ticket.durationSec;
  const running = Math.max(0, (nowMs - Date.parse(ticket.timerStartedAt)) / 1000);
  return ticket.durationSec + running;
}

export function startTimer(ticket: Ticket, nowMs: number): Partial<Ticket> {
  if (ticket.timerStartedAt) return {};
  return { timerStartedAt: new Date(nowMs).toISOString() };
}

export function pauseTimer(ticket: Ticket, nowMs: number): Partial<Ticket> {
  if (!ticket.timerStartedAt) return {};
  return { durationSec: Math.round(elapsedSec(ticket, nowMs)), timerStartedAt: null };
}

export function resetTimer(): Partial<Ticket> {
  return { durationSec: 0, timerStartedAt: null };
}
