import type { Config } from "./config.js";

export type Params = Readonly<Record<string, string | number | boolean | undefined>>;
export type FetchFn = typeof fetch;

export class GraphApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: number,
    readonly subcode?: number,
  ) {
    super(message);
    this.name = "GraphApiError";
  }
}

interface GraphErrorBody {
  error?: { message?: string; code?: number; error_subcode?: number; error_user_msg?: string };
}

/** Client HTTP minimal pour l'API Graph d'Instagram. Le jeton n'apparaît jamais dans les erreurs. */
export class GraphClient {
  constructor(
    private readonly config: Config,
    private readonly fetchFn: FetchFn = fetch,
  ) {}

  get<T>(path: string, params: Params = {}): Promise<T> {
    return this.request<T>("GET", path, params);
  }

  post<T>(path: string, params: Params = {}): Promise<T> {
    return this.request<T>("POST", path, params);
  }

  delete<T>(path: string, params: Params = {}): Promise<T> {
    return this.request<T>("DELETE", path, params);
  }

  private buildUrl(path: string): URL {
    const cleanPath = path.replace(/^\/+/, "");
    return new URL(`${this.config.apiHost}/${this.config.apiVersion}/${cleanPath}`);
  }

  private async request<T>(method: string, path: string, params: Params): Promise<T> {
    const url = this.buildUrl(path);
    const body = new URLSearchParams();
    const target = method === "POST" ? body : url.searchParams;
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) target.set(key, String(value));
    }

    let response: Response;
    try {
      response = await this.fetchFn(url, {
        method,
        headers: { Authorization: `Bearer ${this.config.accessToken}` },
        body: method === "POST" ? body : undefined,
      });
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      throw new GraphApiError(`Impossible de joindre l'API Instagram (${method} /${path}) : ${reason}`, 0);
    }
    return this.parse<T>(response, method, path);
  }

  private async parse<T>(response: Response, method: string, path: string): Promise<T> {
    const text = await response.text();
    let json: unknown;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      throw new GraphApiError(
        `Réponse non JSON de l'API Instagram (${method} /${path}, HTTP ${response.status}).`,
        response.status,
      );
    }
    if (!response.ok) {
      const error = (json as GraphErrorBody).error;
      const detail = error?.error_user_msg || error?.message || `HTTP ${response.status}`;
      throw new GraphApiError(
        `Erreur API Instagram (${method} /${path}) : ${this.redact(detail)}`,
        response.status,
        error?.code,
        error?.error_subcode,
      );
    }
    return json as T;
  }

  private redact(text: string): string {
    return text.split(this.config.accessToken).join("[jeton masqué]");
  }
}
