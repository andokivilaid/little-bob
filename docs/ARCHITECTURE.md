# Architecture Guide

This document describes the technical architecture of **Little Bob (Website Agent)**: the Shadow DOM browser SDK, live page tracking and continuous multi-step action loop, Next.js App Router API endpoints, Google Gemini Interactions + File Search Store RAG pipeline, SSE event contract, and Vitest test suites.

---

## 1. System Overview

```text
Host Page (DOM + Controlled Inputs)
  ├── public/sdk/v1/widget.js  (esbuild IIFE bundle of src/sdk/*)
  │     ├── WidgetUI           (open ShadowRoot #website-agent-widget, shadcn/zinc UI, #proactive-callout)
  │     ├── AssistantCursor    (#agent-cursor + #agent-cursor-highlight)
  │     ├── Collector          (PageSnapshot with hash & sectionAnchors + privacy rules)
  │     ├── Executor           (React-safe DOM actions, #hash scrolling, resize_widget)
  │     ├── Screenshot         (modern-screenshot domToJpeg)
  │     ├── Attachments        (client resize + base64 payload prep)
  │     └── VoiceController    (STT-only: SpeechRecognition + MediaRecorder fallback)
  │
  │  HTTPS + CORS (/api/v1/*, live page sync, SSE text/event-stream, max 6 turns)
  ▼
Next.js App Router API (src/app/api/v1/*)
  ├── ModelAdapter             (Gemini Interactions API + automatic intent routing + fallback)
  ├── KnowledgeAdapter         (SSRF guard, hash dedupe, search)
  ├── CrawlerAdapter           (HTML extraction, sitemap.xml, same-origin BFS)
  ├── FileSearchAdapter        (Google Gemini File Search Store upload/delete)
  ├── AdminAuth                (salted scrypt, 5-attempt lockout, 30m idle TTL)
  └── Store                    (db JSON persistence + sessionStore Map with currentPage & pageTrail)
```

The application exposes three primary routes: `/` (main product site with built-in interactive `#sandbox` form and `#faq` accordion), `/console` (auth-gated Admin Console), and `/embed-demo.html` (static HTML embed test).

---

## 2. Shadow DOM SDK Modules (`src/sdk/*`)

`build-sdk.mjs` bundles `src/sdk/index.ts` into `public/sdk/v1/widget.js` using `esbuild` (`format: 'iife'`, `target: 'es2020'`, minified).

| Module | Primary Responsibility | Key Details |
| --- | --- | --- |
| `src/sdk/index.ts` | SDK entry point (`WebsiteAgentSDK`) | Guards duplicate mounts (`__WEBSITE_AGENT_MOUNTED__`); resolves `<script>` attributes (`data-project-id`, `data-api-base`); manages `sessionStorage` (`agent_session_id`, `agent_panel_open`, `agent_messages`, `agent_pending_task`, `agent_page_trail`, `agent_proactive_shown`); monitors live page state via `popstate`, `hashchange`, `pushState`, `replaceState`, and `<title>`/DOM `MutationObserver` (syncing `currentPage` and `pageTrail` to `/api/v1/sessions` after 250ms debounce); distinguishes cross-document navigation (`willNavigate`) from same-page `#hash` scrolling; resumes cross-page tasks with structured `nav_resume` `actionFeedback` (2-minute TTL); runs the continuous multi-step execution loop (`MAX_LOOP_TURNS = 6`, skipping continuation on close-only `resize_widget`); runs the proactive greeting timer; exposes both `window.WebsiteAgent` and `window.LittleBob` (`open`, `close`, `reopen`, `expand`, `compact`, `collapse`, `resize`, `getCurrentPage`). |
| `src/sdk/ui.ts` | Shadow DOM UI (`WidgetUI`) | Mounts `#website-agent-widget` (`data-agent-ignore="true"`) with an open `ShadowRoot` styled in monochrome shadcn/zinc (`#ffffff`, `#fafafa`, `#f4f4f5`, `#e4e4e7`, `#09090b`, `#71717a`, customizable `--brand-color`) and inline Lucide/Vercel SVG `ICONS` (including `bot`, `maximize`, `minimize`). Removes the manual mode dropdown (keeping `public mode: AssistantMode = 'auto'`), displays `#page-context-pill` (`Viewing <path><hash>`) in the header, implements `#proactive-callout` (`showProactiveCallout`/`hideProactiveCallout`) and Proactive Greeting admin inputs, implements `setWidgetSize()` / `getWidgetSize()` (`open \| close \| closed \| reopen \| compact \| default \| expanded \| collapsed`, clamped custom `width`/`height`, and `reopenAfterMs` `300–15000ms` timer persisted in `agent_widget_size`), syncs `agent_panel_open` + `onPanelToggle`, renders collapsible `"Used N source(s)"` disclosures, floating scroll-to-bottom button, `Tool` cards, `Confirmation` cards (`Approve`/`Decline`), HTTP `429` lockout countdown timer, and `website-agent:admin-change` window events. |
| `src/sdk/collector.ts` | DOM snapshot builder (`collectSnapshot`) | Assigns opaque `data-agent-id` (`el_N`) keys in `elementRegistry`; captures `hash` (`window.location.hash`) and `sectionAnchors` (up to 20 visible `[id]` sections/headings); resolves accessible labels; finds nearest section heading/`<legend>`; enforces `data-agent-ignore`, `data-agent-redact`, `password`/`hidden` redaction, `excludeSelectors`, `redactSelectors`, and URL token stripping; collects up to 40 deduplicated same-origin `siteLinks` (including same-page `#hash` links when the target element exists in the DOM). |
| `src/sdk/cursor.ts` | Visual pointer overlay (`AssistantCursor`) | Appends `#agent-cursor` and `#agent-cursor-highlight` (`pointer-events: none`, `data-agent-ignore="true"`). Supports presets (`instant`: `0ms`, `fast`: `320ms`, `normal`: `750ms`, `slow`: `1450ms`), custom `durationMs` (`0–3000ms`), dynamic `brandColor`, optional label pill, `prefers-reduced-motion` bypass, click ripple animation, and 5-second auto-hide. |
| `src/sdk/executor.ts` | Deterministic browser action runner (`executeAction`) | Handles `navigate` (blocking non-HTTP/cross-origin URLs, smoothly scrolling + `history.replaceState` for same-document `#hash` anchors without reload, scrolling to top for bare same-document URLs, and calling `window.location.assign` for different same-origin routes), `resize_widget` (with `open/close/closed/reopen/compact/default/expanded/collapsed` + `reopenAfterMs`), `capture_screenshot`, `scroll_to`, `highlight`, `click`, `fill`, `select`, `set_checked`, `submit_form`, and `search_site`. Uses native prototype setters + bubbling events for React controlled controls and returns `PageSnapshot`. |
| `src/sdk/screenshot.ts` | Live vision capture (`capturePageScreenshot`) | Uses `modern-screenshot` `domToJpeg` scaled to max width `1280px` at quality `0.78`, filtering out `#website-agent-widget`, `#agent-cursor`, `#agent-cursor-highlight`, and `[data-agent-ignore]`. Falls back to `<canvas>` or a 1×1 JPEG placeholder in restricted/jsdom environments. |
| `src/sdk/attachments.ts` | File & clipboard processing | Enforces max 5 files per message and 5 MB per file. Resizes images over `1600px` on a canvas (`maybeResizeImage`), encodes files to base64 `AttachmentPayload`, supports `.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.html`, `.htm`, `image/*`, and `audio/*`, and extracts pasted files via `extractClipboardFiles()`. |
| `src/sdk/voice.ts` | Speech-to-Text input (`VoiceController`) | STT-only microphone controller using `SpeechRecognition` / `webkitSpeechRecognition` when available, falling back to `MediaRecorder` posting `multipart/form-data` audio to `POST /api/v1/voice/transcribe`. |

---

## 3. Next.js API Routes (`src/app/api/v1/*`) & Middleware

Cross-origin requests to `/api/v1/:path*` are permitted by `next.config.ts` headers and `OPTIONS` preflight handling in `src/middleware.ts`.

| Route | Methods | Purpose |
| --- | --- | --- |
| `/api/v1/sessions` | `POST` | Initializes or resumes a session ID; validates optional `pageContext` (`PageContextSchema`) and `pageTrail` (`PageTrailEntrySchema[]`, capped at 10 entries), updating `sessionStore`; returns `{ sessionId, config, isAdmin, sourcesCount, currentPage }`. |
| `/api/v1/messages` | `POST` | Main conversational turn handler (`maxDuration = 300`). Defaults `mode` to `'auto'`, validates attachments (max 5 files, max 7 MB base64 each), updates `sessionStore` with live `currentPage` and `pageTrail` from the incoming `snapshot`, caches screenshots, passes `actionFeedback` (`ActionFeedbackItem[] \| string`) through `turnContext`, and streams SSE events or returns `{ events }`. |
| `/api/v1/action-results` | `POST` | Records executed action statuses into `db.addLog()` and caches captured screenshots in `sessionStore.lastScreenshot`. |
| `/api/v1/admin/auth` | `POST` | Handles `login`, `logout`, `change_password`, and `status`. Enforces 5-attempt / 5-minute lockout (`HTTP 429` with `retryAfterSeconds`; `HTTP 401` with `remainingAttempts`), tracks `adminLastActiveAt`, expires idle sessions after 30 minutes (`expired: true`), and returns `adminSince` / `expiresAt`. |
| `/api/v1/admin/overview` | `GET`, `PATCH` | `GET` returns `sources`, `logs`, `config`, `siteMap`, `fileSearchStoreName`, `fileSearchEnabled`, `modelProvider`, and `modelName`. `PATCH` validates partial `WidgetConfigSchema` updates (including proactive greeting fields) and optional `newAdminPassword`. |
| `/api/v1/admin/crawl-jobs` | `POST` | Creates a `job_<uuid>` crawl job and runs `KnowledgeAdapter.crawlOrigin()` asynchronously. |
| `/api/v1/admin/crawl-jobs/[id]` | `GET` | Returns current job `status` (`queued \| crawling \| extracting \| indexing \| ready \| failed`) and page counts. |
| `/api/v1/admin/knowledge` | `GET`, `POST`, `DELETE` | Lists sources/siteMap, indexes uploaded files (`type: "file"`) or page HTML/text (`type: "page"`), and deletes sources locally and from Gemini File Search Store. |
| `/api/v1/voice/transcribe` | `POST` | Accepts `multipart/form-data` (`audio`/`file`) or JSON base64 (`{ audio, mimeType }`) and transcribes spoken audio via `@google/genai` (`GEMINI_VOICE_MODEL` or `gemini-2.5-flash`), or returns `{ fallback: "web_speech" }`. |
| `/api/v1/hooks/content-changed` | `POST` | Stub webhook endpoint returning `{ success: true }`. |
| `/api/v1/tasks/[id]/control` | `POST` | Stub task control endpoint returning `{ success: true }`. |

### Storage & Authentication (`src/server/store.ts`, `src/server/adminAuth.ts`)

- **`db` (`store.ts`)**: Stores `sources`, `jobs`, `logs`, `config`, `fileSearchStoreName`, `siteMap`, and `adminPasswordHash`. Sanitizes `config` via `WidgetConfigSchema.safeParse()` on load, read, and update. Skips disk I/O in Vitest/test mode; in production reads `.data/store.json` as initial seed and writes to `os.tmpdir()/website-agent-data/store.json` when `process.env.VERCEL` is set or `.data/` is read-only.
- **`sessionStore` (`store.ts`)**: In-memory `Map<string, SessionState>` tracking `lastInteractionId`, `isAdmin`, `adminSince`, `adminLastActiveAt`, `lastScreenshot`, `history` (last 40 messages), `currentPage`, `pageTrail` (last 10 entries), and `lastMessagePageUrl`.
- **`adminAuth.ts`**: Exports `ADMIN_MAX_FAILED_ATTEMPTS = 5`, `ADMIN_LOCKOUT_MS = 5 * 60 * 1000`, `ADMIN_SESSION_TTL_MS = 30 * 60 * 1000`, `checkAdminLockout`, `recordAdminLoginFailure`, `resetAdminLockout`, `clearAdminLockouts`, and `getEffectiveAdminStatus`. Verifies passwords with `crypto.scryptSync` + `crypto.timingSafeEqual` (or SHA-256 against `ADMIN_PASSWORD` / `'admin'` fallback) and extracts/redacts chat login commands via `detectAdminAuthIntent()`.

---

## 4. Gemini Interactions + File Search Store RAG Pipeline

### `ModelAdapter` (`src/server/adapters/model.ts`)

1. **Pre-Model Auth & Shared Lockout**: Runs `detectAdminAuthIntent(message)`. Logout clears `isAdmin`, `adminSince`, and `adminLastActiveAt`. Login enforces `checkAdminLockout(sessionId)` / `recordAdminLoginFailure(sessionId)` (shared with `/api/v1/admin/auth`), emits `admin_status`, strips the password (`[REDACTED]`), and either replies with admin capabilities or passes the remaining command forward.
2. **Automatic Intent Routing & Live User Location**: `buildSystemInstruction()` replaces manual mode switching with automatic intent inference across Q&A (`search_site` / `file_search`), guidance (`scroll_to` / `highlight`), navigation & actions (`navigate`, `fill`, `select`, `set_checked`, `submit_form`), window/bubble control (`resize_widget`), combined workflows, and visual inspection (`capture_screenshot`). It injects a `[LIVE USER LOCATION]` block (`Current URL`, `Current Path`, `Current Hash`, `Current Page Title`, `Current Headings`, `Page Section Anchors`, `Recent Page Trail`) and includes `href` in `Page Snapshot Elements`.
3. **Page Transition Injection & Continuation Input**: Both `generateWithGemini()` and `streamWithGemini()` compare the current page (`url || path + hash`) against `session.lastMessagePageUrl` and prepend `[Live Page Update: User is now on "..."]` whenever the visitor moved to a new page or section since the last turn. `appendSessionHistory()` skips duplicate user entries on `actionFeedback` continuation turns. `buildMultimodalInput()` formats `ActionFeedbackItem[]` into `[CONTINUATION TURN — ACTION EXECUTION RESULTS]`, appends text attachments inline (up to 8000 chars), and attaches binary documents, images, and page screenshots as multimodal parts.
4. **Interactions API Loop**: Calls `ai.interactions.create` (`GEMINI_MODEL`, default `gemini-4-hydrogen`, `thinking_level: GEMINI_THINKING_LEVEL || 'medium'`) with `previous_interaction_id` for multi-turn state and `stream: true` for SSE streaming. If an interaction fails due to a stale ID, it retries once with `previous_interaction_id: undefined` and fallback history.
5. **Two Tool Execution Paths**:
   - **Browser Tools** (`navigate`, `fill`, `select`, `set_checked`, `click`, `highlight`, `scroll_to`, `submit_form`, `capture_screenshot`, `resize_widget`): Emitted directly as `action_proposal` events for the client SDK to run. `resize_widget` accepts `state` (`open | close | closed | reopen | compact | default | expanded | collapsed`), `width`, `height`, `reopenAfterMs` (`300–15000`), and `summary`. When browser tools are called, `lastInteractionId` is cleared so the next turn re-anchors on the fresh `PageSnapshot`.
   - **Server Tools** (up to `MAX_SERVER_TOOL_ROUNDS = 3` rounds): `search_site`, `authenticate_admin` (also lockout-enforced), and admin-gated (`getEffectiveAdminStatus(sessionId).isAdmin`) `update_widget_config` (including proactive greeting fields), `trigger_site_crawl`, `get_admin_status`, `save_attachment_to_knowledge`, and `logout_admin`.
   - **Native RAG Tool**: When `fileSearchStoreName` and indexed sources exist, `{ type: 'file_search', file_search_store_names: [storeName] }` is attached automatically, emitting `citation` events from `file_search_result` chunks.
6. **Deterministic Fallback**: When `GEMINI_API_KEY` is unset or `NODE_ENV === 'test'`, `deterministicFallback` / `deterministicFallbackStream` handles admin commands (including proactive greeting updates), `resize_widget` (open/reopen/close/hide/collapse/minimize/expand/compact + `"reopen in N seconds"`), screenshot requests, honest refusals, `ActionFeedbackItem[]` continuation summaries, and offline automation tests.

### Crawler & File Search Adapters (`crawler.ts`, `knowledge.ts`, `fileSearch.ts`)

- **SSRF Guard (`KnowledgeAdapter.validateCrawlUrl`)**: Allows `allowedOrigin` and public HTTP(S) URLs while blocking `file://`, `localhost`, `127.0.0.1`, `::1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, and `169.254.169.254`.
- **HTML Extraction & BFS Crawl (`CrawlerAdapter`)**: Strips `<script>`, `<style>`, `<noscript>`, `<svg>`, and widget containers; extracts `<title>`, `<h1>–<h3>`, clean main text, same-origin links, and `interactiveSummary`. `crawlSite()` seeds from `/`, snapshot links, and `/sitemap.xml` using BFS (`maxPages: 20`, `maxDepth: 2`) while skipping `/api/`, `/_next/`, and static assets.
- **Deduplication & File Search Sync (`KnowledgeAdapter` + `FileSearchAdapter`)**: Computes a SHA-256 hash of extracted content to skip unchanged pages. When `GEMINI_API_KEY` is active, `FileSearchAdapter` ensures a persistent `website-agent-rag` File Search Store (`ai.fileSearchStores.create`), uploads content via `uploadToFileSearchStore`, polls the long-running operation up to 15 seconds, and deletes remote documents (`fileSearchStores.documents.delete`) on source removal.

---

## 5. SSE Event Contract (`src/shared/contracts.ts`)

When `POST /api/v1/messages` receives `Accept: text/event-stream`, it emits Server-Sent Events formatted as:

```text
id: <1-based sequence>
event: <type>
data: <JSON payload>

```

### Stream Event Types (`StreamEventSchema`)

| Event `type` | Payload Shape | Consumer Behavior |
| --- | --- | --- |
| `status` | `{ label: string }` | Updates the shimmering status pill (for example `"Thinking…"` or `"Searching site knowledge…"`). |
| `text_delta` | `{ delta: string }` | Appends streamed text into the active assistant message bubble and renders safe Markdown. |
| `message` | `{ text: string }` | Full message payload emitted in non-streaming JSON mode (`{ events }`). |
| `citation` | `{ id?: string, url: string, title: string, snippet?: string }` | Renders a collapsible `"Used N source(s)"` disclosure with clickable source chips below the reply. |
| `action_proposal` | `ActionProposal` (`actionId`, `taskId`, `documentId`, `navigationId`, `expectedRevision`, `type`, `targetElementId?`, `arguments?`, `expectedOutcome`, `requiresConfirmation?`, `summary`) | Executes the proposed browser action (`fill`, `click`, `navigate`, `capture_screenshot`, `resize_widget`, etc.) via `executeAction()`, posts status to `/api/v1/action-results`, and feeds `ActionFeedbackItem[]` into the SDK continuation loop. |
| `config_updated` | `WidgetConfig` | Calls `applyLiveConfig()` immediately to update UI, collector selectors, proactive greeting schedule, and cursor settings without reload. |
| `admin_status` | `{ isAdmin: boolean, locked?: boolean, retryAfterSeconds?: number, remainingAttempts?: number }` | Shows or hides the `Admin` header badge, unlocks or locks the Settings tab, and dispatches `website-agent:admin-change` to sync `/console` and `Navbar`. |
| `task_completion` | `{ status: "success" }` | Attaches the Copy action button and finalizes the streamed turn (clearing `agent_pending_task` once no further continuation turn or navigation occurs). |

The Zod schema also reserves `action_status`, `pause`, and `failure` for extended task-control integrations.

---

## 6. Vitest Test Suites

Run all tests with `pnpm test` (`vitest.config.ts` with `jsdom` environment). The repository includes 8 test files covering 61 tests:

| Test File | Scope |
| --- | --- |
| `src/tests/collector.test.ts` | Snapshot `excludeSelectors` stripping from `mainText` and `elements`. |
| `tests/core-contracts.test.ts` | `resize_widget`, `ActionFeedbackItemSchema`, `PageSnapshotSchema` (`hash`/`sectionAnchors`), and proactive config defaults/validation; `store.ts` config sanitization & `adminLastActiveAt` reset; 5-attempt lockout + 5-min expiry; 30-min idle TTL; `POST /api/v1/admin/auth` HTTP `429`/`401`/`200` flows; and `POST /api/v1/sessions` `currentPage` + `pageTrail` tracking. |
| `tests/widget.test.tsx` | `collectSnapshot` redaction (`password`, `data-agent-redact`, `data-agent-ignore`, URL query token stripping, dynamic selectors), `AssistantCursor` lifecycle, React-controlled `executeAction` inputs/radios/confirmations, `ModelAdapter` session continuity, SSRF guard, honest refusals, and JSON normalization. |
| `tests/sse.test.ts` | `renderSafeMarkdown` XSS sanitization and `/api/v1/messages` `ReadableStream` SSE response headers. |
| `tests/ui.test.ts` | `renderSafeMarkdown` bullet list formatting. |
| `tests/rag-crawler.test.ts` | SSRF blocking rules, `CrawlerAdapter` HTML extraction / `sitemap.xml` / BFS deduplication, `FileSearchAdapter` store creation / polling / deletion, `KnowledgeAdapter` uploads (5 MB limit) & search ranking, and `/api/v1/admin/knowledge` + `/api/v1/admin/crawl-jobs` routes. |
| `tests/agent-admin-voice.test.ts` | Conversational admin login/logout/redaction/guards, 5-attempt conversational lockout, conversational proactive greeting config, `resize_widget` proposals (`expand`/`compact`/`close`/`reopen`/`reopenAfterMs`), `POST /api/v1/messages` `currentPage` + `pageTrail` updates, continuation turns with `ActionFeedbackItem[]`, `capture_screenshot` proposals, attachment limits, `/api/v1/action-results` screenshot caching, and `/api/v1/voice/transcribe`. |
| `tests/sdk-features.test.tsx` | `AssistantCursor.configure`, broadened element & `siteLinks` collection with `hash`/`sectionAnchors`, file/clipboard attachments, STT-only `VoiceController`, `WidgetUI` Bot SVG icons / `#mode-select === null` / `#page-context-pill` / `#proactive-callout` & proactive admin controls / `setWidgetSize` (`close`, `open`, `reopen`, `reopenAfterMs`, `compact`, `expanded`), and `executeAction` (`capture_screenshot`, `resize_widget`, same-page `#hash` scrolling, cross-origin blocking). |

---

## 7. License

Little Bob (Website Agent) is licensed under [GNU AGPL-3.0](../LICENSE) (`AGPL-3.0-only`) for open-source use—requiring modified network deployments to share source code under AGPL-3.0—with a commercial dual-licensing option for proprietary deployments.
