import { CursorSpeed } from '../shared/contracts';

export interface CursorConfigureOptions {
  enabled?: boolean;
  speed?: CursorSpeed;
  durationMs?: number;
  brandColor?: string;
  showLabel?: boolean;
}

const SPEED_MS: Record<CursorSpeed, number> = {
  instant: 0,
  fast: 320,
  normal: 750,
  slow: 1450,
};

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(37, 99, 235, ${alpha})`;
}

export class AssistantCursor {
  private element: HTMLElement;
  private highlightBox: HTMLElement;
  private timer: any = null;
  private active: boolean = true;
  private currentX: number = 0;
  private currentY: number = 0;
  private isVisible: boolean = false;
  private durationMs: number = SPEED_MS.normal;
  private brandColor: string = '#2563eb';
  private showLabel: boolean = true;

  constructor() {
    this.element = document.createElement('div');
    this.element.id = 'agent-cursor';
    this.element.setAttribute('data-agent-ignore', 'true');
    this.element.style.position = 'fixed';
    this.element.style.top = '0';
    this.element.style.left = '0';
    this.element.style.pointerEvents = 'none';
    this.element.style.zIndex = '2147483647';
    this.element.style.display = 'none';
    this.element.style.willChange = 'transform';

    this.element.innerHTML = `
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" style="filter: drop-shadow(0 6px 14px rgba(15, 23, 42, 0.35)); overflow: visible;">
        <circle class="agent-cursor-halo" cx="0" cy="0" r="4" fill="rgba(37,99,235,0.5)">
          <animate attributeName="r" values="4; 10; 4" dur="2s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1; 0; 1" dur="2s" repeatCount="indefinite" />
        </circle>
        <path class="agent-cursor-arrow" d="M0 0 L 28 14 L 14 20 L 8 34 Z" fill="#2563eb" stroke="white" stroke-width="2.5" stroke-linejoin="round" />
      </svg>
      <div id="agent-cursor-label" style="
        position: absolute; top: 42px; left: 32px;
        background: #2563eb; color: #ffffff; padding: 6px 12px;
        border-radius: 999px; font-size: 13px; white-space: nowrap;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-weight: 600; opacity: 0; transition: opacity 0.2s;
        box-shadow: 0 4px 12px rgba(0,0,0,0.22);">
      </div>
    `;

    this.highlightBox = document.createElement('div');
    this.highlightBox.id = 'agent-cursor-highlight';
    this.highlightBox.setAttribute('data-agent-ignore', 'true');
    this.highlightBox.style.position = 'fixed';
    this.highlightBox.style.pointerEvents = 'none';
    this.highlightBox.style.zIndex = '2147483645';
    this.highlightBox.style.border = '3px solid #2563eb';
    this.highlightBox.style.background = 'rgba(37, 99, 235, 0.12)';
    this.highlightBox.style.borderRadius = '8px';
    this.highlightBox.style.boxShadow = '0 0 0 6px rgba(37, 99, 235, 0.18), 0 0 20px rgba(37, 99, 235, 0.35)';
    this.highlightBox.style.display = 'none';
    this.highlightBox.style.transition = 'all 250ms ease';

    document.body.appendChild(this.highlightBox);
    document.body.appendChild(this.element);
  }

  public setEnabled(enabled: boolean) {
    this.active = enabled;
    if (!enabled) this.hide();
  }

  public configure(opts: CursorConfigureOptions) {
    if (opts.enabled !== undefined) {
      this.setEnabled(opts.enabled);
    }
    if (opts.durationMs !== undefined && typeof opts.durationMs === 'number' && !Number.isNaN(opts.durationMs)) {
      this.durationMs = Math.max(0, Math.min(3000, opts.durationMs));
    } else if (opts.speed && opts.speed in SPEED_MS) {
      this.durationMs = SPEED_MS[opts.speed];
    }
    if (opts.showLabel !== undefined) {
      this.showLabel = opts.showLabel;
      const label = this.element.querySelector('#agent-cursor-label') as HTMLElement | null;
      if (label && !this.showLabel) {
        label.style.opacity = '0';
        label.style.display = 'none';
      } else if (label) {
        label.style.display = 'block';
      }
    }
    if (opts.brandColor) {
      this.brandColor = opts.brandColor;
      const arrow = this.element.querySelector('.agent-cursor-arrow');
      if (arrow) arrow.setAttribute('fill', this.brandColor);
      const halo = this.element.querySelector('.agent-cursor-halo');
      if (halo) halo.setAttribute('fill', hexToRgba(this.brandColor, 0.5));
      const label = this.element.querySelector('#agent-cursor-label') as HTMLElement | null;
      if (label) label.style.background = this.brandColor;

      this.highlightBox.style.border = `3px solid ${this.brandColor}`;
      this.highlightBox.style.background = hexToRgba(this.brandColor, 0.12);
      this.highlightBox.style.boxShadow = `0 0 0 6px ${hexToRgba(this.brandColor, 0.18)}, 0 0 20px ${hexToRgba(this.brandColor, 0.35)}`;
    }
  }

  public getDurationMs(): number {
    return this.durationMs;
  }

  public show(text?: string) {
    if (!this.active) return;
    const label = this.element.querySelector('#agent-cursor-label') as HTMLElement | null;
    if (!label) return;
    if (text && this.showLabel) {
      label.style.display = 'block';
      label.innerText = text;
      label.style.opacity = '1';
    } else if (!this.showLabel) {
      label.style.opacity = '0';
      label.style.display = 'none';
    }
  }

  public moveTo(x: number, y: number, text?: string) {
    if (!this.active) return;
    clearTimeout(this.timer);
    this.show(text);

    if (!this.isVisible) {
      const startX = Math.max(40, window.innerWidth - 96);
      const startY = Math.max(40, window.innerHeight - 96);
      this.element.style.transition = 'none';
      this.element.style.transform = `translate3d(${startX}px, ${startY}px, 0)`;
      this.element.style.display = 'block';
      this.element.style.opacity = '1';
      this.isVisible = true;
      this.currentX = startX;
      this.currentY = startY;
      this.element.getBoundingClientRect();
    }

    const isTestOrReduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (typeof process !== 'undefined' && process.env.NODE_ENV === 'test');

    if (isTestOrReduced || this.durationMs === 0) {
      this.element.style.transition = 'none';
      this.element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      this.currentX = x;
      this.currentY = y;
    } else {
      this.element.style.transition = `transform ${this.durationMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease`;
      this.element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      this.currentX = x;
      this.currentY = y;
    }
    this.scheduleHide();
  }

  public async moveToElement(el: HTMLElement, text?: string): Promise<void> {
    if (!this.active) return;
    clearTimeout(this.timer);

    const isTestOrReduced =
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      (typeof process !== 'undefined' && process.env.NODE_ENV === 'test');

    el.scrollIntoView({ behavior: isTestOrReduced || this.durationMs === 0 ? 'auto' : 'smooth', block: 'center' });

    if (!isTestOrReduced && this.durationMs > 0) {
      await new Promise(r => setTimeout(r, Math.min(250, Math.round(this.durationMs * 0.3))));
    }

    const rect = el.getBoundingClientRect();
    this.highlight(el);

    this.moveTo(rect.left + rect.width / 2, rect.top + rect.height / 2, text);

    if (!isTestOrReduced && this.durationMs > 0) {
      await new Promise(r => setTimeout(r, this.durationMs));
    } else {
      await new Promise(r => setTimeout(r, 0));
    }
  }

  public highlight(el: HTMLElement) {
    if (!this.active) return;
    const rect = el.getBoundingClientRect();
    this.highlightBox.style.display = 'block';
    this.highlightBox.style.left = `${rect.left - 4}px`;
    this.highlightBox.style.top = `${rect.top - 4}px`;
    this.highlightBox.style.width = `${rect.width + 8}px`;
    this.highlightBox.style.height = `${rect.height + 8}px`;
  }

  public clickRipple() {
    if (!this.active) return;
    const ripple = document.createElement('div');
    ripple.style.position = 'absolute';
    ripple.style.width = '36px';
    ripple.style.height = '36px';
    ripple.style.background = hexToRgba(this.brandColor, 0.5);
    ripple.style.borderRadius = '50%';
    ripple.style.left = '-18px';
    ripple.style.top = '-18px';
    ripple.style.transform = 'scale(0)';
    ripple.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';
    this.element.appendChild(ripple);

    ripple.getBoundingClientRect();

    ripple.style.transform = 'scale(3)';
    ripple.style.opacity = '0';

    setTimeout(() => {
      ripple.remove();
    }, 300);
  }

  public hide() {
    this.element.style.display = 'none';
    this.element.style.opacity = '0';
    this.highlightBox.style.display = 'none';
    const label = this.element.querySelector('#agent-cursor-label') as HTMLElement | null;
    if (label) {
      label.style.opacity = '0';
    }
    this.isVisible = false;
  }

  private scheduleHide() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.hide();
    }, 5000);
  }
}
