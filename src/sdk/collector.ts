import { PageSnapshot, SnapshotElement } from '../shared/contracts';

let currentDocumentId = crypto.randomUUID();
let currentNavigationId = crypto.randomUUID();
let revision = 0;
const elementRegistry = new Map<string, Element>();
let nextElementId = 1;
let currentConfig: any = {};

export function setConfig(cfg: any) {
  currentConfig = cfg;
}

export function resetNavigation() {
  currentNavigationId = crypto.randomUUID();
  revision = 0;
  elementRegistry.clear();
  nextElementId = 1;
}

function sanitizeUrl(urlStr: string) {
  try {
    const url = new URL(urlStr);
    const paramsToDelete = ['token', 'code', 'auth', 'key', 'secret', 'password', 'session'];
    for (const p of paramsToDelete) {
      url.searchParams.delete(p);
    }
    return url.toString();
  } catch {
    return urlStr;
  }
}

function isElementVisible(el: HTMLElement) {
  const rect = el.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    window.getComputedStyle(el).visibility !== 'hidden'
  );
}

export function collectSnapshot(): PageSnapshot {
  revision++;
  const url = window.location.href;
  const origin = window.location.origin;
  const path = window.location.pathname;
  
  const rawElements = Array.from(document.querySelectorAll('input, select, textarea, button, a'));
  const elements: SnapshotElement[] = [];

  for (const el of rawElements) {
    if (el.closest('[data-agent-ignore]')) continue;
    let excludedByConfig = false;
    if (currentConfig.excludeSelectors) {
      const selectors = currentConfig.excludeSelectors.split(',').map((s: string) => s.trim()).filter(Boolean);
      for (const sel of selectors) {
        try {
          if (el.closest(sel)) {
            excludedByConfig = true;
            break;
          }
        } catch (e) {
          // Invalid selector
        }
      }
    }
    if (excludedByConfig) continue;
    
    let elId = el.getAttribute('data-agent-id');
    if (!elId) {
      elId = `el_${nextElementId++}`;
      el.setAttribute('data-agent-id', elId);
      elementRegistry.set(elId, el);
    } else {
      elementRegistry.set(elId, el);
    }

    const htmlEl = el as HTMLElement;
    const isVisible = isElementVisible(htmlEl);
    let visibility: 'visible' | 'offscreen' | 'hidden' = isVisible ? 'visible' : 'hidden';

    let tag = el.tagName.toLowerCase();
    let role = el.getAttribute('role') || tag;
    let label = htmlEl.getAttribute('aria-label') || (htmlEl as any).name || htmlEl.id || htmlEl.innerText || '';
    
    let isRedacted = false;
    if (el.hasAttribute('data-agent-redact') || (el as HTMLInputElement).type === 'password' || (el as HTMLInputElement).type === 'hidden') {
      isRedacted = true;
    }
    if (!isRedacted && currentConfig.redactSelectors) {
       try {
         if (el.matches(currentConfig.redactSelectors)) {
           isRedacted = true;
         }
       } catch (e) {
         // Invalid selector
       }
    }
    
    let valueExposure: 'included' | 'omitted' | 'redacted' = 'included';
    let presence: 'empty' | 'filled' | 'redacted' | 'unavailable' = 'empty';
    let value: string | undefined = undefined;
    let checked: boolean | undefined = undefined;
    let options: any[] | undefined = undefined;

    if (tag === 'input' || tag === 'textarea' || tag === 'select') {
      const inputEl = el as HTMLInputElement;
      value = inputEl.value;
      if (value) presence = 'filled';
      
      if (tag === 'input' && (inputEl.type === 'checkbox' || inputEl.type === 'radio')) {
        checked = inputEl.checked;
      }
      
      if (tag === 'select') {
        const selectEl = el as HTMLSelectElement;
        options = Array.from(selectEl.options).map(o => ({ value: o.value, label: o.text, selected: o.selected }));
      }

      if (isRedacted) {
        valueExposure = 'redacted';
        value = undefined;
        presence = 'redacted';
        options = undefined;
      }
    }

    let validationError = (el as HTMLInputElement).validationMessage || undefined;

    elements.push({
      elementId: elId,
      role,
      tag,
      label,
      enabled: !(el as any).disabled,
      readonly: (el as any).readOnly,
      required: (el as any).required,
      visibility,
      presence,
      valueExposure,
      value,
      checked,
      options,
      validationError,
      href: el.getAttribute('href') || undefined,
    });
  }

  const clone = document.body.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('script, style, noscript, [data-agent-ignore], #website-agent-widget, #agent-cursor, #agent-cursor-highlight').forEach(el => el.remove());

  if (currentConfig.excludeSelectors) {
    const selectors = currentConfig.excludeSelectors.split(',').map((s: string) => s.trim()).filter(Boolean);
    for (const sel of selectors) {
      try {
        clone.querySelectorAll(sel).forEach(el => el.remove());
      } catch (e) {
        // Invalid selector
      }
    }
  }

  const headings = Array.from(clone.querySelectorAll('h1, h2, h3')).map(h => (h as HTMLElement).innerText).filter(Boolean);
  const mainText = clone.textContent || "";

  return {
    schemaVersion: 1,
    documentId: currentDocumentId,
    navigationId: currentNavigationId,
    revision,
    url: sanitizeUrl(url),
    origin,
    path,
    title: document.title,
    language: document.documentElement.lang || 'en',
    viewport: { width: window.innerWidth, height: window.innerHeight },
    scroll: { x: window.scrollX, y: window.scrollY },
    activeDialog: !!document.querySelector('dialog[open]'),
    headings,
    mainText,
    coverage: { truncated: false, unreadableFrames: 0, unsupportedControls: 0 },
    elements,
    forms: []
  };
}

export function getElementById(id: string): Element | undefined {
  return elementRegistry.get(id);
}
