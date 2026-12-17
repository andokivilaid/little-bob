/**
 * Small helpers that talk to the embedded widget (`window.WebsiteAgent`).
 * The widget script loads with `defer`, so every call checks that it exists.
 */

type WebsiteAgentApi = {
  open: () => void;
  close?: () => void;
  sendMessage: (text: string) => void;
  setIdentityEpoch?: (epoch: number) => void;
};

function getAgent(): WebsiteAgentApi | undefined {
  if (typeof window === 'undefined') return undefined;
  return (window as unknown as { WebsiteAgent?: WebsiteAgentApi }).WebsiteAgent;
}

/** Opens the widget panel. Returns false when the widget is not loaded yet. */
export function openWidget(): boolean {
  const agent = getAgent();
  if (!agent) return false;
  agent.open();
  return true;
}

/** Opens the widget and sends a prompt. Returns false when the widget is not loaded yet. */
export function askAgent(text: string): boolean {
  const agent = getAgent();
  if (!agent) return false;
  agent.open();
  agent.sendMessage(text);
  return true;
}

/** Resets the private session, as if a different user signed in. */
export function resetAgentIdentity(): boolean {
  const agent = getAgent();
  if (!agent?.setIdentityEpoch) return false;
  agent.setIdentityEpoch(Date.now());
  return true;
}
