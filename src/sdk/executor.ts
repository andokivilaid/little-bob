import { ActionProposal, ActionResult } from '../shared/contracts';
import { getElementById, collectSnapshot } from './collector';

export async function executeAction(action: ActionProposal, onConfirmRequest: (a: ActionProposal) => Promise<boolean>): Promise<ActionResult> {
  const result: ActionResult = {
    actionId: action.actionId,
    taskId: action.taskId,
    status: 'outcome_unknown'
  };

  try {
    if (action.requiresConfirmation) {
      const confirmed = await onConfirmRequest(action);
      if (!confirmed) {
        result.status = 'user_interrupted';
        return result;
      }
    }

    if (action.type === 'navigate') {
      window.location.href = action.arguments.url;
      result.status = 'success';
      return result;
    }
    
    if (action.type === 'search_site') {
       result.status = 'success';
       return result;
    }

    if (!action.targetElementId) {
      result.status = 'success';
      return result;
    }

    const el = getElementById(action.targetElementId);
    if (!el) {
      result.status = 'stale_target';
      return result;
    }

    if (action.type === 'scroll_to' || action.type === 'highlight') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      
      const rect = el.getBoundingClientRect();
      const overlay = document.createElement('div');
      overlay.style.position = 'fixed';
      overlay.style.top = `${rect.top}px`;
      overlay.style.left = `${rect.left}px`;
      overlay.style.width = `${rect.width}px`;
      overlay.style.height = `${rect.height}px`;
      overlay.style.border = '2px solid #3b82f6';
      overlay.style.backgroundColor = 'rgba(59, 130, 246, 0.2)';
      overlay.style.pointerEvents = 'none';
      overlay.style.zIndex = '999998';
      document.body.appendChild(overlay);
      setTimeout(() => overlay.remove(), 2000);
      
      result.status = 'success';
    } else if (action.type === 'click') {
      (el as HTMLElement).click();
      result.status = 'success';
    } else if (action.type === 'fill') {
      const input = el as HTMLInputElement;
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
      const nativeTextAreaValueSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
      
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
      const select = el as HTMLSelectElement;
      const nativeSelectValueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
      if (nativeSelectValueSetter) {
        nativeSelectValueSetter.call(select, action.arguments.value);
      } else {
        select.value = action.arguments.value;
      }
      select.dispatchEvent(new Event('change', { bubbles: true }));
      result.status = 'success';
    } else if (action.type === 'set_checked') {
      const input = el as HTMLInputElement;
      const targetChecked = Boolean(action.arguments.checked);
      
      if (input.checked !== targetChecked) {
        // The most robust way to toggle controlled radios/checkboxes in React is to click them
        input.click();
        
        // If clicking wasn't enough (some custom elements), fallback to native setter
        if (input.checked !== targetChecked) {
          const nativeInputCheckedSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "checked")?.set;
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
  }
  
  result.snapshot = collectSnapshot();
  return result;
}
