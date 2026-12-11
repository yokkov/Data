/** Réglages boutique (petits, synchrones) en localStorage. */
export interface ShopSettings {
  shopName: string;
  shopContact: string;
  defaultPriceEur: number;
}

const KEY = 'txp.settings';

export const DEFAULT_SETTINGS: ShopSettings = {
  shopName: 'Ma Boutique Mobile',
  shopContact: '',
  defaultPriceEur: 39,
};

export function loadSettings(): ShopSettings {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<ShopSettings>) } : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: ShopSettings): void {
  localStorage.setItem(KEY, JSON.stringify(settings));
}

const ACTIVE_KEY = 'txp.activeTicket';

export function loadActiveTicketId(): string | null {
  return localStorage.getItem(ACTIVE_KEY);
}

export function saveActiveTicketId(id: string | null): void {
  if (id) localStorage.setItem(ACTIVE_KEY, id);
  else localStorage.removeItem(ACTIVE_KEY);
}
