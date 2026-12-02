const STEP_TAG = /<Step[\s>]/g;
const SAFE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/;

export function countSteps(body: string | undefined): number {
  return body ? (body.match(STEP_TAG) ?? []).length : 0;
}

export function tutorialSlug(id: string): string {
  if (!SAFE_ID.test(id)) throw new Error(`Identifiant de tutoriel invalide : ${id}`);
  return `/tutoriels/${id}/`;
}
