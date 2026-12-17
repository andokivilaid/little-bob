import crypto from 'crypto';
import { db, sessionStore } from './store';

const SCRYPT_KEYLEN = 64;

export const ADMIN_MAX_FAILED_ATTEMPTS = 5;
export const ADMIN_LOCKOUT_MS = 5 * 60 * 1000;
export const ADMIN_SESSION_TTL_MS = 30 * 60 * 1000;

export interface AdminLockoutStatus {
  locked: boolean;
  retryAfterSeconds: number;
  remainingAttempts: number;
}

export interface EffectiveAdminStatus {
  isAdmin: boolean;
  expired: boolean;
  adminSince?: string;
  expiresAt?: string;
}

const loginAttempts = new Map<string, { failures: number; lockedUntil?: number }>();

export function checkAdminLockout(key: string): AdminLockoutStatus {
  const entry = loginAttempts.get(key);
  if (!entry) {
    return { locked: false, retryAfterSeconds: 0, remainingAttempts: ADMIN_MAX_FAILED_ATTEMPTS };
  }

  const now = Date.now();
  if (entry.lockedUntil !== undefined) {
    if (now >= entry.lockedUntil) {
      loginAttempts.delete(key);
      return { locked: false, retryAfterSeconds: 0, remainingAttempts: ADMIN_MAX_FAILED_ATTEMPTS };
    }
    return {
      locked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000)),
      remainingAttempts: 0,
    };
  }

  return {
    locked: false,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, ADMIN_MAX_FAILED_ATTEMPTS - entry.failures),
  };
}

export function recordAdminLoginFailure(key: string): AdminLockoutStatus {
  const currentStatus = checkAdminLockout(key);
  if (currentStatus.locked) {
    return currentStatus;
  }

  const entry = loginAttempts.get(key) ?? { failures: 0 };
  const failures = entry.failures + 1;

  if (failures >= ADMIN_MAX_FAILED_ATTEMPTS) {
    const lockedUntil = Date.now() + ADMIN_LOCKOUT_MS;
    loginAttempts.set(key, { failures, lockedUntil });
    return {
      locked: true,
      retryAfterSeconds: Math.ceil(ADMIN_LOCKOUT_MS / 1000),
      remainingAttempts: 0,
    };
  }

  loginAttempts.set(key, { failures });
  return {
    locked: false,
    retryAfterSeconds: 0,
    remainingAttempts: Math.max(0, ADMIN_MAX_FAILED_ATTEMPTS - failures),
  };
}

export function resetAdminLockout(key: string): void {
  loginAttempts.delete(key);
}

export function clearAdminLockouts(): void {
  loginAttempts.clear();
}

export function getEffectiveAdminStatus(sessionId: string): EffectiveAdminStatus {
  if (!sessionId) {
    return { isAdmin: false, expired: false };
  }
  const session = sessionStore.get(sessionId);
  if (!session.isAdmin) {
    return { isAdmin: false, expired: false };
  }

  const lastActiveMs = Date.parse(session.adminLastActiveAt || session.adminSince || '');
  const nowMs = Date.now();
  if (Number.isFinite(lastActiveMs) && nowMs - lastActiveMs > ADMIN_SESSION_TTL_MS) {
    sessionStore.update(sessionId, {
      isAdmin: false,
      adminSince: undefined,
      adminLastActiveAt: undefined,
    });
    return { isAdmin: false, expired: true };
  }

  const nowIso = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + ADMIN_SESSION_TTL_MS).toISOString();
  sessionStore.update(sessionId, { adminLastActiveAt: nowIso });
  return {
    isAdmin: true,
    expired: false,
    adminSince: session.adminSince,
    expiresAt,
  };
}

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
