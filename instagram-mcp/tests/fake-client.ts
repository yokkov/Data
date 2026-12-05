import { vi } from "vitest";
import type { GraphClient } from "../src/graph-client.js";

type Handler = (path: string, params: Record<string, unknown>) => unknown;

/** Faux client Graph : chaque méthode délègue à un handler et enregistre ses appels. */
export function fakeClient(handlers: { get?: Handler; post?: Handler; delete?: Handler }) {
  const wrap = (h?: Handler) =>
    vi.fn(async (path: string, params: Record<string, unknown> = {}) => (h ? h(path, params) : {}));
  const client = { get: wrap(handlers.get), post: wrap(handlers.post), delete: wrap(handlers.delete) };
  return client as typeof client & GraphClient;
}
