export const OWNER_WHATSAPP_NUMBER = '4651151163';
export const OWNER_WHATSAPP_DISPLAY = '465 115 1163';
export const OWNER_WHATSAPP_E164 = '524651151163';
export const VAULT_STORAGE_KEY = 'ontario_vault_wa_verified';

/**
 * Normalizes a phone string by keeping only digits and extracting the trailing
 * 10-digit Mexican mobile number if prefixed with country code 52 / 521.
 */
export function normalizePhoneDigits(input: string): string {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('52')) {
    return digits.slice(2);
  }
  if (digits.length === 13 && digits.startsWith('521')) {
    return digits.slice(3);
  }
  return digits;
}

/**
 * Returns true strictly when the provided input matches the owner's WhatsApp number (4651151163).
 */
export function isOwnerWhatsAppNumber(input: string | null | undefined): boolean {
  if (!input) return false;
  return normalizePhoneDigits(input) === OWNER_WHATSAPP_NUMBER;
}

/**
 * Checks if a referrer URL belongs to WhatsApp (wa.me, whatsapp.com, l.wl.co).
 */
export function isWhatsAppReferrer(referrer: string | null | undefined): boolean {
  if (!referrer) return false;
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    return (
      host === 'wa.me' ||
      host === 'l.wl.co' ||
      host === 'whatsapp.com' ||
      host.endsWith('.whatsapp.com')
    );
  } catch {
    return false;
  }
}

export interface VaultAccessEvaluationInput {
  search: string;
  hash?: string;
  referrer?: string;
  storedToken?: string | null;
}

export interface VaultAccessEvaluationResult {
  hasAccess: boolean;
  shouldPersist: boolean;
  shouldClearStorage: boolean;
  source: 'url-whatsapp' | 'referrer-whatsapp' | 'stored' | 'none';
}

/**
 * Evaluates whether the current visitor came from the owner's WhatsApp (4651151163)
 * and therefore is authorized to see and enter The Vault.
 */
export function evaluateVaultAccess(
  input: VaultAccessEvaluationInput
): VaultAccessEvaluationResult {
  const params = new URLSearchParams(input.search || '');
  const hashParams = new URLSearchParams(
    (input.hash || '').replace(/^#/, '')
  );

  const exitFlag =
    params.get('salir_vault') === '1' ||
    params.get('wa') === '0' ||
    params.get('reset_vault') === '1';

  if (exitFlag) {
    return {
      hasAccess: false,
      shouldPersist: false,
      shouldClearStorage: true,
      source: 'none',
    };
  }

  const candidateParams = [
    params.get('wa'),
    params.get('whatsapp'),
    params.get('ref'),
    params.get('tel'),
    params.get('dueno'),
    params.get('vip'),
    hashParams.get('wa'),
    hashParams.get('whatsapp'),
  ];

  for (const raw of candidateParams) {
    if (raw && isOwnerWhatsAppNumber(raw)) {
      return {
        hasAccess: true,
        shouldPersist: true,
        shouldClearStorage: false,
        source: 'url-whatsapp',
      };
    }
  }

  // Also check combined referrer + source parameter or direct WhatsApp referrer with owner token
  const fromWa =
    params.get('from')?.toLowerCase() === 'whatsapp' ||
    params.get('utm_source')?.toLowerCase() === 'whatsapp' ||
    isWhatsAppReferrer(input.referrer);

  if (fromWa) {
    const ownerCandidate =
      params.get('owner') ||
      params.get('numero') ||
      params.get('contacto') ||
      input.referrer ||
      '';
    if (isOwnerWhatsAppNumber(ownerCandidate) || ownerCandidate.includes(OWNER_WHATSAPP_NUMBER)) {
      return {
        hasAccess: true,
        shouldPersist: true,
        shouldClearStorage: false,
        source: 'referrer-whatsapp',
      };
    }
  }

  if (input.storedToken && isOwnerWhatsAppNumber(input.storedToken)) {
    return {
      hasAccess: true,
      shouldPersist: false,
      shouldClearStorage: false,
      source: 'stored',
    };
  }

  return {
    hasAccess: false,
    shouldPersist: false,
    shouldClearStorage: false,
    source: 'none',
  };
}

/**
 * Validates either a raw phone number or a pasted invitation link containing the owner's WhatsApp number.
 */
export function verifyManualWhatsAppInvite(rawInput: string): boolean {
  const trimmed = rawInput.trim();
  if (!trimmed) return false;
  if (isOwnerWhatsAppNumber(trimmed)) return true;

  try {
    const parsed = new URL(trimmed);
    const evalResult = evaluateVaultAccess({
      search: parsed.search,
      hash: parsed.hash,
      referrer: '',
      storedToken: null,
    });
    return evalResult.hasAccess;
  } catch {
    return false;
  }
}

/**
 * Builds the official WhatsApp chat link to the owner's number (4651151163).
 */
export function buildOwnerWhatsAppLink(
  message: string,
  whatsappE164 = OWNER_WHATSAPP_E164
): string {
  const cleanE164 = (whatsappE164 || OWNER_WHATSAPP_E164).replace(/\D/g, '');
  return `https://wa.me/${cleanE164}?text=${encodeURIComponent(message)}`;
}

/**
 * Builds the shareable VIP storefront URL that the owner sends via WhatsApp to unlock The Vault.
 */
export function buildOwnerInviteStoreUrl(origin: string): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  return `${cleanOrigin}/?wa=${OWNER_WHATSAPP_NUMBER}`;
}
