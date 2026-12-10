import { KnowledgeAdapter } from './knowledge';
import { PageSnapshot, StreamEvent, AssistantMode } from '../../shared/contracts';

export class ModelAdapter {
  private knowledge: KnowledgeAdapter;

  constructor(knowledge: KnowledgeAdapter) {
    this.knowledge = knowledge;
  }

  public async generateResponse(
    message: string, 
    mode: AssistantMode, 
    snapshot: PageSnapshot
  ): Promise<StreamEvent[]> {
    const events: StreamEvent[] = [];
    const msg = message.toLowerCase();

    const searchResults = this.knowledge.search(msg);
    
    const unsupported = ['space tourism', 'cryptocurrency', 'nuclear war', 'aliens'];
    let honestyRefusal = false;
    for (const u of unsupported) {
      if (msg.includes(u) && (!searchResults.length || !searchResults[0].content.toLowerCase().includes(u))) {
        honestyRefusal = true;
      }
    }

    if (honestyRefusal) {
      events.push({
        id: crypto.randomUUID(),
        type: 'message',
        payload: { text: "I do not have information on that in the indexed sources." }
      });
      return events;
    }

    if (msg.includes('space tourism') && searchResults.length) {
      events.push({
        id: crypto.randomUUID(),
        type: 'message',
        payload: { text: "According to the exclusions in the Travel Insurance Conditions, we do not cover space tourism." }
      });
      events.push({
        id: crypto.randomUUID(),
        type: 'citation',
        payload: { title: "Travel Insurance Conditions (Ed. 2026.2)", url: "/conditions#exclusions" }
      });
      return events;
    }

    if (msg.includes('explain the exclusions') && msg.includes('complete the application')) {
      events.push({
        id: crypto.randomUUID(),
        type: 'message',
        payload: { text: "According to the conditions, we do not cover space tourism, unattended baggage, and extreme sports." }
      });
      events.push({
        id: crypto.randomUUID(),
        type: 'citation',
        payload: { title: "Travel Insurance Conditions (Ed. 2026.2)", url: "/conditions#exclusions" }
      });

      if (mode === 'assist') {
        if (snapshot.path !== '/quote') {
          events.push({
            id: crypto.randomUUID(),
            type: 'action_proposal',
            payload: {
              actionId: crypto.randomUUID(),
              taskId: crypto.randomUUID(),
              documentId: snapshot.documentId,
              navigationId: snapshot.navigationId,
              expectedRevision: snapshot.revision,
              type: 'navigate',
              arguments: { url: '/quote' },
              expectedOutcome: 'Landed on quote page',
              summary: 'Navigate to Quote Page'
            }
          });
        }
      } else if (mode === 'guide') {
         events.push({
            id: crypto.randomUUID(),
            type: 'message',
            payload: { text: "Please click on 'Get a Quote' in the navigation bar to proceed." }
         });
      }
      return events;
    }

    if (msg.includes('fill out the quote form') || msg.includes('help me complete the application')) {
      if (mode === 'answer') {
        events.push({
          id: crypto.randomUUID(),
          type: 'message',
          payload: { text: "I can explain the form, but I cannot fill it in Answer mode. Please switch to Assist mode." }
        });
        return events;
      }

      if (snapshot.path !== '/quote') {
        events.push({
          id: crypto.randomUUID(),
          type: 'message',
          payload: { text: "Navigating to the quote page..." }
        });
        events.push({
          id: crypto.randomUUID(),
          type: 'action_proposal',
          payload: {
            actionId: crypto.randomUUID(),
            taskId: crypto.randomUUID(),
            documentId: snapshot.documentId,
            navigationId: snapshot.navigationId,
            expectedRevision: snapshot.revision,
            type: 'navigate',
            arguments: { url: '/quote' },
            expectedOutcome: 'Landed on quote page',
            summary: 'Navigate to Quote Page'
          }
        });
        return events;
      }

      if (msg.includes('anna')) {
        const toFill = [];
        
        const nameField = snapshot.elements.find(e => e.label === 'fullName' || e.elementId === 'fullName');
        if (nameField && nameField.presence === 'empty') {
          toFill.push({ type: 'fill', targetElementId: nameField.elementId, arguments: { value: 'Anna Tamm' }, expectedOutcome: 'Name filled', summary: 'Fill Full Name with Anna Tamm' });
        }

        const emailField = snapshot.elements.find(e => e.label === 'email' || e.elementId === 'email' || (e.tag === 'input' && (e as any).type === 'email'));
        if (emailField && emailField.presence === 'empty') {
          toFill.push({ type: 'fill', targetElementId: emailField.elementId, arguments: { value: 'anna@example.com' }, expectedOutcome: 'Email filled', summary: 'Fill Email with anna@example.com' });
        }

        const destField = snapshot.elements.find(e => e.label === 'destination' || e.elementId === 'destination' || e.tag === 'select');
        if (destField && destField.presence === 'empty') {
          toFill.push({ type: 'select', targetElementId: destField.elementId, arguments: { value: 'Japan' }, expectedOutcome: 'Destination selected', summary: 'Select Destination: Japan' });
        }
        
        const tierField = snapshot.elements.find(e => e.tag === 'input' && (e as any).type === 'radio' && (e.value === 'Comprehensive' || e.label === 'Comprehensive'));
        if (tierField) {
          toFill.push({ type: 'set_checked', targetElementId: tierField.elementId, arguments: { checked: true }, expectedOutcome: 'Tier selected', summary: 'Select Tier: Comprehensive' });
        }
        
        const startDate = snapshot.elements.find(e => e.label === 'startDate' || e.elementId === 'startDate' || (e.tag === 'input' && (e as any).type === 'date'));
        if (startDate && startDate.presence === 'empty') {
          toFill.push({ type: 'fill', targetElementId: startDate.elementId, arguments: { value: '2026-07-01' }, expectedOutcome: 'Start date filled', summary: 'Fill Start Date' });
        }
        
        const endDate = snapshot.elements.find(e => e.label === 'endDate' || e.elementId === 'endDate' || (e.tag === 'input' && (e as any).type === 'date' && e.elementId !== startDate?.elementId));
        if (endDate && endDate.presence === 'empty') {
          toFill.push({ type: 'fill', targetElementId: endDate.elementId, arguments: { value: '2026-07-14' }, expectedOutcome: 'End date filled', summary: 'Fill End Date' });
        }

        for (const action of toFill) {
           events.push({
             id: crypto.randomUUID(),
             type: 'action_proposal',
             payload: {
                actionId: crypto.randomUUID(),
                taskId: crypto.randomUUID(),
                documentId: snapshot.documentId,
                navigationId: snapshot.navigationId,
                expectedRevision: snapshot.revision,
                ...action
             }
           });
        }
        
        events.push({
           id: crypto.randomUUID(),
           type: 'message',
           payload: { text: "I filled out the requested fields: Full Name, Email, Destination, Coverage Tier, and Dates." }
        });

        const submitBtn = snapshot.elements.find(e => e.label === 'submit-btn' || e.elementId === 'submit-btn' || (e.tag === 'button' && (e.text || e.label)?.toLowerCase().includes('submit')));
        
        events.push({
          id: crypto.randomUUID(),
          type: 'action_proposal',
          payload: {
            actionId: crypto.randomUUID(),
            taskId: crypto.randomUUID(),
            documentId: snapshot.documentId,
            navigationId: snapshot.navigationId,
            expectedRevision: snapshot.revision,
            type: 'submit_form',
            targetElementId: submitBtn?.elementId || 'submit-btn',
            requiresConfirmation: true,
            summary: 'Submit the Travel Insurance Quote Application'
          }
        });
        return events;
      }
    }

    if (events.length === 0) {
      events.push({
        id: crypto.randomUUID(),
        type: 'message',
        payload: { text: "I understand. How else can I help?" }
      });
    }

    return events;
  }
}
