import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  ActionProposalSchema,
  StreamEventSchema,
  WidgetConfigSchema,
  ActionFeedbackItemSchema,
  PageSnapshotSchema,
} from '../src/shared/contracts';
import { POST as sessionsPOST } from '../src/app/api/v1/sessions/route';
import { db, sessionStore } from '../src/server/store';
import {
  ADMIN_MAX_FAILED_ATTEMPTS,
  ADMIN_LOCKOUT_MS,
  ADMIN_SESSION_TTL_MS,
  checkAdminLockout,
  recordAdminLoginFailure,
  resetAdminLockout,
  clearAdminLockouts,
  getEffectiveAdminStatus,
} from '../src/server/adminAuth';
import { POST as adminAuthPOST } from '../src/app/api/v1/admin/auth/route';

describe('Wave 1 contracts, store sanitization, lockout & idle expiry', () => {
  beforeEach(() => {
    clearAdminLockouts();
    vi.useRealTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('supports resize_widget, ActionFeedbackItemSchema, and strips removed voice/audio fields', () => {
    const proposal = ActionProposalSchema.parse({
      actionId: 'a1',
      taskId: 't1',
      documentId: 'd1',
      navigationId: 'n1',
      expectedRevision: 1,
      type: 'resize_widget',
      arguments: { width: 420, height: 600 },
      expectedOutcome: 'Resize widget',
      summary: 'Resize widget',
    });
    expect(proposal.type).toBe('resize_widget');

    const badEvent = StreamEventSchema.safeParse({
      id: 'e1',
      type: 'audio_ready',
      payload: {},
    });
    expect(badEvent.success).toBe(false);

    const parsedCfg = WidgetConfigSchema.parse({
      voiceEnabled: false,
      autoSpeak: true,
      voiceRate: 1.5,
      voiceName: 'Alex',
    });
    expect(parsedCfg.voiceEnabled).toBe(false);
    expect('autoSpeak' in parsedCfg).toBe(false);
    expect('voiceRate' in parsedCfg).toBe(false);
    expect('voiceName' in parsedCfg).toBe(false);

    const fb = ActionFeedbackItemSchema.parse({
      actionId: 'a1',
      type: 'fill',
      targetElementId: 'el_1',
      status: 'success',
      summary: 'Filled email',
    });
    expect(fb.status).toBe('success');
  });

  it('sanitizes legacy config keys in store and clears adminLastActiveAt on reset', () => {
    db.updateConfig({
      brandColor: '#059669',
      autoSpeak: true,
      voiceRate: 2,
      voiceName: 'Samantha',
    } as Record<string, unknown>);

    const pub = db.getPublicConfig() as Record<string, unknown>;
    expect(pub.brandColor).toBe('#059669');
    expect('autoSpeak' in pub).toBe(false);
    expect('voiceRate' in pub).toBe(false);
    expect('voiceName' in pub).toBe(false);

    const sid = 'sess_store_reset';
    sessionStore.update(sid, {
      isAdmin: true,
      adminSince: '2026-12-17T10:00:00.000Z',
      adminLastActiveAt: '2026-12-17T10:05:00.000Z',
    });
    sessionStore.reset(sid);
    const resetSession = sessionStore.get(sid);
    expect(resetSession.isAdmin).toBe(false);
    expect(resetSession.adminLastActiveAt).toBeUndefined();
  });

  it('locks out after 5 failed attempts and auto-clears after ADMIN_LOCKOUT_MS', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T12:00:00.000Z'));

    const key = 'sess_lockout_unit';
    for (let i = 1; i < ADMIN_MAX_FAILED_ATTEMPTS; i++) {
      const res = recordAdminLoginFailure(key);
      expect(res.locked).toBe(false);
      expect(res.remainingAttempts).toBe(ADMIN_MAX_FAILED_ATTEMPTS - i);
    }

    const lockedRes = recordAdminLoginFailure(key);
    expect(lockedRes.locked).toBe(true);
    expect(lockedRes.remainingAttempts).toBe(0);
    expect(lockedRes.retryAfterSeconds).toBe(Math.ceil(ADMIN_LOCKOUT_MS / 1000));

    // Advance past lockout window
    vi.advanceTimersByTime(ADMIN_LOCKOUT_MS + 1000);
    const afterExpiry = checkAdminLockout(key);
    expect(afterExpiry.locked).toBe(false);
    expect(afterExpiry.remainingAttempts).toBe(ADMIN_MAX_FAILED_ATTEMPTS);

    resetAdminLockout(key);
  });

  it('expires idle admin session after ADMIN_SESSION_TTL_MS and refreshes active sessions', () => {
    vi.useFakeTimers();
    const start = new Date('2026-12-17T12:00:00.000Z');
    vi.setSystemTime(start);

    const sid = 'sess_ttl_test';
    sessionStore.reset(sid);
    expect(getEffectiveAdminStatus(sid)).toEqual({ isAdmin: false, expired: false });

    sessionStore.update(sid, {
      isAdmin: true,
      adminSince: start.toISOString(),
      adminLastActiveAt: start.toISOString(),
    });

    // Advance 10 minutes (within 30m TTL) -> still active and refreshed
    vi.advanceTimersByTime(10 * 60 * 1000);
    const active = getEffectiveAdminStatus(sid);
    expect(active.isAdmin).toBe(true);
    expect(active.expired).toBe(false);
    expect(active.expiresAt).toBeDefined();

    // Advance 31 minutes without activity -> expired
    vi.advanceTimersByTime(ADMIN_SESSION_TTL_MS + 60 * 1000);
    const expired = getEffectiveAdminStatus(sid);
    expect(expired.isAdmin).toBe(false);
    expect(expired.expired).toBe(true);
    expect(sessionStore.get(sid).isAdmin).toBe(false);
  });

  it('enforces lockout (429) and session lifecycle in POST /api/v1/admin/auth', async () => {
    const sid = 'sess_auth_route_lockout';
    sessionStore.reset(sid);

    for (let i = 1; i <= 4; i++) {
      const res = await adminAuthPOST(
        new Request('http://localhost/api/v1/admin/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'login', sessionId: sid, password: 'wrong' }),
        })
      );
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.authenticated).toBe(false);
      expect(data.locked).toBe(false);
      expect(data.remainingAttempts).toBe(5 - i);
    }

    // 5th failed attempt triggers 429 lockout
    const res5 = await adminAuthPOST(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', sessionId: sid, password: 'wrong' }),
      })
    );
    expect(res5.status).toBe(429);
    const data5 = await res5.json();
    expect(data5.locked).toBe(true);
    expect(data5.remainingAttempts).toBe(0);

    // Even correct password is blocked while locked
    const resLocked = await adminAuthPOST(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', sessionId: sid, password: 'admin' }),
      })
    );
    expect(resLocked.status).toBe(429);

    // After lockout clears, login succeeds and status/logout work
    clearAdminLockouts();
    const okRes = await adminAuthPOST(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', sessionId: sid, password: 'admin' }),
      })
    );
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.authenticated).toBe(true);
    expect(okData.expiresAt).toBeDefined();

    const statusRes = await adminAuthPOST(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', sessionId: sid }),
      })
    );
    const statusData = await statusRes.json();
    expect(statusData.authenticated).toBe(true);
    expect(statusData.expired).toBe(false);

    const logoutRes = await adminAuthPOST(
      new Request('http://localhost/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout', sessionId: sid }),
      })
    );
    const logoutData = await logoutRes.json();
    expect(logoutData.authenticated).toBe(false);
    expect(sessionStore.get(sid).adminLastActiveAt).toBeUndefined();
  });

  it('validates proactive config defaults, PageSnapshot hash/sectionAnchors, and POST /api/v1/sessions pageContext + pageTrail', async () => {
    const cfg = WidgetConfigSchema.parse({});
    expect(cfg.proactiveEnabled).toBe(false);
    expect(cfg.proactiveDelaySeconds).toBe(5);
    expect(cfg.proactiveMessage).toBe('Hi! Need help exploring this page or filling out a form?');
    expect(cfg.proactiveMode).toBe('teaser');
    expect(cfg.proactiveOncePerSession).toBe(true);

    expect(
      WidgetConfigSchema.safeParse({ proactiveDelaySeconds: 0 }).success
    ).toBe(false);
    expect(
      WidgetConfigSchema.safeParse({ proactiveDelaySeconds: 121 }).success
    ).toBe(false);
    expect(
      WidgetConfigSchema.safeParse({ proactiveMode: 'invalid' }).success
    ).toBe(false);

    const snap = PageSnapshotSchema.parse({
      schemaVersion: 1,
      documentId: 'doc_1',
      navigationId: 'nav_1',
      revision: 1,
      url: 'http://localhost:3000/#sandbox',
      origin: 'http://localhost:3000',
      path: '/',
      title: 'Home',
      language: 'en',
      viewport: { width: 1440, height: 900 },
      scroll: { x: 0, y: 0 },
      activeDialog: false,
      headings: ['Request a deployment'],
      mainText: 'Hello',
      coverage: { truncated: false, unreadableFrames: 0, unsupportedControls: 0 },
      elements: [],
      forms: [],
      hash: '#sandbox',
      sectionAnchors: [{ id: 'sandbox', text: 'Live form', hash: '#sandbox' }],
    });
    expect(snap.hash).toBe('#sandbox');
    expect(snap.sectionAnchors).toHaveLength(1);

    const sid = 'sess_page_trail_test';
    sessionStore.reset(sid);

    const res1 = await sessionsPOST(
      new Request('http://localhost/api/v1/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sid,
          pageContext: {
            url: 'http://localhost:3000/',
            path: '/',
            hash: '',
            title: 'Home',
            headings: ['Hero'],
          },
        }),
      })
    );
    expect(res1.status).toBe(200);
    const data1 = await res1.json();
    expect(data1.currentPage.url).toBe('http://localhost:3000/');
    expect(sessionStore.get(sid).pageTrail).toHaveLength(1);

    // Same URL again should not duplicate trail entry
    await sessionsPOST(
      new Request('http://localhost/api/v1/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sid,
          pageContext: {
            url: 'http://localhost:3000/',
            path: '/',
            hash: '',
            title: 'Home',
            headings: ['Hero'],
          },
        }),
      })
    );
    expect(sessionStore.get(sid).pageTrail).toHaveLength(1);

    // New URL appends to trail
    const res2 = await sessionsPOST(
      new Request('http://localhost/api/v1/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sid,
          pageContext: {
            url: 'http://localhost:3000/embed-demo.html',
            path: '/embed-demo.html',
            hash: '#contact',
            title: 'Static Demo',
            headings: ['Contact'],
          },
        }),
      })
    );
    const data2 = await res2.json();
    expect(data2.currentPage.path).toBe('/embed-demo.html');
    expect(sessionStore.get(sid).pageTrail).toHaveLength(2);
    expect(sessionStore.get(sid).pageTrail?.[1].hash).toBe('#contact');
  });
});
