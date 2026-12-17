'use client';

import { useEffect, useState } from 'react';

/**
 * Tracks whether the current widget session is unlocked as admin.
 * Starts as `false` for a stable server render, checks the session status
 * after mount, and follows `website-agent:admin-change` events from the widget.
 */
export function useIsAdmin(): boolean {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;

    const check = () => {
      const sessionId = sessionStorage.getItem('agent_session_id');
      if (!sessionId) return;
      fetch('/api/v1/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status', sessionId }),
      })
        .then((res) => res.json())
        .then((body: { authenticated?: boolean }) => {
          if (active) setIsAdmin(!!body.authenticated);
        })
        .catch(() => {});
    };

    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ isAdmin?: boolean }>).detail;
      setIsAdmin(!!detail?.isAdmin);
    };

    check();
    window.addEventListener('website-agent:admin-change', onChange);
    return () => {
      active = false;
      window.removeEventListener('website-agent:admin-change', onChange);
    };
  }, []);

  return isAdmin;
}
