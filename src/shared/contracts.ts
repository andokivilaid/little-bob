import { z } from 'zod';

export const SnapshotElementSchema = z.object({
  elementId: z.string(),
  role: z.string(),
  tag: z.string(),
  label: z.string().optional(),
  text: z.string().optional(),
  href: z.string().optional(),
  formId: z.string().optional(),
  enabled: z.boolean().optional(),
  readonly: z.boolean().optional(),
  required: z.boolean().optional(),
  visibility: z.enum(['visible', 'offscreen', 'hidden']),
  presence: z.enum(['empty', 'filled', 'redacted', 'unavailable']),
  valueExposure: z.enum(['included', 'omitted', 'redacted']),
  value: z.string().optional(),
  checked: z.boolean().optional(),
  options: z.array(z.object({ value: z.string(), label: z.string(), selected: z.boolean() })).optional(),
  validationError: z.string().optional(),
  agentId: z.string().optional(),
});
export type SnapshotElement = z.infer<typeof SnapshotElementSchema>;

export const PageSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  documentId: z.string(),
  navigationId: z.string(),
  revision: z.number(),
  url: z.string(),
  origin: z.string(),
  path: z.string(),
  title: z.string(),
  language: z.string(),
  viewport: z.object({ width: z.number(), height: z.number() }),
  scroll: z.object({ x: z.number(), y: z.number() }),
  activeDialog: z.boolean(),
  headings: z.array(z.string()),
  mainText: z.string(),
  coverage: z.object({
    truncated: z.boolean(),
    unreadableFrames: z.number(),
    unsupportedControls: z.number(),
  }),
  elements: z.array(SnapshotElementSchema),
  forms: z.array(z.any()),
});
export type PageSnapshot = z.infer<typeof PageSnapshotSchema>;

export const ActionProposalSchema = z.object({
  actionId: z.string(),
  taskId: z.string(),
  documentId: z.string(),
  navigationId: z.string(),
  expectedRevision: z.number(),
  type: z.enum(['inspect_page', 'inspect_element', 'navigate', 'scroll_to', 'highlight', 'click', 'fill', 'select', 'set_checked', 'wait_for', 'submit_form', 'search_site']),
  targetElementId: z.string().optional(),
  arguments: z.any().optional(),
  expectedOutcome: z.string(),
  requiresConfirmation: z.boolean().optional(),
  summary: z.string(),
});
export type ActionProposal = z.infer<typeof ActionProposalSchema>;

export const ActionResultSchema = z.object({
  actionId: z.string(),
  taskId: z.string(),
  status: z.enum(['success', 'blocked', 'stale_target', 'ambiguous_target', 'user_interrupted', 'timeout', 'outcome_unknown']),
  snapshot: PageSnapshotSchema.optional(),
  error: z.string().optional(),
});
export type ActionResult = z.infer<typeof ActionResultSchema>;

export const StreamEventSchema = z.object({
  id: z.string(),
  type: z.enum(['message', 'action_proposal', 'action_status', 'citation', 'pause', 'failure', 'task_completion', 'status', 'text_delta']),
  payload: z.any(),
});
export type StreamEvent = z.infer<typeof StreamEventSchema>;

export type AssistantMode = 'auto' | 'answer' | 'guide' | 'assist';

export interface SourceRecord {
  sourceId: string;
  url: string;
  title: string;
  content: string;
  edition: string;
  effectiveDate: string;
  fetchedAt: string;
  hash: string;
}

export interface CrawlJob {
  jobId: string;
  status: 'queued' | 'crawling' | 'extracting' | 'indexing' | 'ready' | 'failed';
  counts: { discovered: number; fetched: number; indexed: number; skipped: number; failed: number };
}

export interface ActionLogRecord {
  logId: string;
  timestamp: string;
  action: string;
  target?: string;
  summary: string;
}
