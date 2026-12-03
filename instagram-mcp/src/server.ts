import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { MAX_CAPTION_LENGTH, MAX_CAROUSEL_ITEMS, MIN_CAROUSEL_ITEMS, type InstagramService } from "./instagram.js";

export const SERVER_NAME = "instagram-mcp";
export const SERVER_VERSION = "0.1.0";

const PUBLISH_WARNING =
  "Publie immédiatement et publiquement sur le compte Instagram : montre d'abord le contenu exact à l'utilisateur et attends sa confirmation explicite.";

const httpsUrl = z
  .string()
  .url()
  .refine((u) => u.startsWith("https://"), "L'URL doit être publique et commencer par https://");
const id = z.string().regex(/^\d+$/, "Identifiant numérique attendu");
const caption = z.string().max(MAX_CAPTION_LENGTH).optional().describe("Légende (hashtags inclus, 30 maximum)");
const limit = z.number().int().min(1).max(100).default(25);
const after = z.string().optional().describe("Curseur de pagination « after » renvoyé par l'appel précédent");
const metrics = z.array(z.string().regex(/^[a-z_]+$/)).min(1).optional();

function ok(data: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

function fail(err: unknown): CallToolResult {
  const message = err instanceof Error ? err.message : String(err);
  return { content: [{ type: "text", text: message }], isError: true };
}

async function run(action: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return ok(await action());
  } catch (err) {
    return fail(err);
  }
}

const READ = { readOnlyHint: true, openWorldHint: true } as const;
const WRITE = { readOnlyHint: false, destructiveHint: false, openWorldHint: true } as const;

function registerReadTools(server: McpServer, ig: InstagramService): void {
  server.registerTool(
    "get_profile",
    { title: "Profil", description: "Infos du compte : nom, abonnés, abonnements, nombre de posts.", annotations: READ },
    () => run(() => ig.getProfile()),
  );
  server.registerTool(
    "list_media",
    {
      title: "Lister les posts",
      description: "Liste les publications récentes avec likes, commentaires et lien.",
      inputSchema: { limit, after },
      annotations: READ,
    },
    ({ limit, after }) => run(() => ig.listMedia(limit, after)),
  );
  server.registerTool(
    "get_media",
    { title: "Détail d'un post", description: "Détail d'une publication.", inputSchema: { mediaId: id }, annotations: READ },
    ({ mediaId }) => run(() => ig.getMedia(mediaId)),
  );
  server.registerTool(
    "get_publishing_limit",
    {
      title: "Quota de publication",
      description: "Nombre de publications via l'API utilisées sur les dernières 24 h et limite autorisée.",
      annotations: READ,
    },
    () => run(() => ig.getPublishingLimit()),
  );
}

function registerInsightTools(server: McpServer, ig: InstagramService): void {
  server.registerTool(
    "get_media_insights",
    {
      title: "Statistiques d'un post",
      description: "Vues, portée, likes, commentaires, partages, enregistrements d'une publication.",
      inputSchema: { mediaId: id, metrics: metrics.describe("Métriques (défaut : views, reach, likes, comments, shares, saved, total_interactions)") },
      annotations: READ,
    },
    ({ mediaId, metrics }) => run(() => ig.getMediaInsights(mediaId, metrics)),
  );
  server.registerTool(
    "get_account_insights",
    {
      title: "Statistiques du compte",
      description: "Statistiques globales du compte sur une période (portée, vues, interactions, abonnements).",
      inputSchema: {
        metrics: metrics.describe("Métriques (défaut : reach, views, accounts_engaged, total_interactions…)"),
        since: z.number().int().positive().optional().describe("Début (timestamp Unix, secondes)"),
        until: z.number().int().positive().optional().describe("Fin (timestamp Unix, secondes)"),
      },
      annotations: READ,
    },
    ({ metrics, since, until }) => run(() => ig.getAccountInsights(metrics, since, until)),
  );
}

function registerPublishTools(server: McpServer, ig: InstagramService): void {
  server.registerTool(
    "publish_image",
    {
      title: "Publier une image",
      description: `Publie une image (JPEG, URL https publique). ${PUBLISH_WARNING}`,
      inputSchema: { imageUrl: httpsUrl, caption, altText: z.string().max(1000).optional() },
      annotations: WRITE,
    },
    ({ imageUrl, caption, altText }) => run(() => ig.publishImage(imageUrl, caption, altText)),
  );
  server.registerTool(
    "publish_carousel",
    {
      title: "Publier un carrousel",
      description: `Publie un carrousel de ${MIN_CAROUSEL_ITEMS} à ${MAX_CAROUSEL_ITEMS} images/vidéos (URL https publiques, images en JPEG). ${PUBLISH_WARNING}`,
      inputSchema: {
        items: z
          .array(z.object({ type: z.enum(["IMAGE", "VIDEO"]).default("IMAGE"), url: httpsUrl }))
          .min(MIN_CAROUSEL_ITEMS)
          .max(MAX_CAROUSEL_ITEMS),
        caption,
      },
      annotations: WRITE,
    },
    ({ items, caption }) => run(() => ig.publishCarousel(items, caption)),
  );
  server.registerTool(
    "publish_reel",
    {
      title: "Publier un Reel",
      description: `Publie un Reel (vidéo MP4 à URL https publique). Le traitement peut prendre quelques minutes. ${PUBLISH_WARNING}`,
      inputSchema: {
        videoUrl: httpsUrl,
        caption,
        coverUrl: httpsUrl.optional(),
        shareToFeed: z.boolean().default(true).describe("Afficher aussi le Reel dans la grille"),
      },
      annotations: WRITE,
    },
    ({ videoUrl, caption, coverUrl, shareToFeed }) =>
      run(() => ig.publishReel(videoUrl, caption, coverUrl, shareToFeed)),
  );
}

function registerCommentTools(server: McpServer, ig: InstagramService): void {
  server.registerTool(
    "list_comments",
    {
      title: "Lire les commentaires",
      description: "Commentaires d'une publication, avec leurs réponses.",
      inputSchema: { mediaId: id, limit, after },
      annotations: READ,
    },
    ({ mediaId, limit, after }) => run(() => ig.listComments(mediaId, limit, after)),
  );
  server.registerTool(
    "reply_to_comment",
    {
      title: "Répondre à un commentaire",
      description: "Publie une réponse publique sous un commentaire. Fais valider le texte par l'utilisateur avant.",
      inputSchema: { commentId: id, message: z.string().min(1).max(MAX_CAPTION_LENGTH) },
      annotations: WRITE,
    },
    ({ commentId, message }) => run(() => ig.replyToComment(commentId, message)),
  );
  server.registerTool(
    "hide_comment",
    {
      title: "Masquer / afficher un commentaire",
      description: "Masque (hide=true) ou réaffiche (hide=false) un commentaire sur une publication du compte.",
      inputSchema: { commentId: id, hide: z.boolean().default(true) },
      annotations: { ...WRITE, idempotentHint: true },
    },
    ({ commentId, hide }) => run(() => ig.setCommentHidden(commentId, hide)),
  );
  server.registerTool(
    "delete_comment",
    {
      title: "Supprimer un commentaire",
      description: "Supprime définitivement un commentaire (spam, insultes). Irréversible : demande confirmation avant.",
      inputSchema: { commentId: id },
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    ({ commentId }) => run(() => ig.deleteComment(commentId)),
  );
}

export function createServer(ig: InstagramService): McpServer {
  const server = new McpServer({ name: SERVER_NAME, version: SERVER_VERSION });
  registerReadTools(server, ig);
  registerInsightTools(server, ig);
  registerPublishTools(server, ig);
  registerCommentTools(server, ig);
  return server;
}
