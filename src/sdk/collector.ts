import { PageSnapshot, SnapshotElement } from '../shared/contracts';

const currentDocumentId = crypto.randomUUID();
let currentNavigationId = crypto.randomUUID();
let revision = 0;
const elementRegistry = new Map<string, Element>();
let nextElementId = 1;
let currentConfig: any = {};

const INTERACTIVE_SELECTOR =
  'input, select, textarea, button, a, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [contenteditable="true"]';

const WIDGET_IGNORE_SELECTOR =
  '[data-agent-ignore], #website-agent-widget, #agent-cursor, #agent-cursor-highlight';

export function setConfig(cfg: any) {
  currentConfig = cfg || {};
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

function resolveElementLabel(el: Element): string {
  const htmlEl = el as HTMLElement;
  const ariaLabel = el.getAttribute('aria-label')?.trim();
  if (ariaLabel) return ariaLabel;

  if (el.id) {
    try {
      const escapedId = el.id.replace(/"/g, '\\"');
      const forLabel = document.querySelector(`label[for="${escapedId}"]`);
      const forText = (forLabel as HTMLElement | null)?.innerText || forLabel?.textContent;
      if (forText?.trim()) return forText.trim().slice(0, 80);
    } catch {
      // Ignore invalid selector
    }
  }

  const closestLabel = el.closest('label');
  if (closestLabel) {
    const labelText = (closestLabel as HTMLElement).innerText || closestLabel.textContent;
    if (labelText?.trim()) return labelText.trim().slice(0, 80);
  }

  const placeholder = el.getAttribute('placeholder')?.trim();
  if (placeholder) return placeholder;

  const title = el.getAttribute('title')?.trim();
  if (title) return title;

  const name = (htmlEl as any).name;
  if (typeof name === 'string' && name.trim()) return name.trim();

  if (htmlEl.id) return htmlEl.id;

  const innerText = (htmlEl.innerText || htmlEl.textContent || '').trim();
  return innerText ? innerText.slice(0, 80) : '';
}

function findNearestSection(el: Element): string | undefined {
  const fieldset = el.closest('fieldset');
  if (fieldset) {
    const legend = fieldset.querySelector('legend');
    const legendText = ((legend as HTMLElement | null)?.innerText || legend?.textContent || '').trim();
    if (legendText) return legendText.slice(0, 80);
  }

  let current: Element | null = el.parentElement;
  let depth = 0;
  while (current && current !== document.body && current !== document.documentElement && depth < 6) {
    const heading = current.querySelector('h1, h2, h3, h4, h5, h6');
    if (heading && !heading.closest(WIDGET_IGNORE_SELECTOR)) {
      const text = ((heading as HTMLElement).innerText || heading.textContent || '').trim();
      if (text) return text.slice(0, 80);
    }
    current = current.parentElement;
    depth++;
  }
  return undefined;
}

function isExcludedByConfig(el: Element): boolean {
  if (!currentConfig.excludeSelectors) return false;
  const selectors = String(currentConfig.excludeSelectors)
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean);
  for (const sel of selectors) {
    try {
      if (el.closest(sel)) return true;
    } catch {
      // Invalid selector
    }
  }
  return false;
}

function collectSiteLinks(origin: string): Array<{ text: string; href: string; path: string }> {
  const links: Array<{ text: string; href: string; path: string }> = [];
  const seen = new Set<string>();
  const anchors = Array.from(document.querySelectorAll('a[href]'));

  for (const a of anchors) {
    if (links.length >= 40) break;
    if (a.closest(WIDGET_IGNORE_SELECTOR) || isExcludedByConfig(a)) continue;

  const rawHref = a.getAttribute('href')?.trim();
    if (!rawHref || rawHref.startsWith('javascript:') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
      continue;
    }

    if (rawHref.startsWith('#')) {
      const targetId = rawHref.slice(1);
      if (!targetId || !document.getElementById(targetId)) continue;
    }

    try {
      const parsed = new URL(rawHref, window.location.href);
      if (parsed.origin !== origin) continue;
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;

      const dedupeKey = `${parsed.pathname}${parsed.search}${parsed.hash}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const htmlA = a as HTMLElement;
      const text = (htmlA.innerText || htmlA.textContent || a.getAttribute('aria-label') || '').trim().slice(0, 80) || `${parsed.pathname}${parsed.hash}`;
      links.push({
        text,
        href: sanitizeUrl(`${parsed.origin}${parsed.pathname}${parsed.search}${parsed.hash}`),
        path: `${parsed.pathname}${parsed.hash}`,
      });
    } catch {
      // Ignore malformed URLs
    }
  }

  return links;
}

function collectSectionAnchors(): Array<{ id: string; text: string; hash: string }> {
  const anchors: Array<{ id: string; text: string; hash: string }> = [];
  const seen = new Set<string>();
  const candidates = Array.from(document.querySelectorAll('section[id], h1[id], h2[id], h3[id], main[id], div[id]'));

  for (const el of candidates) {
    if (anchors.length >= 20) break;
    if (el.closest(WIDGET_IGNORE_SELECTOR) || isExcludedByConfig(el)) continue;
    const id = el.id?.trim();
    if (!id || seen.has(id)) continue;

    const heading = el.matches('h1, h2, h3') ? el : el.querySelector('h1, h2, h3');
    const rawText = ((heading as HTMLElement | null)?.innerText || heading?.textContent || (el as HTMLElement).innerText || el.textContent || '').trim();
    if (!rawText) continue;

    seen.add(id);
    anchors.push({
      id,
      text: rawText.slice(0, 80),
      hash: `#${id}`,
    });
  }

  return anchors;
}

export function collectSnapshot(): PageSnapshot {
  revision++;
  const url = window.location.href;
  const origin = window.location.origin;
  const path = window.location.pathname;

  const rawElements = Array.from(document.querySelectorAll(INTERACTIVE_SELECTOR));
  const elements: SnapshotElement[] = [];

  for (const el of rawElements) {
    if (el.closest(WIDGET_IGNORE_SELECTOR)) continue;
    if (isExcludedByConfig(el)) continue;

    let elId = el.getAttribute('data-agent-id');
    if (!elId) {
      elId = `el_${nextElementId++}`;
      el.setAttribute('data-agent-id', elId);
    }
    elementRegistry.set(elId, el);

    const htmlEl = el as HTMLElement;
    const isVisible = isElementVisible(htmlEl);
    const visibility: 'visible' | 'offscreen' | 'hidden' = isVisible ? 'visible' : 'hidden';

    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute('role') || tag;
    const label = resolveElementLabel(el);

    let isRedacted = false;
    if (
      el.hasAttribute('data-agent-redact') ||
      (el as HTMLInputElement).type === 'password' ||
      (el as HTMLInputElement).type === 'hidden'
    ) {
      isRedacted = true;
    }
    if (!isRedacted && currentConfig.redactSelectors) {
      try {
        if (el.matches(currentConfig.redactSelectors)) {
          isRedacted = true;
        }
      } catch {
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
        options = Array.from(selectEl.options).map(o => ({
          value: o.value,
          label: o.text,
          selected: o.selected,
        }));
      }

      if (isRedacted) {
        valueExposure = 'redacted';
        value = undefined;
        presence = 'redacted';
        options = undefined;
      }
    } else if (el.getAttribute('contenteditable') === 'true') {
      const textVal = (htmlEl.innerText || htmlEl.textContent || '').trim();
      if (textVal) {
        presence = isRedacted ? 'redacted' : 'filled';
        if (isRedacted) {
          valueExposure = 'redacted';
        } else {
          value = textVal.slice(0, 500);
        }
      }
    }

    const validationError = (el as HTMLInputElement).validationMessage || undefined;
    const rawRect = htmlEl.getBoundingClientRect();
    const rect =
      rawRect.width > 0 || rawRect.height > 0
        ? {
            x: Math.round(rawRect.x ?? rawRect.left ?? 0),
            y: Math.round(rawRect.y ?? rawRect.top ?? 0),
            width: Math.round(rawRect.width),
            height: Math.round(rawRect.height),
          }
        : undefined;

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
      placeholder: el.getAttribute('placeholder') || undefined,
      inputType: tag === 'input' ? (el as HTMLInputElement).type || 'text' : undefined,
      section: findNearestSection(el),
      rect,
    });
  }

  const clone = document.body.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll('script, style, noscript, [data-agent-ignore], #website-agent-widget, #agent-cursor, #agent-cursor-highlight')
    .forEach(el => el.remove());

  if (currentConfig.excludeSelectors) {
    const selectors = String(currentConfig.excludeSelectors)
      .split(',')
      .map((s: string) => s.trim())
      .filter(Boolean);
    for (const sel of selectors) {
      try {
        clone.querySelectorAll(sel).forEach(el => el.remove());
      } catch {
        // Invalid selector
      }
    }
  }

  const headings = Array.from(clone.querySelectorAll('h1, h2, h3'))
    .map(h => ((h as HTMLElement).innerText || h.textContent || '').trim())
    .filter(Boolean);
  const mainText = clone.textContent || '';
  const siteLinks = collectSiteLinks(origin);
  const sectionAnchors = collectSectionAnchors();

  return {
    schemaVersion: 1,
    documentId: currentDocumentId,
    navigationId: currentNavigationId,
    revision,
    url: sanitizeUrl(url),
    origin,
    path,
    hash: window.location.hash || '',
    title: document.title,
    language: document.documentElement.lang || 'en',
    viewport: { width: window.innerWidth, height: window.innerHeight },
    scroll: { x: window.scrollX, y: window.scrollY },
    activeDialog: !!document.querySelector('dialog[open]'),
    headings,
    mainText,
    coverage: { truncated: false, unreadableFrames: 0, unsupportedControls: 0 },
    elements,
    forms: [],
    siteLinks,
    sectionAnchors,
  };
}

export function getElementById(id: string): Element | undefined {
  return elementRegistry.get(id);
}
