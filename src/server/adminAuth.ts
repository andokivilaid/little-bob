import crypto from 'crypto';
import { db } from './store';

const SCRYPT_KEYLEN = 64;

function hashPasswordWithSalt(password: string, salt: string): Buffer {
  return crypto.scryptSync(password, salt, SCRYPT_KEYLEN);
}

/**
 * Verify a candidate admin password against the stored scrypt hash or
 * fallback `ADMIN_PASSWORD` env var (default `'admin'`).
 */
export function verifyAdminPassword(candidate: string): boolean {
  if (typeof candidate !== 'string' || candidate.length === 0) {
    return false;
  }

  const storedHash = db.getAdminPasswordHash();
  if (storedHash) {
    const parts = storedHash.split(':');
    if (parts.length !== 2) return false;
    const [salt, expectedHex] = parts;
    if (!salt || !expectedHex) return false;

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const candidateBuf = hashPasswordWithSalt(candidate, salt);
    if (expectedBuf.length !== candidateBuf.length) return false;
    return crypto.timingSafeEqual(candidateBuf, expectedBuf);
  }

  const fallback = process.env.ADMIN_PASSWORD || 'admin';
  const candidateDigest = crypto.createHash('sha256').update(candidate).digest();
  const fallbackDigest = crypto.createHash('sha256').update(fallback).digest();
  return crypto.timingSafeEqual(candidateDigest, fallbackDigest);
}

/**
 * Hash and persist a new admin password using a random salt and scrypt.
 */
export function setAdminPassword(newPassword: string): void {
  if (typeof newPassword !== 'string' || newPassword.length === 0) {
    throw new Error('Admin password cannot be empty');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = hashPasswordWithSalt(newPassword, salt);
  db.setAdminPasswordHash(`${salt}:${derived.toString('hex')}`);
}

export type AdminAuthIntent =
  | { action: 'login'; password: string; strippedMessage: string }
  | { action: 'logout' };

const LOGOUT_PATTERNS = [
  /\b(?:exit|leave|quit|stop|disable|logout|log\s*out|sign\s*out(?:\s+of)?)\s+admin(?:\s+mode)?\b/i,
  /\badmin\s+(?:logout|log\s*out|exit)\b/i,
];

const LOGIN_PATTERNS = [
  /\bmy\s+(?:admin\s+)?password\s+is\s+(?:"([^"]+)"|'([^']+)'|(\S+))/i,
  /\badmin\s+password\s*(?::|is|=)\s*(?:"([^"]+)"|'([^']+)'|(\S+))/i,
  /\bunlock\s+admin\s+(?:mode\s+)?with\s+(?:password\s+)?(?:"([^"]+)"|'([^']+)'|(\S+))/i,
  /\blog\s*in\s+(?:as\s+)?admin\s+(?:with\s+)?(?:password\s+)?(?:"([^"]+)"|'([^']+)'|(\S+))/i,
];

/**
 * Detect natural-language admin login/logout commands in a user message
 * and redact any extracted password from the returned `strippedMessage`.
 */
export function detectAdminAuthIntent(message: string): AdminAuthIntent | null {
  if (!message || typeof message !== 'string') return null;

  for (const pattern of LOGOUT_PATTERNS) {
    if (pattern.test(message)) {
      return { action: 'logout' };
    }
  }

  for (const pattern of LOGIN_PATTERNS) {
    const match = pattern.exec(message);
    if (!match) continue;
    const rawPassword = match[1] ?? match[2] ?? match[3];
    if (!rawPassword) continue;

    // Strip a trailing sentence period only when unquoted
    const password =
      match[1] || match[2]
        ? rawPassword
        : rawPassword.replace(/\.+$/, '');

    if (!password) continue;

    const strippedMessage = message.replace(password, '[REDACTED]');
    return {
      action: 'login',
      password,
      strippedMessage,
    };
  }

  return null;
}
