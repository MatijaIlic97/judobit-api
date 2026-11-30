// auth/setup-token.ts
import { randomBytes } from 'crypto';
import { hashToken } from './token-hash.js';

/** How long an invite link stays valid after the admin generates it. */
export const SETUP_TOKEN_TTL_DAYS = 7;

/**
 * A fresh one-time invite: `token` goes to the admin (once), `hash` and
 * `expiresAt` go to the DB.
 */
export function createSetupToken() {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    hash: hashToken(token),
    expiresAt: new Date(
      Date.now() + SETUP_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    ),
  };
}
