const STEP_TAG = /<Step[\s>]/g;
const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

export function countSteps(body: string | undefined): number {
  return body ? (body.match(STEP_TAG) ?? []).length : 0;
}

export function tutorialSlug(id: string): string {
  if (!SAFE_ID.test(id)) throw new Error(`Identifiant de tutoriel invalide : ${id}`);
  return `/tutoriels/${id}/`;
}

const UNSAFE_JSON_CHARS: Record<string, string> = {
  '<': '\\u003c',
  '>': '\\u003e',
  '&': '\\u0026',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

/** JSON safe to embed inside an inline <script> element. */
export function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (c) => UNSAFE_JSON_CHARS[c]);
}
