// auth/token-hash.ts
import { createHash } from 'crypto';

/**
 * SHA-256 of a bearer secret (refresh token, invite token). Only the hash is
 * stored, so a DB leak can't be replayed as a working token. A fast hash is
 * enough here: these tokens are long and random, not user-chosen passwords.
 */
export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}
