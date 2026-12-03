import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { InstagramService } from "../src/instagram.js";
import { createServer } from "../src/server.js";
import { fakeClient } from "./fake-client.js";

let client: Client;
let graph: ReturnType<typeof fakeClient>;

beforeEach(async () => {
  graph = fakeClient({
    get: (path) => (path === "me" ? { username: "largent.clair", followers_count: 42 } : { status_code: "FINISHED" }),
    post: () => {
      throw new Error("Erreur API Instagram : quota dépassé");
    },
  });
  const server = createServer(new InstagramService(graph, { userId: "1" }));
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: "test", version: "1.0.0" });
  await Promise.all([server.connect(serverSide), client.connect(clientSide)]);
});

afterEach(async () => {
  await client.close();
});

describe("MCP server", () => {
  it("exposes every Instagram tool", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(
      [
        "delete_comment",
        "get_account_insights",
        "get_media",
        "get_media_insights",
        "get_profile",
        "get_publishing_limit",
        "hide_comment",
        "list_comments",
        "list_media",
        "publish_carousel",
        "publish_image",
        "publish_reel",
        "reply_to_comment",
      ].sort(),
    );
    const del = tools.find((t) => t.name === "delete_comment");
    expect(del?.annotations?.destructiveHint).toBe(true);
  });

  it("returns the profile as JSON text", async () => {
    const res = await client.callTool({ name: "get_profile", arguments: {} });
    const text = (res.content as { text: string }[])[0].text;
    expect(JSON.parse(text)).toMatchObject({ username: "largent.clair" });
    expect(res.isError).toBeFalsy();
  });

  it("returns API failures as tool errors instead of crashing", async () => {
    const res = await client.callTool({ name: "publish_image", arguments: { imageUrl: "https://x.fr/a.jpg" } });
    expect(res.isError).toBe(true);
    expect((res.content as { text: string }[])[0].text).toMatch(/quota/);
  });

  it("rejects non-https URLs before calling the API", async () => {
    const res = await client.callTool({ name: "publish_image", arguments: { imageUrl: "http://x.fr/a.jpg" } });
    expect(res.isError).toBe(true);
    expect(graph.post).not.toHaveBeenCalled();
  });

  it("routes every tool to the Instagram API", async () => {
    const calls: [string, Record<string, unknown>][] = [
      ["list_media", {}],
      ["get_media", { mediaId: "7" }],
      ["get_publishing_limit", {}],
      ["get_media_insights", { mediaId: "7" }],
      ["get_account_insights", { since: 1, until: 2 }],
      ["list_comments", { mediaId: "7" }],
      ["publish_carousel", { items: [{ url: "https://x.fr/1.jpg" }, { url: "https://x.fr/2.jpg" }] }],
      ["publish_reel", { videoUrl: "https://x.fr/v.mp4" }],
      ["reply_to_comment", { commentId: "8", message: "Merci" }],
      ["hide_comment", { commentId: "8" }],
      ["delete_comment", { commentId: "8" }],
    ];
    for (const [name, args] of calls) {
      const res = await client.callTool({ name, arguments: args });
      expect((res.content as { text: string }[])[0].text).toBeTruthy();
    }
    expect(graph.get).toHaveBeenCalledWith("7/comments", expect.objectContaining({ limit: 25 }));
    expect(graph.post).toHaveBeenCalledWith("8/replies", { message: "Merci" });
    expect(graph.delete).toHaveBeenCalledWith("8");
  });
});
