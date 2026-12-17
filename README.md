# Little Bob

**Little Bob** is an embeddable AI assistant widget that runs inside an isolated Shadow DOM container (`#website-agent-widget`) on any website. You add one `<script>` tag to give visitors a live assistant that understands the current page, answers questions from indexed site knowledge, and completes browser workflows visibly.

## Key Capabilities

- **Shadow DOM Widget (`public/sdk/v1/widget.js`)**: Installs with one script tag and isolates widget styles from host CSS inside `#website-agent-widget`.
- **Live Page Awareness & Animated Cursor**: Collects sanitized DOM snapshots (`src/sdk/collector.ts`), navigates across routes, and highlights, clicks, selects, checks, and fills forms—including React controlled inputs—with an animated cursor (`instant`, `fast`, `normal`, `slow`, or custom `0–3000ms` duration).
- **Live Page Screenshot Vision**: Captures a viewport JPEG screenshot (`modern-screenshot`) on demand or when the model calls `capture_screenshot`, excluding the widget and `[data-agent-ignore]` elements.
- **Voice Input/Output & Attachments**: Supports speech-to-text via browser `SpeechRecognition` with a `MediaRecorder` + Gemini `/api/v1/voice/transcribe` fallback, text-to-speech (`speechSynthesis` with per-message Speak buttons and Auto-Speak mode), and drag-and-drop, file-picker, or clipboard-paste attachments (up to 5 files, 5 MB each).
- **Site Indexing & Gemini File Search Store RAG**: Crawls same-origin pages (with SSRF protection and `sitemap.xml` discovery) and uploads pages or documents (`.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.html`) into a **Google Gemini File Search Store** alongside local search fallback.
- **Conversational Admin Control**: Lets site owners unlock Admin Mode directly inside the chat (`"My password is ..."`) or via the visual Admin tab (`⚙`) to customize branding, cursor speed, voice, custom instructions, privacy selectors, and knowledge sources in real time.

---

## Quick Start (Embed in 30 Seconds)

Add this single line to your HTML `<head>` or shared layout template:

```html
<script defer src="https://your-host/sdk/v1/widget.js" data-project-id="your-site-id"></script>
```

For **cross-origin embeds** (when your site runs on a different domain from the Little Bob API server), include `data-api-base`:

```html
<script
  defer
  src="https://your-host/sdk/v1/widget.js"
  data-project-id="your-site-id"
  data-api-base="https://your-api-host"
></script>
```

- `data-project-id`: Public project identifier (defaults to `little_bob_site`).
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

- `GEMINI_API_KEY`: Enables Google Gemini Interactions API (`ai.interactions.create`), File Search Store RAG, and Gemini voice transcription fallback. Without it, the server runs a deterministic local fallback for offline testing.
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

Open [http://localhost:3000](http://localhost:3000) to view the product site, live interactive form (`/#sandbox`), FAQ (`/#faq`), and embedded widget.

---

## Conversational Admin Guide

Little Bob supports full configuration through natural-language chat commands as well as a visual Admin tab.

### Unlocking and Locking Admin Mode

- **Unlock in chat**: Send a message such as:
  - `"My password is admin"` (or your configured `ADMIN_PASSWORD` / updated password)
  - `"Unlock admin mode with <password>"`
  - Combine login and a command in one message: `"My password is admin, set cursor fast and brand color #059669"`
- **Password redaction**: The widget immediately masks login phrases in the chat UI as `Admin login: ••••••••` and replaces the password with `[REDACTED]` in session history.
- **Lock admin mode**: Say `"exit admin mode"` / `"log out admin"` in chat, or click the yellow `Admin` badge in the widget header.

### Changing the Admin Password

- **In chat** (when Gemini is active and Admin Mode is unlocked): Ask `"Change admin password to <new-password>"`.
- **Via API**: Call `POST /api/v1/admin/auth` with `{ "action": "change_password", "sessionId": "...", "newPassword": "..." }` or `PATCH /api/v1/admin/overview` with `{ "newAdminPassword": "..." }`.
- New passwords are stored as a random 16-byte salted `scrypt` hash in `store.json` (`adminPasswordHash`), overriding `ADMIN_PASSWORD`.

### Live Conversational Commands

Once unlocked, you can send commands in plain language:

| Area | Example Chat Commands |
| --- | --- |
| **Cursor** | `"Make the cursor fast"`, `"Set cursor speed to slow"`, `"Disable animated cursor"` |
| **Branding** | `"Change brand color to #059669"`, `"Set widget title to \"Support Bot\""`, `"Set welcome message to \"Hi! Ask me anything.\""` |
| **Voice** | `"Enable auto speak"`, `"Disable auto speak"` |
| **AI Instructions** | `"Set custom instructions to always answer in Estonian and stay concise"` |
| **Knowledge & Crawl** | `"Crawl this site"`, `"Reindex website"`, or attach a file and say `"Save attachment to knowledge"` |
| **Status & Lock** | `"Admin status"`, `"Exit admin mode"` |

### Visual Admin Settings Tab

Click the gear icon (`⚙`) in the widget header to open the **Admin** tab:

1. Enter the admin password if not already unlocked.
2. View **Status** (Active Model, Current Origin).
3. Configure **Appearance** (Widget Title, Welcome Message, Brand Color), **Cursor & Behavior** (Animated Cursor, Cursor Speed preset + `0–3000ms` slider, Show Cursor Label, Require Confirmation, Pause on Close), **Voice & Vision** (Voice Enabled, Auto-Speak Replies, Speech Rate `0.5–2.0x`, Allow Page Screenshots), **AI Instructions**, and **Privacy Rules** (Exclude Selectors, Redact Value Selectors).
4. Manage **Knowledge Base**: click **Index website** to run a crawl job, click **Upload Knowledge File** (`.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.html`, up to 5 MB), or delete indexed sources.
5. Click **Copy Script Tag** or **Save Settings**.

---

## Feature Reference & Privacy Controls

### DOM Privacy Attributes & Selectors

| Control | Where to Set | Behavior |
| --- | --- | --- |
| `data-agent-ignore` | HTML attribute on any element or section | Completely excludes the subtree from `elements`, `headings`, `mainText`, `siteLinks`, and page screenshots. |
| `data-agent-redact` | HTML attribute on an input (for example `data-agent-redact="value"`) | Keeps the field visible for context, but sets `valueExposure: "redacted"`, `presence: "redacted"`, and omits `value` and `options`. |
| `<input type="password">`, `<input type="hidden">` | Standard HTML input types | Automatically redacted with the same rules as `data-agent-redact`. |
| `excludeSelectors` | Widget config / Admin tab | Comma-separated CSS selectors matched with `closest()` and removed from snapshot elements, links, and extracted text. |
| `redactSelectors` | Widget config / Admin tab | Comma-separated CSS selectors matched with `matches()` to redact field values. |
| URL query sanitization | Automatic in `collector.ts` | Strips `token`, `code`, `auth`, `key`, `secret`, `password`, and `session` query parameters from `snapshot.url` and `siteLinks`. |

### Public JavaScript API (`window.LittleBob (alias `window.WebsiteAgent`)`)

When `widget.js` loads, it exposes `window.LittleBob (alias `window.WebsiteAgent`)`:

- `WebsiteAgent.open()` — Opens the widget panel.
- `WebsiteAgent.close()` — Closes the panel and hides the cursor when `pauseOnClose` is enabled.
- `WebsiteAgent.sendMessage(text, attachments?)` — Opens the widget and sends a user turn with optional `AttachmentPayload[]`.
- `WebsiteAgent.stopGeneration()` — Aborts the active SSE request.
- `WebsiteAgent.setMode(mode)` — Switches assistant mode (`'auto' | 'answer' | 'guide' | 'assist'`).
- `WebsiteAgent.setConfig(cfg)` — Applies partial `WidgetConfig` overrides live in the browser.
- `WebsiteAgent.getSnapshot()` — Returns a fresh `PageSnapshot` of the current page.
- `WebsiteAgent.captureScreenshot()` — Captures and returns a scaled JPEG screenshot of the current page.
- `WebsiteAgent.setIdentityEpoch(epoch)` — Records a new auth epoch and resets the private widget session.
- `WebsiteAgent.resetPrivateSession()` — Clears `sessionStorage` (`agent_session_id`, `agent_messages`, `agent_pending_task`), resets admin state, and starts a new session.

### Application Routes

| Route | Purpose |
| --- | --- |
| `/` | Product site and built-in interactive demo with live form (`#sandbox`) and expandable FAQ (`#faq`) |
| `/console` | Admin Console displaying embed snippet, active engine and site index status, live widget config, indexed sources, and action logs |
| `/embed-demo.html` | Pure static HTML page demonstrating zero-framework `<script>` embedding |

---

## Vercel & Production Deployment Notes

`src/server/store.ts` supports read-only serverless runtimes such as Vercel:

- In test runs (`NODE_ENV === 'test' || !!process.env.VITEST`), disk reads and writes are skipped.
- In production/non-test runs, `store.ts` loads initial seed data from `.data/store.json` if present. When `process.env.VERCEL` is set or `.data/` is not writable, writes automatically fall back to `os.tmpdir()/website-agent-data/store.json` wrapped in `try/catch` guards so read-only filesystems never crash API routes.
- Because serverless `/tmp` storage and the in-memory `sessionStore` `Map` are ephemeral per function instance, use an external persistent store—such as **Upstash Redis**, **Neon Postgres**, or **Vercel Global Config** (Edge Config)—to persist widget configuration, indexed source catalogs, password hashes, and multi-turn session state across cold starts and multiple instances.

---

## License

Little Bob uses a dual-licensing model:

- **Open Source (GNU AGPL-3.0)**: Free to use, modify, and self-host under the terms of the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`). If you modify Little Bob or deploy a modified version as a network service, you must share the corresponding source code under AGPL-3.0.
- **Commercial License**: Available for organizations that need proprietary use, private forks, or closed-source distribution without AGPL-3.0 obligations.

---

## Further Documentation

- [Embedding Guide (`docs/EMBEDDING.md`)](docs/EMBEDDING.md) — Plain HTML, Next.js App Router, React/Vite, WordPress/Webflow setup, CORS & CSP, privacy attributes, starter prompts, and troubleshooting.
- [Architecture Guide (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) — Shadow DOM SDK modules, `/api/v1/*` endpoints, Gemini Interactions + File Search Store RAG pipeline, SSE event contract, and Vitest test suites.
