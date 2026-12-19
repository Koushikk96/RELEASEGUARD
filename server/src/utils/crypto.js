import crypto from 'crypto';
import { env } from '../config/env.js';

/**
 * Generates an irreversible HMAC-SHA256 fingerprint of a secret value.
 * Plaintext secrets are never persisted or returned from the API.
 */
export function fingerprintSecret(value) {
  return crypto
    .createHmac('sha256', env.SECRET_HASH_KEY)
    .update(String(value), 'utf8')
    .digest('hex');
}

/**
 * Constant-time comparison of two hex fingerprints.
 */
export function compareFingerprints(fpA, fpB) {
  if (!fpA || !fpB || typeof fpA !== 'string' || typeof fpB !== 'string') {
    return false;
  }
  const bufA = Buffer.from(fpA, 'hex');
  const bufB = Buffer.from(fpB, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export const SECRET_MASK = '••••••••';
