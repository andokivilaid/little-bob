import { ActionProposal, ActionResult } from '../shared/contracts';
import { getElementById, collectSnapshot } from './collector';
import { AssistantCursor } from './cursor';
import { capturePageScreenshot } from './screenshot';

let cursor: AssistantCursor | null = null;
export function setCursor(c: AssistantCursor) {
  cursor = c;
}

export type WidgetResizeHandler = (args: {
  state?: 'open' | 'close' | 'closed' | 'reopen' | 'compact' | 'default' | 'expanded' | 'collapsed';
  width?: number;
  height?: number;
  reopenAfterMs?: number;
}) => void;

let widgetResizeHandler: WidgetResizeHandler | null = null;
export function setWidgetResizeHandler(fn: WidgetResizeHandler | null) {
  widgetResizeHandler = fn;
}

export async function executeAction(
  action: ActionProposal,
  onConfirmRequest: (a: ActionProposal) => Promise<boolean>
): Promise<ActionResult> {
  const result: ActionResult = {
    actionId: action.actionId,
    taskId: action.taskId,
    status: 'outcome_unknown',
  };

  try {
    if (action.requiresConfirmation) {
      const confirmed = await onConfirmRequest(action);
      if (!confirmed) {
        result.status = 'user_interrupted';
        if (cursor) cursor.hide();
        return result;
      }
    }

    if (action.type === 'navigate') {
      const rawUrl = String(action.arguments?.url || '').trim();
      let target: URL;
      try {
        target = new URL(rawUrl, window.location.href);
      } catch {
        result.status = 'blocked';
        result.error = 'Invalid navigation URL';
        result.snapshot = collectSnapshot();
        return result;
      }

      if (
        (target.protocol !== 'http:' && target.protocol !== 'https:') ||
        target.origin !== window.location.origin
      ) {
        result.status = 'blocked';
        result.error = 'Cross-origin navigation blocked';
        result.snapshot = collectSnapshot();
        return result;
      }

      const isSameDocument =
        target.pathname === window.location.pathname &&
        target.search === window.location.search;

      if (isSameDocument && target.hash) {
        const targetId = decodeURIComponent(target.hash.slice(1));
        const anchorEl = document.getElementById(targetId);
        if (anchorEl) {
          if (cursor) {
            await cursor.moveToElement(anchorEl, `Scrolling to #${targetId}`);
          }
          anchorEl.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
        }
        try {
          history.replaceState(null, '', target.hash);
        } catch {
          window.location.hash = target.hash;
        }
        result.status = 'success';
        result.snapshot = collectSnapshot();
        return result;
      }

      if (isSameDocument && !target.hash) {
        window.scrollTo?.({ top: 0, behavior: 'smooth' });
        result.status = 'success';
        result.snapshot = collectSnapshot();
        return result;
      }

      if (typeof window.location.assign === 'function') {
        window.location.assign(target.href);
      } else {
        window.location.href = target.href;
      }
      result.status = 'success';
      return result;
    }

    if (action.type === 'search_site') {
      result.status = 'success';
      return result;
    }

    if (action.type === 'resize_widget') {
      widgetResizeHandler?.(action.arguments || {});
      result.status = 'success';
      result.snapshot = collectSnapshot();
      return result;
    }

    if (action.type === 'capture_screenshot') {
      const shot = await capturePageScreenshot();
      result.status = 'success';
      result.screenshot = {
        mimeType: shot.mimeType,
        data: shot.data,
        width: shot.width,
        height: shot.height,
      };
      result.snapshot = collectSnapshot();
      return result;
    }

    if (!action.targetElementId) {
      result.status = 'success';
      return result;
    }

    const el = getElementById(action.targetElementId);
    if (!el) {
      result.status = 'stale_target';
      if (cursor) cursor.hide();
      return result;
    }

    let actionLabel: string = action.type;
    if (action.type === 'fill') actionLabel = `Filling ${action.arguments.value}`;
    if (action.type === 'click') actionLabel = 'Clicking';
    if (action.type === 'select') actionLabel = 'Selecting';
    if (action.type === 'set_checked') actionLabel = action.arguments.checked ? 'Checking' : 'Unchecking';

    if (cursor) {
      await cursor.moveToElement(el as HTMLElement, actionLabel);
    }

    if (action.type === 'scroll_to' || action.type === 'highlight') {
      result.status = 'success';
    } else if (action.type === 'click') {
      if (cursor) cursor.clickRipple();
      (el as HTMLElement).click();
      result.status = 'success';
    } else if (action.type === 'fill') {
      if (cursor) cursor.clickRipple();
      const input = el as HTMLInputElement;
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;

      if (input.tagName === 'TEXTAREA' && nativeTextAreaValueSetter) {
        nativeTextAreaValueSetter.call(input, action.arguments.value);
      } else if (nativeInputValueSetter) {
        nativeInputValueSetter.call(input, action.arguments.value);
      } else {
        input.value = action.arguments.value;
      }

      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      result.status = 'success';
    } else if (action.type === 'select') {
      if (cursor) cursor.clickRipple();
      const select = el as HTMLSelectElement;
      const nativeSelectValueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value')?.set;
      if (nativeSelectValueSetter) {
        nativeSelectValueSetter.call(select, action.arguments.value);
      } else {
        select.value = action.arguments.value;
      }
      select.dispatchEvent(new Event('change', { bubbles: true }));
      result.status = 'success';
    } else if (action.type === 'set_checked') {
      if (cursor) cursor.clickRipple();
      const input = el as HTMLInputElement;
      const targetChecked = Boolean(action.arguments.checked);

      if (input.checked !== targetChecked) {
        input.click();
        if (input.checked !== targetChecked) {
          const nativeInputCheckedSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'checked')?.set;
          if (nativeInputCheckedSetter) {
            nativeInputCheckedSetter.call(input, targetChecked);
          } else {
            input.checked = targetChecked;
          }
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }

      result.status = 'success';
    } else if (action.type === 'submit_form') {
      if (cursor) cursor.clickRipple();
      if (el.tagName === 'FORM') {
        (el as HTMLFormElement).requestSubmit();
      } else {
        const form = el.closest('form');
        if (form) form.requestSubmit();
        else (el as HTMLElement).click();
      }
      result.status = 'success';
    }
  } catch (err: any) {
    result.status = 'blocked';
    result.error = err.message;
    if (cursor) cursor.hide();
  }

  result.snapshot = collectSnapshot();
  return result;
}
