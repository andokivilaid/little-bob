# Embedding Guide

Use this guide to embed **Little Bob** (Website Agent) on any site with one `<script>` tag, configure cross-origin API calls, protect sensitive fields, control the widget window, configure proactive greetings, and manage settings via chat.

---

## 1. Framework Integration Recipes

Replace `https://little-bob-andok.vercel.app` with your own Website Agent host if self-hosting, and replace `your-site-id` with your project ID.

### Plain HTML

Place the script in `<head>` (with `defer`) or before `</body>`. See [`public/embed-demo.html`](../public/embed-demo.html) for a working static page example.

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>My Site</title>
    <script
      defer
      src="https://little-bob-andok.vercel.app/sdk/v1/widget.js"
      data-project-id="your-site-id"
    ></script>
  </head>
  <body>
    <h1>Welcome</h1>
  </body>
</html>
```

### Next.js App Router

Add the `<script>` tag in your root `src/app/layout.tsx` (as in this repository) or load it with `next/script`:

```tsx
// Option A: Standard script tag in app/layout.tsx
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <script
          defer
          src="https://little-bob-andok.vercel.app/sdk/v1/widget.js"
          data-project-id="your-site-id"
        ></script>
      </body>
    </html>
  );
}
```

```tsx
// Option B: next/script in app/layout.tsx
import Script from 'next/script';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Script
          src="https://little-bob-andok.vercel.app/sdk/v1/widget.js"
          strategy="afterInteractive"
          data-project-id="your-site-id"
        />
      </body>
    </html>
  );
}
```

### React / Vite

For Vite or Create React App SPAs, add the tag inside `index.html` before `</body>`:

```html
<!doctype html>
<html lang="en">
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
    <script
      defer
      src="https://your-host/sdk/v1/widget.js"
      data-project-id="your-site-id"
      data-api-base="https://little-bob-andok.vercel.app"
    ></script>
  </body>
</html>
```

The SDK hooks `history.pushState`, `history.replaceState`, `popstate`, and `hashchange` plus `<title>` changes. Navigation across client-side routes automatically updates `#page-context-pill`, syncs `currentPage` and `pageTrail` to `/api/v1/sessions`, resets element IDs, and resumes pending multi-step tasks.

### WordPress

Add the snippet in your theme footer (`footer.php`) or enqueue it in `functions.php`:

```php
function little_bob_enqueue_widget() {
  wp_enqueue_script(
    'website-agent-widget',
    'https://little-bob-andok.vercel.app/sdk/v1/widget.js',
    array(),
    null,
    true
  );
}
add_action('wp_enqueue_scripts', 'little_bob_enqueue_widget');

add_filter('script_loader_tag', function ($tag, $handle, $src) {
  if ($handle !== 'website-agent-widget') return $tag;
  return '<script defer src="' . esc_url($src) . '" data-project-id="your-site-id" data-api-base="https://little-bob-andok.vercel.app"></script>' . "\n";
}, 10, 3);
```

### Webflow

1. Open **Site Settings -> Custom Code -> Footer Code**.
2. Paste:
   ```html
   <script
     defer
     src="https://little-bob-andok.vercel.app/sdk/v1/widget.js"
     data-project-id="your-site-id"
     data-api-base="https://little-bob-andok.vercel.app"
   ></script>
   ```
3. Save and publish the site.

---

## 2. CORS & Cross-Origin `data-api-base` Setup

### How `widget.js` Resolves Endpoints

In `src/sdk/index.ts`, the SDK resolves configuration attributes from `document.currentScript` or `script[src*="widget.js"]`:

- `data-project-id`: Public project identifier (for example `little_bob_site`). Defaults to `website_agent_site`.
- `data-api-base`: Origin used for all `/api/v1/*` requests (`/sessions`, `/messages`, `/action-results`, `/admin/*`, `/voice/transcribe`).
  - If `data-api-base` is set, the SDK uses it directly (omit any trailing slash, e.g. `https://little-bob-andok.vercel.app`).
  - If omitted, the SDK falls back to `new URL(script.src).origin`, or `window.location.origin` if `script.src` is unavailable.

Use `data-api-base` whenever `widget.js` is loaded from a CDN, static host, or async script loader while your Next.js API server runs on another origin.

### Server CORS Headers

The Little Bob backend enables CORS for `/api/v1/:path*` in both `next.config.ts` and `src/middleware.ts`:

- `Access-Control-Allow-Origin: *`
- `Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS`
- `Access-Control-Allow-Headers: X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Authorization, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, X-Session-Id`
- Automatic `OPTIONS` preflight `200` response in `src/middleware.ts`

### Content Security Policy (CSP)

If your host website sets a strict `Content-Security-Policy` header, allow your Little Bob script and API origins:

```text
script-src 'self' https://little-bob-andok.vercel.app;
connect-src 'self' https://little-bob-andok.vercel.app;
img-src 'self' data: blob:;
```

`img-src data:` is needed so attached images and captured page screenshot thumbnails render inside the widget.

---

## 3. Privacy Attributes & Session Isolation

### `data-agent-ignore`

Add `data-agent-ignore` to any element or container that the assistant must never read or capture:

```html
<section data-agent-ignore>
  <h3>Internal Ops Notes</h3>
  <input name="internalNotes" value="Confidential review" />
</section>
```

Effects in `src/sdk/collector.ts` and `src/sdk/screenshot.ts`:
- Excluded from `snapshot.elements`, `snapshot.headings`, `snapshot.mainText`, `snapshot.siteLinks`, and `snapshot.sectionAnchors`.
- Omitted from `capturePageScreenshot()` DOM rendering.

### `data-agent-redact`

Add `data-agent-redact="value"` (or `data-agent-redact`) to inputs whose values must remain private while keeping the field structure visible:

```html
<input
  name="webhookSecret"
  placeholder="whsec_..."
  data-agent-redact="value"
/>
```

Effects:
- Field remains in `snapshot.elements` with `valueExposure: "redacted"` and `presence: "redacted"`.
- `value` and `options` are omitted before transmission.
- `<input type="password">` and `<input type="hidden">` receive the same redaction automatically.

### Admin Privacy Selectors (`excludeSelectors` & `redactSelectors`)

When you cannot edit host HTML templates directly, set CSS selectors in Settings / `/console` or via `PATCH /api/v1/admin/overview`:

- `excludeSelectors`: Comma-separated selectors (e.g. `.private-notes, #internal-sidebar`). Any element matching `el.closest(selector)` is omitted from snapshots, section anchors, and text extraction.
- `redactSelectors`: Comma-separated selectors (e.g. `input[name="webhookSecret"], .secret-field`). Any matching field has its value redacted.

### Resetting Sessions on User Login / Logout

When a user logs in or switches accounts on your site, call `setIdentityEpoch` or `resetPrivateSession` so the previous user's conversation, proactive greeting flag, and admin state are cleared:

```js
window.LittleBob?.setIdentityEpoch(Date.now());
```

---

## 4. Proactive Greeting, Starter Prompts & Widget Controls

### Configuring Proactive Greetings

Little Bob can greet visitors automatically after a configurable delay on a page (`proactiveEnabled`, off by default):

- `proactiveEnabled`: `boolean` (default `false`)
- `proactiveDelaySeconds`: `number` (`1–120`, default `5`)
- `proactiveMode`: `'teaser'` (shows `#proactive-callout` popup above the bubble) or `'open'` (opens the chat panel and appends the message)
- `proactiveMessage`: `string` (supports `{page}` for pathname and `{title}` for document title)
- `proactiveOncePerSession`: `boolean` (default `true`; tracks `agent_proactive_shown` in `sessionStorage`)

Configure these fields in the widget **Settings** drawer, in `/console` (**Overview & Config -> Proactive Greeting**), or in chat (for example `"Enable proactive greeting after 5 seconds saying Need help on {page}?"`).

### Default Starter Prompts

New chats show three clickable chips defined in `DEFAULT_STARTER_PROMPTS` (`src/shared/contracts.ts`):

1. `How do I install this widget?`
2. `Fill out the request form on this page`
3. `Take a screenshot of this page`

### Customizing Starter Prompts

Update `starterPrompts` (along with `welcomeMessage`, `brandColor`, `widgetTitle`, and `customInstructions`) in three ways:

1. **Via Conversational Admin** (with `GEMINI_API_KEY` set):
   > `"My password is admin, set starter prompts to ['Check pricing plans', 'Fill out the request form', 'Contact support']"`
2. **Via REST API**:
   ```bash
   curl -X PATCH https://little-bob-andok.vercel.app/api/v1/admin/overview \
     -H "Content-Type: application/json" \
     -d '{
       "widgetTitle": "Little Bob",
       "brandColor": "#1d4ed8",
       "starterPrompts": [
         "How do I install this widget?",
         "Fill out the request form on this page",
         "Take a screenshot of this page"
       ]
     }'
   ```
3. **At Runtime in Host Page JavaScript**:
   ```js
   window.LittleBob?.setConfig({
     widgetTitle: 'Acme Guide',
     brandColor: '#059669',
     starterPrompts: ['Compare plans', 'Start onboarding'],
   });
   ```

### Triggering Prompts & Controlling the Widget Window

Both `window.LittleBob` and `window.WebsiteAgent` expose the full widget API (and Little Bob routes user intent automatically without a manual mode dropdown):

```html
<button onclick="window.LittleBob?.open(); window.LittleBob?.sendMessage('Fill out the request form on this page');">
  Fill Form with Little Bob
</button>
```

Open, close, reopen, resize, or inspect live page state programmatically (or let the model call `resize_widget`):

```js
window.LittleBob?.open();
window.LittleBob?.close();
window.LittleBob?.reopen();
window.LittleBob?.compact();                            // 340x420
window.LittleBob?.expand();                             // up to 680px wide, 84vh tall
window.LittleBob?.collapse();                           // closes to bubble
window.LittleBob?.resize({ state: 'default' });         // 420x640
window.LittleBob?.resize({ width: 520, height: 700 });
window.LittleBob?.resize({ state: 'closed', reopenAfterMs: 3000 });
const page = window.LittleBob?.getCurrentPage();
```

Users can also toggle between `default` and `expanded` using the header resize button (`#btn-resize`). Non-collapsed sizes persist in `sessionStorage` (`agent_widget_size`).

---

## 5. Conversational Admin Playbook

Site owners do not need to leave the page to configure Little Bob:

1. **Open the widget** and send:
   `My password is <your-password>` (defaults to `ADMIN_PASSWORD` or `admin`).
   - The UI masks your message as `Admin login: ••••••••` and unlocks the `Admin` pill in the header.
   - Five failed login attempts trigger a **5-minute lockout** (`HTTP 429`), and unlocked sessions expire automatically after **30 minutes** of inactivity.
2. **Configure style, cursor & proactive greeting**:
   - `"Change brand color to #1d4ed8 and set cursor speed to fast"`
   - `"Set widget title to \"Little Bob\" and welcome message to \"How can I help?\""`
   - `"Enable proactive greeting after 8 seconds saying Welcome to {title}!"`
3. **Configure voice input & instructions**:
   - `"Disable voice input"` or `"Enable microphone voice input"`
   - `"Set custom instructions to keep answers under 3 sentences"`
4. **Update site knowledge**:
   - `"Crawl this site"` (runs `KnowledgeAdapter.crawlOrigin` from the current origin)
   - Attach a `.pdf`, `.md`, `.txt`, `.csv`, `.json`, or `.html` file and send `"Save attachment to knowledge"`
5. **Rotate password & lock**:
   - `"Change admin password to <new-password>"`
   - `"Exit admin mode"` (or click the `Admin` pill in the header)

You can also click the settings gear icon (`⚙`) to manage options visually in the **Settings** tab (including the `0–3000ms` cursor duration slider, Proactive Greeting settings, privacy selectors, and source deletions), or open `/console` while unlocked for the full 4-tab Admin Console.

---

## 6. Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Bubble does not render | `public/sdk/v1/widget.js` was not built, wrong `src` URL, or CSP blocked the script. | Run `pnpm build:sdk` (or `pnpm build`), verify `src` returns HTTP `200`, and allow the script origin in CSP `script-src`. |
| `"Failed to reach agent service."` | Cross-origin embed missing `data-api-base`, server down, or CSP `connect-src` blocking requests. | Set `data-api-base="https://little-bob-andok.vercel.app"` (or your host) on `<script>` and allow that origin in `connect-src`. |
| Assistant says it cannot see a form field | Field is inside `[data-agent-ignore]`, matched by `excludeSelectors`, or inside a cross-origin `<iframe>`. | Remove `data-agent-ignore` / adjust `excludeSelectors`. Cross-origin iframes cannot be inspected due to browser same-origin policy. |
| Form submits are paused | `requireConfirmation` is `true` (default). | Click **Approve** on the confirmation card in chat, or disable `requireConfirmation` in Settings / `/console`. |
| Voice mic shows permission or unsupported error | Browser requires HTTPS (or `localhost`) for microphone access, or `SpeechRecognition` is unavailable without `GEMINI_API_KEY`. | Serve over HTTPS, allow microphone permission, and set `GEMINI_API_KEY` for `/api/v1/voice/transcribe` fallback. |
| Admin login shows `"Too many failed attempts"` | 5 consecutive failed password attempts triggered the 5-minute lockout (`HTTP 429`). | Wait for the countdown timer (`retryAfterSeconds`) to expire before trying again. |
| Proactive greeting does not appear | `proactiveEnabled` is `false`, panel was already opened, or `agent_proactive_shown` is already set for the session. | Enable `proactiveEnabled` in Settings or `/console`, or call `LittleBob.resetPrivateSession()` to test again. |
| Page screenshot is blank or misses images | Cross-origin images without CORS headers, or elements marked `data-agent-ignore`. | Serve page assets with `Access-Control-Allow-Origin` or use same-origin images. |
| Settings revert on Vercel | Ephemeral `/tmp` fallback in `src/server/store.ts` resets across cold starts/instances. | Connect durable storage (Upstash Redis, Neon Postgres, or Vercel Global Config) for production multi-instance state. |

---

## 7. License

Little Bob (Website Agent) is free open-source software licensed under the [GNU Affero General Public License v3.0](../LICENSE) (`AGPL-3.0-only`). Organizations that embed or deploy modified versions in closed-source or proprietary environments can also request a commercial license.
