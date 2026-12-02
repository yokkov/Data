// Préférences locales (confort par utilisateur). Tolère un stockage indisponible.
const KEY = 'xau-terminal-prefs-v1';

export function loadPrefs() {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

export function savePrefs(prefs) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // Stockage bloqué (navigation privée, aperçu) : les préférences restent en mémoire.
  }
}
