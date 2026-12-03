import { describe, expect, it, vi } from "vitest";
import { InstagramService, MAX_CAPTION_LENGTH, validateCaption } from "../src/instagram.js";
import { fakeClient } from "./fake-client.js";

const noSleep = vi.fn(async () => {});

function publishingClient(statuses: Record<string, string[]> = {}) {
  let next = 100;
  return fakeClient({
    post: (path) => (path.endsWith("/media_publish") ? { id: "999" } : { id: String(next++) }),
    get: (path, params) => {
      if (params.fields === "permalink") return { permalink: `https://instagram.com/p/${path}` };
      const queue = statuses[path];
      return { status_code: queue?.length ? queue.shift() : "FINISHED" };
    },
  });
}

describe("validateCaption", () => {
  it("accepts undefined and normal captions", () => {
    expect(validateCaption(undefined)).toBeUndefined();
    expect(validateCaption("Bonjour #budget")).toBe("Bonjour #budget");
  });

  it("rejects too long captions and more than 30 hashtags", () => {
    expect(() => validateCaption("a".repeat(MAX_CAPTION_LENGTH + 1))).toThrow(/trop longue/);
    const tags = Array.from({ length: 31 }, (_, i) => `#tag${i}`).join(" ");
    expect(() => validateCaption(tags)).toThrow(/hashtags/);
  });
});

describe("InstagramService", () => {
  it("resolves and caches the user id from /me", async () => {
    const client = fakeClient({ get: () => ({ user_id: "17841" }) });
    const ig = new InstagramService(client);

    expect(await ig.userId()).toBe("17841");
    expect(await ig.userId()).toBe("17841");
    expect(client.get).toHaveBeenCalledTimes(1);
  });

  it("fails clearly when /me returns no id", async () => {
    const ig = new InstagramService(fakeClient({ get: () => ({}) }));
    await expect(ig.userId()).rejects.toThrow(/identifiant/);
  });

  it("publishes an image: container, status check, publish, permalink", async () => {
    const client = publishingClient();
    const ig = new InstagramService(client, { userId: "1", sleep: noSleep });

    const res = await ig.publishImage("https://x.fr/a.jpg", "Légende", "alt");

    expect(res).toEqual({ mediaId: "999", permalink: "https://instagram.com/p/999" });
    expect(client.post).toHaveBeenNthCalledWith(1, "1/media", {
      image_url: "https://x.fr/a.jpg",
      caption: "Légende",
      alt_text: "alt",
    });
    expect(client.post).toHaveBeenLastCalledWith("1/media_publish", { creation_id: "100" });
  });

  it("publishes a carousel with children marked as carousel items", async () => {
    const client = publishingClient();
    const ig = new InstagramService(client, { userId: "1", sleep: noSleep });

    await ig.publishCarousel(
      [
        { type: "IMAGE", url: "https://x.fr/1.jpg" },
        { type: "VIDEO", url: "https://x.fr/2.mp4" },
      ],
      "Carrousel",
    );

    expect(client.post).toHaveBeenNthCalledWith(1, "1/media", { image_url: "https://x.fr/1.jpg", is_carousel_item: true });
    expect(client.post).toHaveBeenNthCalledWith(2, "1/media", {
      media_type: "VIDEO",
      video_url: "https://x.fr/2.mp4",
      is_carousel_item: true,
    });
    expect(client.post).toHaveBeenNthCalledWith(3, "1/media", {
      media_type: "CAROUSEL",
      children: "100,101",
      caption: "Carrousel",
    });
  });

  it("rejects carousels with too few or too many items", async () => {
    const ig = new InstagramService(publishingClient(), { userId: "1" });
    await expect(ig.publishCarousel([{ type: "IMAGE", url: "https://x.fr/1.jpg" }])).rejects.toThrow(/entre 2 et 10/);
    const eleven = Array.from({ length: 11 }, () => ({ type: "IMAGE" as const, url: "https://x.fr/1.jpg" }));
    await expect(ig.publishCarousel(eleven)).rejects.toThrow(/entre 2 et 10/);
  });

  it("waits for a reel to finish processing before publishing", async () => {
    const client = publishingClient({ "100": ["IN_PROGRESS", "IN_PROGRESS", "FINISHED"] });
    const sleep = vi.fn(async () => {});
    const ig = new InstagramService(client, { userId: "1", sleep, pollIntervalMs: 10 });

    const res = await ig.publishReel("https://x.fr/v.mp4", "Reel", undefined, false);

    expect(res.mediaId).toBe("999");
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(client.post).toHaveBeenNthCalledWith(1, "1/media", {
      media_type: "REELS",
      video_url: "https://x.fr/v.mp4",
      caption: "Reel",
      cover_url: undefined,
      share_to_feed: false,
    });
  });

  it("stops when processing fails or never finishes", async () => {
    const failing = new InstagramService(publishingClient({ "100": ["ERROR"] }), { userId: "1", sleep: noSleep });
    await expect(failing.publishReel("https://x.fr/v.mp4")).rejects.toThrow(/ERROR/);

    const stuck = new InstagramService(publishingClient({ "100": ["IN_PROGRESS", "IN_PROGRESS"] }), {
      userId: "1",
      sleep: noSleep,
      maxPollAttempts: 2,
    });
    await expect(stuck.publishReel("https://x.fr/v.mp4")).rejects.toThrow(/Délai dépassé/);
  });

  it("still returns the media id when the permalink lookup fails", async () => {
    const client = fakeClient({
      post: (path) => ({ id: path.endsWith("media_publish") ? "999" : "100" }),
      get: (_path, params) => {
        if (params.fields === "permalink") throw new Error("boom");
        return { status_code: "FINISHED" };
      },
    });
    const ig = new InstagramService(client, { userId: "1" });
    expect(await ig.publishImage("https://x.fr/a.jpg")).toEqual({ mediaId: "999", permalink: undefined });
  });

  it("builds the read, insight and comment requests", async () => {
    const client = fakeClient({});
    const ig = new InstagramService(client, { userId: "1" });

    await ig.getProfile();
    await ig.listMedia(5, "cur");
    await ig.getMedia("7");
    await ig.getPublishingLimit();
    await ig.getMediaInsights("7", ["reach"]);
    await ig.getAccountInsights(undefined, 1, 2);
    await ig.listComments("7", 10);
    await ig.replyToComment("8", "Merci !");
    await ig.setCommentHidden("8", true);
    await ig.deleteComment("8");

    const paths = client.get.mock.calls.map((c) => c[0]);
    expect(paths).toEqual(["me", "1/media", "7", "1/content_publishing_limit", "7/insights", "1/insights", "7/comments"]);
    expect(client.get.mock.calls[1][1]).toMatchObject({ limit: 5, after: "cur" });
    expect(client.get.mock.calls[4][1]).toEqual({ metric: "reach" });
    expect(client.get.mock.calls[5][1]).toMatchObject({ period: "day", metric_type: "total_value", since: 1, until: 2 });
    expect(client.post).toHaveBeenCalledWith("8/replies", { message: "Merci !" });
    expect(client.post).toHaveBeenCalledWith("8", { hide: true });
    expect(client.delete).toHaveBeenCalledWith("8");
  });

  it("refuses an empty reply", () => {
    const ig = new InstagramService(fakeClient({}), { userId: "1" });
    expect(() => ig.replyToComment("8", "   ")).toThrow(/vide/);
  });
});
