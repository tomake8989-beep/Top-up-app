import { Currency, TimestampLike } from '../types/store';

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const PLAYER_UID_REGEX = /^[a-zA-Z0-9_#-]+$/;
export const TRX_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const ORDER_CODE_REGEX = /^KP-[A-Z0-9]{4,12}$/;

export const LIMITS = {
  displayName: { min: 1, max: 80 },
  playerUid: { min: 4, max: 36 },
  zoneId: { max: 16 },
  label: { min: 1, max: 40 },
  playerNameNote: { max: 48 },
  senderNumber: { max: 32 },
  trxId: { min: 4, max: 48 },
} as const;

export function generateOrderCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const values = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < values.length; i += 1) {
      values[i] = Math.floor(Math.random() * 256);
    }
  }
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[values[i] % chars.length];
  }
  return `KP-${suffix}`;
}

export function formatMoney(amount: number, currency: Currency): string {
  if (currency === Currency.USD) {
    return `$${amount.toFixed(2)}`;
  }
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatTimestamp(ts?: TimestampLike | null): string {
  if (!ts) return 'Just now';
  try {
    const date = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts.seconds * 1000);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Just now';
  }
}

export function validatePlayerUid(uid: string): string | null {
  const cleaned = uid.trim();
  if (cleaned.length < LIMITS.playerUid.min || cleaned.length > LIMITS.playerUid.max) {
    return `Enter a Player UID between ${LIMITS.playerUid.min} and ${LIMITS.playerUid.max} characters.`;
  }
  if (!PLAYER_UID_REGEX.test(cleaned)) {
    return 'Player UID may only contain letters, numbers, underscores, hyphens, or #.';
  }
  return null;
}

export function validateTrxId(trxId: string): string | null {
  const cleaned = trxId.trim();
  if (cleaned.length < LIMITS.trxId.min || cleaned.length > LIMITS.trxId.max) {
    return `Transaction ID must be ${LIMITS.trxId.min}–${LIMITS.trxId.max} characters.`;
  }
  if (!TRX_ID_REGEX.test(cleaned)) {
    return 'Transaction ID may only contain letters, numbers, hyphens, or underscores.';
  }
  return null;
}

export function sanitizeDisplayName(raw?: string | null): string {
  const trimmed = (raw ?? '').trim().slice(0, LIMITS.displayName.max);
  return trimmed.length >= 1 ? trimmed : 'Player';
}
