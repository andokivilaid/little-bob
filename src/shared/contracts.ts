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
  placeholder: z.string().optional(),
  inputType: z.string().optional(),
  section: z.string().optional(),
  rect: z.object({
    x: z.number(),
    y: z.number(),
    width: z.number(),
    height: z.number(),
  }).optional(),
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
  siteLinks: z.array(z.object({
    text: z.string(),
    href: z.string(),
    path: z.string(),
  })).optional(),
  hash: z.string().optional(),
  sectionAnchors: z.array(z.object({
    id: z.string(),
    text: z.string(),
    hash: z.string(),
  })).optional(),
});
export type PageSnapshot = z.infer<typeof PageSnapshotSchema>;

export const PageContextSchema = z.object({
  url: z.string(),
  path: z.string(),
  hash: z.string().default(''),
  title: z.string().default(''),
  headings: z.array(z.string()).default([]),
  updatedAt: z.string().optional(),
});
export type PageContext = z.infer<typeof PageContextSchema>;

export const PageTrailEntrySchema = z.object({
  url: z.string(),
  path: z.string(),
  hash: z.string().default(''),
  title: z.string().default(''),
  visitedAt: z.string(),
});
export type PageTrailEntry = z.infer<typeof PageTrailEntrySchema>;

export const AttachmentPayloadSchema = z.object({
  id: z.string(),
  name: z.string(),
  mimeType: z.string(),
  size: z.number(),
  data: z.string(),
  kind: z.enum(['image', 'document', 'audio', 'screenshot']),
});
export type AttachmentPayload = z.infer<typeof AttachmentPayloadSchema>;

export const ActionProposalSchema = z.object({
  actionId: z.string(),
  taskId: z.string(),
  documentId: z.string(),
  navigationId: z.string(),
  expectedRevision: z.number(),
  type: z.enum(['inspect_page', 'inspect_element', 'navigate', 'scroll_to', 'highlight', 'click', 'fill', 'select', 'set_checked', 'wait_for', 'submit_form', 'search_site', 'capture_screenshot', 'resize_widget']),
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
  screenshot: z.object({
    mimeType: z.string(),
    data: z.string(),
    width: z.number(),
    height: z.number(),
  }).optional(),
  error: z.string().optional(),
});
export type ActionResult = z.infer<typeof ActionResultSchema>;

export const StreamEventSchema = z.object({
  id: z.string(),
  type: z.enum(['message', 'action_proposal', 'action_status', 'citation', 'pause', 'failure', 'task_completion', 'status', 'text_delta', 'config_updated', 'admin_status']),
  payload: z.any(),
});
export type StreamEvent = z.infer<typeof StreamEventSchema>;

export const ActionFeedbackItemSchema = z.object({
  actionId: z.string(),
  type: z.string(),
  targetElementId: z.string().optional(),
  status: z.string(),
  error: z.string().optional(),
  summary: z.string().optional(),
});
export type ActionFeedbackItem = z.infer<typeof ActionFeedbackItemSchema>;

export type AssistantMode = 'auto' | 'answer' | 'guide' | 'assist';

export const CursorSpeedSchema = z.enum(['instant', 'fast', 'normal', 'slow']);
export type CursorSpeed = z.infer<typeof CursorSpeedSchema>;

export const ProactiveModeSchema = z.enum(['teaser', 'open']);
export type ProactiveMode = z.infer<typeof ProactiveModeSchema>;

export const DEFAULT_STARTER_PROMPTS = [
  'How do I install this widget?',
  'Fill out the request form on this page',
  'Take a screenshot of this page',
];

export const WidgetConfigSchema = z.object({
  requireConfirmation: z.boolean().default(true),
  allowAssistMode: z.boolean().default(true),
  animatedCursor: z.boolean().default(true),
  pauseOnClose: z.boolean().default(true),
  brandColor: z.string().default('#2563eb'),
  welcomeMessage: z.string().default('How can I help you today?'),
  widgetTitle: z.string().default('Little Bob'),
  excludeSelectors: z.string().default(''),
  redactSelectors: z.string().default(''),
  cursorSpeed: CursorSpeedSchema.default('normal'),
  cursorDurationMs: z.number().min(0).max(3000).optional(),
  showCursorLabel: z.boolean().default(true),
  voiceEnabled: z.boolean().default(true),
  allowScreenshots: z.boolean().default(true),
  autoIndexOnLoad: z.boolean().default(true),
  customInstructions: z.string().default(''),
  starterPrompts: z.array(z.string()).default(() => [...DEFAULT_STARTER_PROMPTS]),
  proactiveEnabled: z.boolean().default(false),
  proactiveDelaySeconds: z.number().min(1).max(120).default(5),
  proactiveMessage: z.string().default('Hi! Need help exploring this page or filling out a form?'),
  proactiveMode: ProactiveModeSchema.default('teaser'),
  proactiveOncePerSession: z.boolean().default(true),
});
export type WidgetConfig = z.infer<typeof WidgetConfigSchema>;

export const DEFAULT_WIDGET_CONFIG: WidgetConfig = WidgetConfigSchema.parse({});

export interface SourceRecord {
  sourceId: string;
  url: string;
  title: string;
  content: string;
  edition: string;
  effectiveDate: string;
  fetchedAt: string;
  hash: string;
  geminiDocumentName?: string;
  sourceType?: 'crawl' | 'upload';
  mimeType?: string;
}

export interface SiteMapEntry {
  url: string;
  path: string;
  title: string;
  headings: string[];
  interactiveSummary: string[];
  updatedAt: string;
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
