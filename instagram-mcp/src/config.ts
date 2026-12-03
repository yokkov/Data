export const DEFAULT_API_VERSION = "v23.0";
export const DEFAULT_API_HOST = "https://graph.instagram.com";

export interface Config {
  readonly accessToken: string;
  readonly userId?: string;
  readonly apiVersion: string;
  readonly apiHost: string;
}

const API_VERSION_PATTERN = /^v\d+\.\d+$/;

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const accessToken = env.IG_ACCESS_TOKEN?.trim();
  if (!accessToken) {
    throw new Error(
      "IG_ACCESS_TOKEN manquant : définis le jeton d'accès Instagram dans la configuration du serveur MCP.",
    );
  }
  const apiVersion = env.IG_API_VERSION?.trim() || DEFAULT_API_VERSION;
  if (!API_VERSION_PATTERN.test(apiVersion)) {
    throw new Error(`IG_API_VERSION invalide : « ${apiVersion} » (format attendu : v23.0).`);
  }
  const userId = env.IG_USER_ID?.trim() || undefined;
  if (userId !== undefined && !/^\d+$/.test(userId)) {
    throw new Error("IG_USER_ID doit être un identifiant numérique.");
  }
  return { accessToken, userId, apiVersion, apiHost: DEFAULT_API_HOST };
}
