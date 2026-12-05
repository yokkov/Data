import type { GraphClient } from "./graph-client.js";

export const MAX_CAPTION_LENGTH = 2200;
export const MAX_HASHTAGS = 30;
export const MIN_CAROUSEL_ITEMS = 2;
export const MAX_CAROUSEL_ITEMS = 10;
export const DEFAULT_POLL_INTERVAL_MS = 5_000;
export const DEFAULT_MAX_POLL_ATTEMPTS = 60;

export const DEFAULT_MEDIA_METRICS = [
  "views",
  "reach",
  "likes",
  "comments",
  "shares",
  "saved",
  "total_interactions",
] as const;

export const DEFAULT_ACCOUNT_METRICS = [
  "reach",
  "views",
  "accounts_engaged",
  "total_interactions",
  "likes",
  "comments",
  "shares",
  "saves",
  "follows_and_unfollows",
] as const;

const PROFILE_FIELDS =
  "user_id,username,name,account_type,profile_picture_url,followers_count,follows_count,media_count";
const MEDIA_FIELDS =
  "id,caption,media_type,media_product_type,media_url,permalink,timestamp,like_count,comments_count";
const COMMENT_FIELDS = "id,text,username,timestamp,like_count,hidden,replies{id,text,username,timestamp}";

export type CarouselItem = { readonly type: "IMAGE" | "VIDEO"; readonly url: string };

export interface PublishResult {
  readonly mediaId: string;
  readonly permalink?: string;
}

export interface ServiceOptions {
  readonly userId?: string;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly pollIntervalMs?: number;
  readonly maxPollAttempts?: number;
}

interface IdResponse {
  id: string;
}
interface StatusResponse {
  status_code?: string;
  status?: string;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Valide une légende selon les limites d'Instagram et la renvoie inchangée. */
export function validateCaption(caption: string | undefined): string | undefined {
  if (caption === undefined) return undefined;
  if (caption.length > MAX_CAPTION_LENGTH) {
    throw new Error(`Légende trop longue : ${caption.length} caractères (maximum ${MAX_CAPTION_LENGTH}).`);
  }
  const hashtags = caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (hashtags.length > MAX_HASHTAGS) {
    throw new Error(`Trop de hashtags : ${hashtags.length} (maximum ${MAX_HASHTAGS}).`);
  }
  return caption;
}

export class InstagramService {
  private cachedUserId?: string;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly pollIntervalMs: number;
  private readonly maxPollAttempts: number;

  constructor(
    private readonly client: GraphClient,
    options: ServiceOptions = {},
  ) {
    this.cachedUserId = options.userId;
    this.sleep = options.sleep ?? defaultSleep;
    this.pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
    this.maxPollAttempts = options.maxPollAttempts ?? DEFAULT_MAX_POLL_ATTEMPTS;
  }

  async userId(): Promise<string> {
    if (this.cachedUserId) return this.cachedUserId;
    const me = await this.client.get<{ user_id?: string; id?: string }>("me", { fields: "user_id" });
    const id = me.user_id ?? me.id;
    if (!id) throw new Error("Impossible de déterminer l'identifiant du compte Instagram (/me).");
    this.cachedUserId = String(id);
    return this.cachedUserId;
  }

  getProfile(): Promise<unknown> {
    return this.client.get("me", { fields: PROFILE_FIELDS });
  }

  async listMedia(limit: number, after?: string): Promise<unknown> {
    return this.client.get(`${await this.userId()}/media`, { fields: MEDIA_FIELDS, limit, after });
  }

  getMedia(mediaId: string): Promise<unknown> {
    return this.client.get(mediaId, { fields: MEDIA_FIELDS });
  }

  async getPublishingLimit(): Promise<unknown> {
    return this.client.get(`${await this.userId()}/content_publishing_limit`, {
      fields: "config,quota_usage",
    });
  }

  async publishImage(imageUrl: string, caption?: string, altText?: string): Promise<PublishResult> {
    const containerId = await this.createContainer({
      image_url: imageUrl,
      caption: validateCaption(caption),
      alt_text: altText,
    });
    await this.waitUntilReady(containerId);
    return this.publishContainer(containerId);
  }

  async publishCarousel(items: readonly CarouselItem[], caption?: string): Promise<PublishResult> {
    if (items.length < MIN_CAROUSEL_ITEMS || items.length > MAX_CAROUSEL_ITEMS) {
      throw new Error(
        `Un carrousel doit contenir entre ${MIN_CAROUSEL_ITEMS} et ${MAX_CAROUSEL_ITEMS} éléments (reçu : ${items.length}).`,
      );
    }
    const validCaption = validateCaption(caption);
    const childIds: string[] = [];
    for (const item of items) {
      childIds.push(await this.createCarouselChild(item));
    }
    for (const childId of childIds) {
      await this.waitUntilReady(childId);
    }
    const containerId = await this.createContainer({
      media_type: "CAROUSEL",
      children: childIds.join(","),
      caption: validCaption,
    });
    await this.waitUntilReady(containerId);
    return this.publishContainer(containerId);
  }

  async publishReel(
    videoUrl: string,
    caption?: string,
    coverUrl?: string,
    shareToFeed = true,
  ): Promise<PublishResult> {
    const containerId = await this.createContainer({
      media_type: "REELS",
      video_url: videoUrl,
      caption: validateCaption(caption),
      cover_url: coverUrl,
      share_to_feed: shareToFeed,
    });
    await this.waitUntilReady(containerId);
    return this.publishContainer(containerId);
  }

  getMediaInsights(mediaId: string, metrics: readonly string[] = DEFAULT_MEDIA_METRICS): Promise<unknown> {
    return this.client.get(`${mediaId}/insights`, { metric: metrics.join(",") });
  }

  async getAccountInsights(
    metrics: readonly string[] = DEFAULT_ACCOUNT_METRICS,
    since?: number,
    until?: number,
  ): Promise<unknown> {
    return this.client.get(`${await this.userId()}/insights`, {
      metric: metrics.join(","),
      period: "day",
      metric_type: "total_value",
      since,
      until,
    });
  }

  listComments(mediaId: string, limit: number, after?: string): Promise<unknown> {
    return this.client.get(`${mediaId}/comments`, { fields: COMMENT_FIELDS, limit, after });
  }

  replyToComment(commentId: string, message: string): Promise<unknown> {
    if (!message.trim()) throw new Error("La réponse ne peut pas être vide.");
    return this.client.post(`${commentId}/replies`, { message });
  }

  setCommentHidden(commentId: string, hide: boolean): Promise<unknown> {
    return this.client.post(commentId, { hide });
  }

  deleteComment(commentId: string): Promise<unknown> {
    return this.client.delete(commentId);
  }

  private async createContainer(params: Record<string, string | boolean | undefined>): Promise<string> {
    const res = await this.client.post<IdResponse>(`${await this.userId()}/media`, params);
    return res.id;
  }

  private createCarouselChild(item: CarouselItem): Promise<string> {
    const media =
      item.type === "VIDEO" ? { media_type: "VIDEO", video_url: item.url } : { image_url: item.url };
    return this.createContainer({ ...media, is_carousel_item: true });
  }

  /** Attend qu'un conteneur soit prêt (FINISHED). Les images le sont en général immédiatement. */
  private async waitUntilReady(containerId: string): Promise<void> {
    for (let attempt = 1; attempt <= this.maxPollAttempts; attempt++) {
      const res = await this.client.get<StatusResponse>(containerId, { fields: "status_code,status" });
      const code = res.status_code;
      if (code === "FINISHED" || code === "PUBLISHED" || code === undefined) return;
      if (code === "ERROR" || code === "EXPIRED") {
        throw new Error(`Le média ${containerId} n'a pas pu être traité (${code}) : ${res.status ?? "sans détail"}.`);
      }
      if (attempt < this.maxPollAttempts) await this.sleep(this.pollIntervalMs);
    }
    throw new Error(
      `Délai dépassé : le média ${containerId} est toujours en traitement après ${this.maxPollAttempts} vérifications.`,
    );
  }

  private async publishContainer(containerId: string): Promise<PublishResult> {
    const res = await this.client.post<IdResponse>(`${await this.userId()}/media_publish`, {
      creation_id: containerId,
    });
    const media = await this.client
      .get<{ permalink?: string }>(res.id, { fields: "permalink" })
      .catch(() => ({ permalink: undefined }));
    return { mediaId: res.id, permalink: media.permalink };
  }
}
