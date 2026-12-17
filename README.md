# Little Bob (Website Agent)

**Little Bob** (Website Agent) is an embeddable AI assistant widget that runs inside an isolated Shadow DOM container (`#website-agent-widget`) on any website. You add one `<script>` tag to give visitors a live assistant that understands the current page, answers questions from indexed site knowledge, and completes browser workflows visibly.

- Live site: [https://little-bob-andok.vercel.app](https://little-bob-andok.vercel.app)

## Key Capabilities

- **Shadow DOM Widget (`public/sdk/v1/widget.js`)**: Installs with one script tag and isolates widget styles from host CSS inside `#website-agent-widget`.
- **Automatic Intent Routing & Live Page Tracking**: Infers visitor intent directly from every prompt (Q&A retrieval, guidance, same-page `#hash` scrolling, cross-page navigation, or form actions)—with no manual mode dropdown in the chat UI. Continuously tracks `currentPage` (`url`, `path`, `hash`, `title`, `headings`) and `pageTrail` across SPA and full-page navigation, displays a live `Viewing <path>` context pill in the widget header, and resumes cross-page tasks via structured `nav_resume` feedback.
- **Full Widget Window & Bubble Control**: Opens, closes to the bubble, reopens (immediately or after a `300–15000ms` delay), compacts (`340×420`), restores (`420×640`), expands, or applies custom dimensions (`300–760 × 340–860`) via the header resize button (`#btn-resize`), the `resize_widget` model tool, or `window.LittleBob` / `window.WebsiteAgent`.
- **Continuous Multi-Step Browser Automation**: Collects sanitized DOM snapshots (`src/sdk/collector.ts` with `hash` and `sectionAnchors`), navigates across routes, and executes actions (including React controlled inputs) with a configurable animated cursor (`instant`, `fast`, `normal`, `slow`, or `0–3000ms` duration). After actions run, the SDK sends automatic `actionFeedback` continuation turns (up to 6 turns) with fresh page snapshots until all requested steps finish.
- **Configurable Proactive Greeting**: Optionally greets visitors after a configurable delay (`1–120s`) as a teaser callout above the bubble (`teaser`) or by opening the chat panel (`open`), with `{page}` / `{title}` message placeholders and once-per-session control.
- **Live Page Screenshot Vision**: Captures a viewport JPEG screenshot (`modern-screenshot`) on demand or when the model calls `capture_screenshot`, excluding the widget and `[data-agent-ignore]` elements.
- **Voice Input (STT) & Attachments**: Supports speech-to-text microphone input (`SpeechRecognition` with a `MediaRecorder` + Gemini `/api/v1/voice/transcribe` fallback) and drag-and-drop, file-picker, or clipboard-paste attachments (up to 5 files, 5 MB each).
- **Site Indexing & Gemini File Search Store RAG**: Crawls same-origin pages (with SSRF protection and `sitemap.xml` discovery) and uploads pages or documents (`.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.html`) into a **Google Gemini File Search Store** alongside local search fallback.
- **Conversational Admin Control & Session Security**: Lets site owners unlock Admin Mode directly in chat (`"My password is ..."`) or via the widget Settings tab and `/console`. Admin login enforces a 5-attempt / 5-minute brute-force lockout (`HTTP 429`) and a 30-minute idle session timeout.

---

## Quick Start (Embed in 30 Seconds)

Add this single line to your HTML `<head>` or shared layout template:

```html
<script
  defer
  src="https://little-bob-andok.vercel.app/sdk/v1/widget.js"
  data-project-id="your-site-id"
></script>
```

When you self-host Little Bob, replace `https://little-bob-andok.vercel.app` with your host origin. For **cross-origin embeds** (when your website runs on a different domain from the API server), include `data-api-base`:

```html
<script
  defer
  src="https://your-host/sdk/v1/widget.js"
  data-project-id="your-site-id"
  data-api-base="https://your-api-host"
></script>
```

- `data-project-id`: Public project identifier (for example `little_bob_site`; defaults to `website_agent_site` when omitted).
- `data-api-base`: API origin for `/api/v1/*` requests. When omitted, the SDK uses the `src` origin of the `<script>` tag, or `window.location.origin`.

For framework guides (Plain HTML, Next.js App Router, React/Vite, WordPress, Webflow), CSP rules, and troubleshooting, read the [Embedding Guide](docs/EMBEDDING.md).

---

## Local Development (`pnpm`)

### Prerequisites

- **Node.js** 20+
- **pnpm** 12+

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment

Create `.env.local` from `.env.example` and add your keys:

```bash
cp .env.example .env.local
```

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-4-hydrogen
ADMIN_PASSWORD=your_secure_admin_password
```

- `GEMINI_API_KEY`: Enables Google Gemini Interactions API (`ai.interactions.create`), File Search Store RAG, and Gemini speech transcription fallback. Without it, the server runs a deterministic local fallback for offline testing.
- `GEMINI_MODEL`: Model identifier used by `ModelAdapter` (defaults to `gemini-4-hydrogen`).
- `ADMIN_PASSWORD`: Initial fallback admin password when no password hash is stored yet (defaults to `admin`).

### 3. Run Commands

```bash
# Build the SDK bundle (public/sdk/v1/widget.js) and start Next.js dev server
pnpm dev

# Run the Vitest test suite
pnpm test

# Run ESLint across the repository
pnpm lint

# Run TypeScript type checking
pnpm typecheck

# Build the SDK bundle and production Next.js app
pnpm build
```

Open [http://localhost:3000](http://localhost:3000) to view the product site, live interactive form (`/#sandbox`), FAQ (`/#faq`), and Little Bob widget.

---

## Conversational Admin Guide

Little Bob supports full configuration through natural-language chat commands, the widget Settings tab, and the `/console` Admin Console.

### Unlocking, Lockout Protection, and Locking Admin Mode

- **Unlock in chat**: Send a message such as:
  - `"My password is admin"` (or your configured `ADMIN_PASSWORD` / updated password)
  - `"Unlock admin mode with <password>"`
  - Combine login and a command in one message: `"My password is admin, set cursor fast and brand color #059669"`
- **Password redaction**: The widget immediately masks login phrases in the chat UI as `Admin login: ••••••••` and replaces the password with `[REDACTED]` in session history.
- **Brute-force lockout & idle expiry**: Five consecutive failed login attempts lock admin login for **5 minutes** (`HTTP 429` with `retryAfterSeconds`) across chat login, `authenticate_admin`, and `/api/v1/admin/auth`. Unlocked admin sessions automatically expire after **30 minutes** of inactivity.
- **Lock admin mode**: Say `"exit admin mode"` / `"log out admin"` in chat, click the `Admin` badge in the widget header, or click **Lock / Log out** in Settings or `/console`.

### Changing the Admin Password

- **In chat** (when Gemini is active and Admin Mode is unlocked): Ask `"Change admin password to <new-password>"`.
- **In Admin Console**: Open `/console` -> **Security & Access** -> **Change Admin Password**.
- **Via API**: Call `POST /api/v1/admin/auth` with `{ "action": "change_password", "sessionId": "...", "newPassword": "..." }` or `PATCH /api/v1/admin/overview` with `{ "newAdminPassword": "..." }`.
- New passwords are stored as a random 16-byte salted `scrypt` hash in `store.json` (`adminPasswordHash`), overriding `ADMIN_PASSWORD`.

### Live Conversational Commands

Once unlocked, you can send commands in plain language:

| Area | Example Chat Commands |
| --- | --- |
| **Cursor** | `"Make the cursor fast"`, `"Set cursor speed to slow"`, `"Disable animated cursor"` |
| **Branding** | `"Change brand color to #059669"`, `"Set widget title to \"Support Bot\""`, `"Set welcome message to \"Hi! Ask me anything.\""` |
| **Widget Window** | `"Expand widget"`, `"Compact widget"`, `"Close yourself and reopen in 3 seconds"` |
| **Proactive Greeting** | `"Enable proactive greeting after 5 seconds saying Need help on {page}?"`, `"Disable proactive greeting"` |
| **Voice Input** | `"Disable voice input"`, `"Enable microphone voice input"` |
| **AI Instructions** | `"Set custom instructions to always answer in Estonian and stay concise"` |
| **Knowledge & Crawl** | `"Crawl this site"`, `"Reindex website"`, or attach a file and say `"Save attachment to knowledge"` |
| **Status & Lock** | `"Admin status"`, `"Exit admin mode"` |

### Visual Settings Tab & Admin Console

Click the settings gear icon (`⚙`) in the widget header to open the **Settings** tab, or navigate to `/console` when unlocked:

1. Enter the admin password if not already unlocked (shows remaining attempts or a live lockout countdown timer if locked).
2. View **Status** (AI Engine, Site Index, Current Origin).
3. Configure **Appearance** (Widget Title, Welcome Message, Brand Color), **Cursor & Behavior** (Animated Cursor, Cursor Speed preset + `0–3000ms` slider, Show Cursor Label, Require Confirmation, Pause on Close), **Proactive Greeting** (Enable, Delay `1–120s`, Display Style `teaser`/`open`, Message with `{page}`/`{title}`, Once per session), **Voice & Vision** (Microphone Voice Input, Allow Page Screenshots), **AI Instructions**, and **Privacy Rules** (Exclude Selectors, Redact Value Selectors).
4. Manage **Knowledge Base**: click **Index website** to run a crawl job, click **Upload Knowledge File** (`.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.html`, up to 5 MB), or delete indexed sources.
5. Click **Copy Script Tag**, **Save Settings**, or **Lock / Log out**.

---

## Feature Reference & Privacy Controls

### DOM Privacy Attributes & Selectors

| Control | Where to Set | Behavior |
| --- | --- | --- |
| `data-agent-ignore` | HTML attribute on any element or section | Completely excludes the subtree from `elements`, `headings`, `mainText`, `siteLinks`, `sectionAnchors`, and page screenshots. |
| `data-agent-redact` | HTML attribute on an input (for example `data-agent-redact="value"`) | Keeps the field visible for context, but sets `valueExposure: "redacted"`, `presence: "redacted"`, and omits `value` and `options`. |
| `<input type="password">`, `<input type="hidden">` | Standard HTML input types | Automatically redacted with the same rules as `data-agent-redact`. |
| `excludeSelectors` | Widget config / Admin tab | Comma-separated CSS selectors matched with `closest()` and removed from snapshot elements, links, section anchors, and extracted text. |
| `redactSelectors` | Widget config / Admin tab | Comma-separated CSS selectors matched with `matches()` to redact field values. |
| URL query sanitization | Automatic in `collector.ts` | Strips `token`, `code`, `auth`, `key`, `secret`, `password`, and `session` query parameters from `snapshot.url` and `siteLinks`. |

### Public JavaScript API (`window.LittleBob` & `window.WebsiteAgent`)

When `widget.js` loads, it exposes the same SDK instance on both `window.LittleBob` and `window.WebsiteAgent`:

- `LittleBob.open()` / `LittleBob.close()` / `LittleBob.reopen()` — Open, close to bubble, or reopen the widget panel.
- `LittleBob.expand()` / `LittleBob.compact()` / `LittleBob.collapse()` — Apply preset window sizes or collapse to the bubble.
- `LittleBob.resize({ state?, width?, height?, reopenAfterMs? })` — Resize (`'open' | 'close' | 'closed' | 'reopen' | 'compact' | 'default' | 'expanded' | 'collapsed'`), set custom clamped dimensions, or schedule auto-reopen (`300–15000ms`).
- `LittleBob.getCurrentPage()` — Return live `PageContext` (`{ url, path, hash, title, headings, updatedAt }`).
- `LittleBob.sendMessage(text, attachments?)` — Open the widget and send a user turn with optional `AttachmentPayload[]`.
- `LittleBob.stopGeneration()` — Abort the active SSE request.
- `LittleBob.setMode(mode)` — Programmatically override assistant mode (`'auto' | 'answer' | 'guide' | 'assist'`).
- `LittleBob.setConfig(cfg)` — Apply partial `WidgetConfig` overrides live in the browser.
- `LittleBob.getSnapshot()` — Return a fresh `PageSnapshot` of the current page.
- `LittleBob.captureScreenshot()` — Capture and return a scaled JPEG screenshot of the current page.
- `LittleBob.setIdentityEpoch(epoch)` — Record a new auth epoch and reset the private widget session.
- `LittleBob.resetPrivateSession()` — Clear `sessionStorage` (`agent_session_id`, `agent_messages`, `agent_pending_task`, `agent_proactive_shown`), reset admin state, and start a new session.

### Application Routes

| Route | Purpose |
| --- | --- |
| `/` | Product site and built-in interactive demo with live form (`#sandbox`) and expandable FAQ (`#faq`) |
| `/console` | Auth-gated Admin Console (Lock Screen, Overview & Config, Knowledge & Indexing, Action Logs, Security & Access) |
| `/embed-demo.html` | Pure static HTML page demonstrating zero-framework `<script>` embedding |

---

## Vercel & Production Deployment Notes

`src/server/store.ts` supports read-only serverless runtimes such as Vercel (for example `https://little-bob-andok.vercel.app`):

- In test runs (`NODE_ENV === 'test' || !!process.env.VITEST`), disk reads and writes are skipped.
- In production/non-test runs, `store.ts` loads initial seed data from `.data/store.json` if present. When `process.env.VERCEL` is set or `.data/` is not writable, writes automatically fall back to `os.tmpdir()/website-agent-data/store.json` wrapped in `try/catch` guards so read-only filesystems never crash API routes.
- Because serverless `/tmp` storage, the in-memory `sessionStore` `Map`, and the `loginAttempts` lockout map are per-function-instance and ephemeral, use an external persistent store—such as **Upstash Redis**, **Neon Postgres**, or **Vercel Global Config** (Edge Config)—to persist widget configuration, indexed source catalogs, password hashes, lockout counters, and multi-turn session state across cold starts and multiple instances.

---

## License

Little Bob (Website Agent) uses a dual-licensing model:

- **Open Source (GNU AGPL-3.0)**: Free to use, modify, and self-host under the terms of the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`). If you modify this software or deploy a modified version as a network service, you must make the corresponding source code available under AGPL-3.0.
- **Commercial License**: Available for organizations that need proprietary use, private forks, or closed-source distribution without AGPL-3.0 obligations.

---

## Further Documentation

- [Embedding Guide (`docs/EMBEDDING.md`)](docs/EMBEDDING.md) — Plain HTML, Next.js App Router, React/Vite, WordPress/Webflow setup, CORS & CSP, privacy attributes, widget window controls, proactive greetings, starter prompts, and troubleshooting.
- [Architecture Guide (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) — Shadow DOM SDK modules, `/api/v1/*` endpoints, live page tracking & continuous action loop, Gemini Interactions + File Search Store RAG pipeline, SSE event contract, and Vitest test suites.
