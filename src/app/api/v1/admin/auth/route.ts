import { NextResponse } from 'next/server';
import { sessionStore } from '@/server/store';
import { setAdminPassword, verifyAdminPassword } from '@/server/adminAuth';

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

  if (action === 'status') {
    const isAdmin = sessionId ? !!sessionStore.get(sessionId).isAdmin : false;
    return NextResponse.json({ authenticated: isAdmin });
  }

  if (!sessionId || typeof sessionId !== 'string') {
    return NextResponse.json(
      { authenticated: false, error: 'Missing sessionId' },
      { status: 400 }
    );
  }

  if (action === 'login') {
    if (!password || !verifyAdminPassword(password)) {
      return NextResponse.json(
        { authenticated: false, error: 'Invalid admin password' },
        { status: 401 }
      );
    }
    sessionStore.update(sessionId, {
      isAdmin: true,
      adminSince: new Date().toISOString(),
    });
    return NextResponse.json({ authenticated: true });
  }

  if (action === 'logout') {
    sessionStore.update(sessionId, {
      isAdmin: false,
      adminSince: undefined,
    });
    return NextResponse.json({ authenticated: false });
  }

  if (action === 'change_password') {
    const session = sessionStore.get(sessionId);
    const hasValidCurrent = password ? verifyAdminPassword(password) : false;
    if (!session.isAdmin && !hasValidCurrent) {
      return NextResponse.json(
        { authenticated: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    if (typeof newPassword !== 'string' || newPassword.trim().length === 0) {
      return NextResponse.json(
        { authenticated: !!session.isAdmin, error: 'newPassword must be non-empty' },
        { status: 400 }
      );
    }
    setAdminPassword(newPassword);
    return NextResponse.json({ authenticated: !!session.isAdmin });
  }

  return NextResponse.json(
    { authenticated: false, error: 'Unsupported action' },
    { status: 400 }
  );
}
