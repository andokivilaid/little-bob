export class AssistantCursor {
  private element: HTMLElement;
  private highlightBox: HTMLElement;
  private timer: any = null;
  private active: boolean = true;

  constructor() {
    this.element = document.createElement('div');
    this.element.id = 'agent-cursor';
    this.element.style.position = 'fixed';
    this.element.style.pointerEvents = 'none';
    this.element.style.zIndex = '2147483646';
    this.element.style.display = 'none';
    this.element.style.transition = 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)';
    // SVG cursor + label
    this.element.innerHTML = `
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,0.2));">
        <path d="M5.5 3.5L19.5 10.5L12.5 13.5L9.5 20.5L5.5 3.5Z" fill="#2563eb" stroke="white" stroke-width="1.5"/>
      </svg>
      <div id="agent-cursor-label" style="
        position: absolute; top: 16px; left: 16px; 
        background: #2563eb; color: white; padding: 4px 8px; 
        border-radius: 12px; font-size: 12px; white-space: nowrap; 
        font-family: sans-serif; font-weight: 500; opacity: 0; transition: opacity 0.2s;">
      </div>
    `;

    this.highlightBox = document.createElement('div');
    this.highlightBox.id = 'agent-cursor-highlight';
    this.highlightBox.style.position = 'fixed';
    this.highlightBox.style.pointerEvents = 'none';
    this.highlightBox.style.zIndex = '2147483645';
    this.highlightBox.style.border = '2px solid #2563eb';
    this.highlightBox.style.borderRadius = '4px';
    this.highlightBox.style.boxShadow = '0 0 8px rgba(37, 99, 235, 0.4)';
    this.highlightBox.style.display = 'none';
    this.highlightBox.style.transition = 'all 250ms ease';

    document.body.appendChild(this.highlightBox);
    document.body.appendChild(this.element);
  }

  public setEnabled(enabled: boolean) {
    this.active = enabled;
    if (!enabled) this.hide();
  }

  public show(text?: string) {
    if (!this.active) return;
    this.element.style.display = 'block';
    if (text) {
      const label = this.element.querySelector('#agent-cursor-label') as HTMLElement;
      label.innerText = text;
      label.style.opacity = '1';
    }
    this.scheduleHide();
  }

  public moveTo(x: number, y: number, text?: string) {
    if (!this.active) return;
    this.show(text);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
       this.element.style.transition = 'none';
    } else {
       this.element.style.transition = 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)';
    }
    this.element.style.transform = `translate(${x}px, ${y}px)`;
    this.scheduleHide();
  }

  public moveToElement(el: HTMLElement, text?: string) {
    if (!this.active) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const rect = el.getBoundingClientRect();
    this.moveTo(rect.left + rect.width / 2, rect.top + rect.height / 2, text);
    this.highlight(el);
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
    ripple.style.width = '20px';
    ripple.style.height = '20px';
    ripple.style.background = 'rgba(37, 99, 235, 0.5)';
    ripple.style.borderRadius = '50%';
    ripple.style.left = '-10px';
    ripple.style.top = '-10px';
    ripple.style.transform = 'scale(0)';
    ripple.style.transition = 'transform 0.3s ease-out, opacity 0.3s ease-out';
    this.element.appendChild(ripple);
    
    // Force reflow
    ripple.getBoundingClientRect();
    
    ripple.style.transform = 'scale(2.5)';
    ripple.style.opacity = '0';
    
    setTimeout(() => {
      ripple.remove();
    }, 300);
  }

  public hide() {
    this.element.style.display = 'none';
    this.highlightBox.style.display = 'none';
    const label = this.element.querySelector('#agent-cursor-label') as HTMLElement;
    label.style.opacity = '0';
  }

  private scheduleHide() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.hide();
    }, 1500);
  }
}
