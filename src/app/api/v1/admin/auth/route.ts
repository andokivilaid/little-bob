import { NextResponse } from 'next/server';
import { sessionStore } from '@/server/store';
import {
  ADMIN_SESSION_TTL_MS,
  checkAdminLockout,
  getEffectiveAdminStatus,
  recordAdminLoginFailure,
  resetAdminLockout,
  setAdminPassword,
  verifyAdminPassword,
} from '@/server/adminAuth';

interface AdminAuthBody {
  action?: 'login' | 'logout' | 'change_password' | 'status';
  sessionId?: string;
  password?: string;
  newPassword?: string;
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as AdminAuthBody | null;
  if (!body || typeof body !== 'object' || !body.action) {
    return NextResponse.json(
      { authenticated: false, error: 'Missing action' },
      { status: 400 }
    );
  }

  const { action, sessionId, password, newPassword } = body;
  const lockoutKey =
    (typeof sessionId === 'string' && sessionId) ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'global';

  if (action === 'status') {
    const status = sessionId
      ? getEffectiveAdminStatus(sessionId)
      : { isAdmin: false, expired: false, adminSince: undefined, expiresAt: undefined };
    return NextResponse.json({
      authenticated: status.isAdmin,
      expired: status.expired,
      adminSince: status.adminSince,
      expiresAt: status.expiresAt,
      lockout: checkAdminLockout(lockoutKey),
    });
  }

  if (!sessionId || typeof sessionId !== 'string') {
    return NextResponse.json(
      { authenticated: false, error: 'Missing sessionId' },
      { status: 400 }
    );
  }

  if (action === 'login') {
    const preLockout = checkAdminLockout(lockoutKey);
    if (preLockout.locked) {
      return NextResponse.json(
        {
          authenticated: false,
          locked: true,
          retryAfterSeconds: preLockout.retryAfterSeconds,
          remainingAttempts: 0,
          error: `Too many failed attempts. Locked for ${preLockout.retryAfterSeconds}s.`,
        },
        { status: 429 }
      );
    }

    if (!password || !verifyAdminPassword(password)) {
      const failureStatus = recordAdminLoginFailure(lockoutKey);
      if (failureStatus.locked) {
        return NextResponse.json(
          {
            authenticated: false,
            locked: true,
            retryAfterSeconds: failureStatus.retryAfterSeconds,
            remainingAttempts: 0,
            error: `Too many failed attempts. Locked for ${failureStatus.retryAfterSeconds}s.`,
          },
          { status: 429 }
        );
      }
      return NextResponse.json(
        {
          authenticated: false,
          locked: false,
          remainingAttempts: failureStatus.remainingAttempts,
          error: `Invalid admin password. ${failureStatus.remainingAttempts} attempt(s) remaining.`,
        },
        { status: 401 }
      );
    }

    resetAdminLockout(lockoutKey);
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const expiresAt = new Date(nowMs + ADMIN_SESSION_TTL_MS).toISOString();
    sessionStore.update(sessionId, {
      isAdmin: true,
      adminSince: now,
      adminLastActiveAt: now,
    });
    return NextResponse.json({ authenticated: true, adminSince: now, expiresAt });
  }

  if (action === 'logout') {
    sessionStore.update(sessionId, {
      isAdmin: false,
      adminSince: undefined,
      adminLastActiveAt: undefined,
    });
    return NextResponse.json({ authenticated: false });
  }

  if (action === 'change_password') {
    const status = getEffectiveAdminStatus(sessionId);
    let authorized = status.isAdmin;

    if (!authorized && password) {
      const preLockout = checkAdminLockout(lockoutKey);
      if (preLockout.locked) {
        return NextResponse.json(
          {
            authenticated: false,
            locked: true,
            retryAfterSeconds: preLockout.retryAfterSeconds,
            remainingAttempts: 0,
            error: `Too many failed attempts. Locked for ${preLockout.retryAfterSeconds}s.`,
          },
          { status: 429 }
        );
      }
      if (verifyAdminPassword(password)) {
        resetAdminLockout(lockoutKey);
        authorized = true;
      } else {
        const failureStatus = recordAdminLoginFailure(lockoutKey);
        if (failureStatus.locked) {
          return NextResponse.json(
            {
              authenticated: false,
              locked: true,
              retryAfterSeconds: failureStatus.retryAfterSeconds,
              remainingAttempts: 0,
              error: `Too many failed attempts. Locked for ${failureStatus.retryAfterSeconds}s.`,
            },
            { status: 429 }
          );
        }
        return NextResponse.json(
          {
            authenticated: false,
            locked: false,
            remainingAttempts: failureStatus.remainingAttempts,
            error: `Invalid admin password. ${failureStatus.remainingAttempts} attempt(s) remaining.`,
          },
          { status: 401 }
        );
      }
    }

    if (!authorized) {
      return NextResponse.json(
        { authenticated: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }

    if (typeof newPassword !== 'string' || newPassword.trim().length === 0) {
      return NextResponse.json(
        { authenticated: status.isAdmin, error: 'newPassword must be non-empty' },
        { status: 400 }
      );
    }
    setAdminPassword(newPassword);
    return NextResponse.json({ authenticated: status.isAdmin });
  }

  return NextResponse.json(
    { authenticated: false, error: 'Unsupported action' },
    { status: 400 }
  );
}
