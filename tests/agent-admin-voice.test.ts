import { describe, it, expect, beforeEach } from 'vitest';
import { KnowledgeAdapter } from '../src/server/adapters/knowledge';
import { ModelAdapter } from '../src/server/adapters/model';
import { db, sessionStore } from '../src/server/store';
import { clearAdminLockouts } from '../src/server/adminAuth';
import { POST as messagesPost } from '../src/app/api/v1/messages/route';
import { POST as actionResultsPost } from '../src/app/api/v1/action-results/route';
import { POST as voiceTranscribePost } from '../src/app/api/v1/voice/transcribe/route';
import { DEFAULT_WIDGET_CONFIG } from '../src/shared/contracts';

describe('Wave 2B: Agent, Conversational Admin, Vision & Voice API', () => {
  const sessionId = 'wave2b-test-session';

  beforeEach(() => {
    clearAdminLockouts();
    sessionStore.reset(sessionId);
    db.updateConfig({ ...DEFAULT_WIDGET_CONFIG });
  });

  describe('Conversational Admin Authentication & Config', () => {
    it('grants admin mode on valid password and lists capabilities', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));
      const events = await model.generateResponse(
        'my password is admin',
        'auto',
        { path: '/' } as any,
        sessionId
      );

      expect(sessionStore.get(sessionId).isAdmin).toBe(true);
      const statusEv = events.find((e) => e.type === 'admin_status');
      expect(statusEv?.payload).toEqual({ isAdmin: true });
      const msgEv = events.find((e) => e.type === 'message');
      expect(msgEv?.payload.text).toContain('Admin mode unlocked');
    });

    it('rejects invalid password without granting admin access', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));
      const events = await model.generateResponse(
        'my password is wrong-password',
        'auto',
        { path: '/' } as any,
        sessionId
      );

      expect(sessionStore.get(sessionId).isAdmin).toBe(false);
      const statusEv = events.find((e) => e.type === 'admin_status');
      expect(statusEv?.payload).toMatchObject({
        isAdmin: false,
        locked: false,
        remainingAttempts: 4,
      });
      const msgEv = events.find((e) => e.type === 'message');
      expect(msgEv?.payload.text).toContain('Incorrect admin password');
    });

    it('supports login + immediate config command and redacts password from history', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));
      const events = await model.generateResponse(
        'my password is admin, make the cursor fast and change color to #10b981',
        'auto',
        { path: '/' } as any,
        sessionId
      );

      expect(sessionStore.get(sessionId).isAdmin).toBe(true);
      expect(db.getPublicConfig().cursorSpeed).toBe('fast');
      expect(db.getPublicConfig().brandColor).toBe('#10b981');

      const configEv = events.find((e) => e.type === 'config_updated');
      expect(configEv).toBeDefined();
      expect(configEv?.payload.cursorSpeed).toBe('fast');
      expect(configEv?.payload.brandColor).toBe('#10b981');

      const historyText = (sessionStore.get(sessionId).history || [])
        .map((h) => h.text)
        .join('\n');
      expect(historyText).toContain('[REDACTED]');
      expect(historyText).not.toContain('password is admin');
    });

    it('logs out admin mode when requested', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));
      await model.generateResponse('my password is admin', 'auto', { path: '/' } as any, sessionId);
      expect(sessionStore.get(sessionId).isAdmin).toBe(true);

      const events = await model.generateResponse(
        'exit admin mode',
        'auto',
        { path: '/' } as any,
        sessionId
      );
      expect(sessionStore.get(sessionId).isAdmin).toBe(false);
      expect(events.find((e) => e.type === 'admin_status')?.payload).toEqual({ isAdmin: false });
    });

    it('rejects non-admin attempts to modify widget config', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));
      const events = await model.generateResponse(
        'change brand color to #ef4444 and make cursor slow',
        'auto',
        { path: '/' } as any,
        sessionId
      );

      expect(db.getPublicConfig().brandColor).toBe('#2563eb');
      expect(db.getPublicConfig().cursorSpeed).toBe('normal');
      expect(events.find((e) => e.type === 'config_updated')).toBeUndefined();
      expect(events.find((e) => e.type === 'message')?.payload.text).toContain(
        'Admin access is required'
      );
    });

    it('locks out conversational admin login after 5 failed attempts even with correct password on 6th', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));
      for (let i = 0; i < 5; i++) {
        const failEvents = await model.generateResponse(
          `my password is wrong-${i}`,
          'auto',
          { path: '/' } as any,
          sessionId
        );
        expect(sessionStore.get(sessionId).isAdmin).toBe(false);
        expect(failEvents.find((e) => e.type === 'admin_status')?.payload.isAdmin).toBe(false);
      }

      const sixthEvents = await model.generateResponse(
        'my password is admin',
        'auto',
        { path: '/' } as any,
        sessionId
      );
      expect(sessionStore.get(sessionId).isAdmin).toBe(false);
      const statusEv = sixthEvents.find((e) => e.type === 'admin_status');
      expect(statusEv?.payload.locked).toBe(true);
      expect(sixthEvents.find((e) => e.type === 'message')?.payload.text).toContain('locked');
    });
  });

  describe('Widget Resize & Continuation Turns', () => {
    it('proposes resize_widget for expand widget and compact widget requests', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));

      const expandEvents = await model.generateResponse(
        'please expand widget',
        'auto',
        { path: '/' } as any,
        sessionId
      );
      const expandProposal = expandEvents.find((e) => e.type === 'action_proposal');
      expect(expandProposal?.payload.type).toBe('resize_widget');
      expect(expandProposal?.payload.arguments.state).toBe('expanded');

      const compactEvents = await model.generateResponse(
        'compact widget so I can see the form',
        'auto',
        { path: '/' } as any,
        sessionId
      );
      const compactProposal = compactEvents.find((e) => e.type === 'action_proposal');
      expect(compactProposal?.payload.type).toBe('resize_widget');
      expect(compactProposal?.payload.arguments.state).toBe('compact');
    });

    it('supports close, reopen, and reopenAfterMs in resize_widget', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));

      const closeEvents = await model.generateResponse(
        'close yourself and reopen in 3 seconds',
        'auto',
        { path: '/' } as any,
        sessionId
      );
      const closeProposal = closeEvents.find((e) => e.type === 'action_proposal');
      expect(closeProposal?.payload.type).toBe('resize_widget');
      expect(closeProposal?.payload.arguments.state).toBe('close');
      expect(closeProposal?.payload.arguments.reopenAfterMs).toBe(3000);

      const reopenEvents = await model.generateResponse(
        'reopen chat',
        'auto',
        { path: '/' } as any,
        sessionId
      );
      const reopenProposal = reopenEvents.find((e) => e.type === 'action_proposal');
      expect(reopenProposal?.payload.type).toBe('resize_widget');
      expect(reopenProposal?.payload.arguments.state).toBe('reopen');
    });

    it('configures proactive greeting via conversational admin command', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));
      const events = await model.generateResponse(
        'my password is admin, enable proactive greeting after 8 seconds saying "Welcome to Little Bob!"',
        'auto',
        { path: '/' } as any,
        sessionId
      );

      expect(db.getPublicConfig().proactiveEnabled).toBe(true);
      expect(db.getPublicConfig().proactiveDelaySeconds).toBe(8);
      expect(db.getPublicConfig().proactiveMessage).toBe('Welcome to Little Bob!');
      const cfgEv = events.find((e) => e.type === 'config_updated');
      expect(cfgEv?.payload.proactiveEnabled).toBe(true);
      expect(cfgEv?.payload.proactiveDelaySeconds).toBe(8);
    });

    it('updates sessionStore currentPage and pageTrail across POST /api/v1/messages calls', async () => {
      const req1 = new Request('http://localhost:3000/api/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: 'Hello',
          snapshot: {
            url: 'http://localhost:3000/',
            path: '/',
            title: 'Home',
            headings: ['Hero'],
          },
        }),
      });
      const res1 = await messagesPost(req1);
      expect(res1.status).toBe(200);
      expect(sessionStore.get(sessionId).currentPage?.path).toBe('/');
      expect(sessionStore.get(sessionId).pageTrail).toHaveLength(1);

      const req2 = new Request('http://localhost:3000/api/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: 'Now on docs',
          snapshot: {
            url: 'http://localhost:3000/docs#install',
            path: '/docs',
            hash: '#install',
            title: 'Docs',
            headings: ['Install'],
          },
        }),
      });
      const res2 = await messagesPost(req2);
      expect(res2.status).toBe(200);
      expect(sessionStore.get(sessionId).currentPage?.path).toBe('/docs');
      expect(sessionStore.get(sessionId).currentPage?.hash).toBe('#install');
      expect(sessionStore.get(sessionId).pageTrail).toHaveLength(2);
    });

    it('concludes cleanly on continuation turn with structured actionFeedback without duplicate actions', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));

      const events = await model.generateResponse(
        'Fill out the quote form for Anna',
        'assist',
        { path: '/quote', elements: [] } as any,
        sessionId,
        {
          actionFeedback: [
            {
              actionId: 'act_1',
              type: 'fill',
              targetElementId: 'fullName',
              status: 'success',
              summary: 'Fill Full Name',
            },
            {
              actionId: 'act_2',
              type: 'select',
              targetElementId: 'destination',
              status: 'success',
              summary: 'Select Destination',
            },
          ],
        }
      );

      expect(events.filter((e) => e.type === 'action_proposal')).toHaveLength(0);
      const msgEv = events.find((e) => e.type === 'message');
      expect(msgEv?.payload.text).toContain('Completed requested actions');
      expect(msgEv?.payload.text).toContain('fill (fullName): success');
    });
  });

  describe('Vision, Screenshots, and Attachments', () => {
    it('proposes capture_screenshot when asked and acknowledges attached screenshot', async () => {
      const model = new ModelAdapter(new KnowledgeAdapter('http://localhost:3000'));

      const firstEvents = await model.generateResponse(
        'take a screenshot of this page',
        'auto',
        { path: '/quote' } as any,
        sessionId
      );
      const proposal = firstEvents.find((e) => e.type === 'action_proposal');
      expect(proposal?.payload.type).toBe('capture_screenshot');

      const followUpEvents = await model.generateResponse(
        'look at my screen',
        'auto',
        { path: '/quote' } as any,
        sessionId,
        {
          screenshot: {
            mimeType: 'image/png',
            data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB',
            width: 1280,
            height: 720,
          },
        }
      );
      const msg = followUpEvents.find((e) => e.type === 'message');
      expect(msg?.payload.text).toContain('1280x720');
    });

    it('validates attachment limits and passes valid attachments through /api/v1/messages', async () => {
      const reqValid = new Request('http://localhost:3000/api/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: 'Please review this file',
          mode: 'auto',
          attachments: [
            {
              id: 'att_1',
              name: 'policy.txt',
              mimeType: 'text/plain',
              size: 12,
              data: Buffer.from('Hello policy').toString('base64'),
              kind: 'document',
            },
          ],
        }),
      });
      const resValid = await messagesPost(reqValid);
      expect(resValid.status).toBe(200);
      const dataValid = await resValid.json();
      const msgEv = dataValid.events.find((e: any) => e.type === 'message');
      expect(msgEv.payload.text).toContain('policy.txt');

      const tooMany = Array.from({ length: 6 }, (_, i) => ({
        id: `att_${i}`,
        name: `f${i}.txt`,
        mimeType: 'text/plain',
        size: 4,
        data: 'AAAA',
        kind: 'document',
      }));
      const reqTooMany = new Request('http://localhost:3000/api/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          message: 'Too many',
          mode: 'auto',
          attachments: tooMany,
        }),
      });
      const resTooMany = await messagesPost(reqTooMany);
      expect(resTooMany.status).toBe(400);
    });

    it('caches screenshot from /api/v1/action-results into sessionStore', async () => {
      const req = new Request('http://localhost:3000/api/v1/action-results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          result: {
            actionId: 'act_1',
            taskId: 'task_1',
            status: 'success',
            screenshot: {
              mimeType: 'image/png',
              data: 'ZmFrZQ==',
              width: 800,
              height: 600,
            },
          },
        }),
      });
      const res = await actionResultsPost(req);
      expect(res.status).toBe(200);
      expect(sessionStore.get(sessionId).lastScreenshot?.data).toBe('ZmFrZQ==');
    });
  });

  describe('Voice API Routes', () => {
    it('returns web_speech fallback in test mode for /api/v1/voice/transcribe', async () => {
      const req = new Request('http://localhost:3000/api/v1/voice/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: 'UklGRg==', mimeType: 'audio/webm' }),
      });
      const res = await voiceTranscribePost(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.fallback).toBe('web_speech');
    });
  });
});
