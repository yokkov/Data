/** Liens de partage du récap vers le client (SMS / WhatsApp). */

/** Normalise un numéro français (06…, +33 6…, 0033…) au format international sans « + ». */
export function toInternational(phone: string, defaultCountry = '33'): string | null {
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return digits.slice(1);
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0') && digits.length === 10) return defaultCountry + digits.slice(1);
  return digits.length >= 9 ? digits : null;
}

export function whatsappLink(phone: string, text: string): string | null {
  const intl = toInternational(phone);
  return intl ? `https://wa.me/${intl}?text=${encodeURIComponent(text)}` : null;
}

export function smsLink(phone: string, text: string): string | null {
  const intl = toInternational(phone);
  // « ?&body= » est compris à la fois par iOS et Android.
  return intl ? `sms:+${intl}?&body=${encodeURIComponent(text)}` : null;
}
