import { describe, expect, it, vi } from "vitest";
import { GraphApiError, GraphClient } from "../src/graph-client.js";

const config = { accessToken: "SECRET", apiVersion: "v23.0", apiHost: "https://graph.instagram.com" };

function fakeFetch(status: number, body: string) {
  return vi.fn(async () => new Response(body, { status }));
}

describe("GraphClient", () => {
  it("sends GET params in the query string and the token as a bearer header", async () => {
    const fetchFn = fakeFetch(200, '{"ok":true}');
    const client = new GraphClient(config, fetchFn as unknown as typeof fetch);

    const res = await client.get("/me", { fields: "username", skip: undefined });

    expect(res).toEqual({ ok: true });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe("https://graph.instagram.com/v23.0/me?fields=username");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer SECRET");
    expect(url.toString()).not.toContain("SECRET");
  });

  it("sends POST params as a form body", async () => {
    const fetchFn = fakeFetch(200, '{"id":"1"}');
    const client = new GraphClient(config, fetchFn as unknown as typeof fetch);

    await client.post("1/media", { caption: "salut", is_carousel_item: true });

    const [url, init] = fetchFn.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.search).toBe("");
    expect(String(init.body)).toBe("caption=salut&is_carousel_item=true");
  });

  it("turns a Graph error into a GraphApiError with the token redacted", async () => {
    const body = JSON.stringify({ error: { message: "Invalid token SECRET", code: 190, error_subcode: 463 } });
    const client = new GraphClient(config, fakeFetch(400, body) as unknown as typeof fetch);

    const err = await client.delete("42").catch((e: unknown) => e);

    expect(err).toBeInstanceOf(GraphApiError);
    expect((err as GraphApiError).message).not.toContain("SECRET");
    expect((err as GraphApiError).message).toContain("[jeton masqué]");
    expect((err as GraphApiError).code).toBe(190);
    expect((err as GraphApiError).status).toBe(400);
  });

  it("reports non-JSON responses and network failures", async () => {
    const htmlClient = new GraphClient(config, fakeFetch(502, "<html>") as unknown as typeof fetch);
    await expect(htmlClient.get("me")).rejects.toThrow(/non JSON/);

    const down = vi.fn(async () => {
      throw new Error("ECONNRESET");
    });
    const downClient = new GraphClient(config, down as unknown as typeof fetch);
    await expect(downClient.get("me")).rejects.toThrow(/ECONNRESET/);
  });

  it("falls back to the HTTP status when the error body is empty", async () => {
    const client = new GraphClient(config, fakeFetch(500, "") as unknown as typeof fetch);
    await expect(client.get("me")).rejects.toThrow(/HTTP 500/);
  });
});
