# Website Agent Specification

**Product and technical specification, version 1.0**  
**Prepared: 10 December 2026**  
**Status: implementation proposal. The product described here has not yet been built.**

## 1. Product definition

Build an embeddable AI assistant that a website owner installs with one JavaScript snippet. The assistant appears as a chat bubble, understands the visitor's current page and permitted form state, answers questions, and visibly operates the website through navigation, scrolling, clicks and form filling. The owner can also enable a background crawl that builds searchable knowledge and a navigation map from the site's public pages and documents.

The visitor uses one conversation for both questions and actions. For example: “Find the travel insurance conditions, explain the exclusions, then help me complete the application.” The assistant searches the indexed documents, links its explanation to sources, opens the application, identifies fields already completed, asks for missing information, and fills the form in the visitor's actual browser tab.

“Any website” means an owner-controlled website that can load the snippet and exposes usable HTML elements. The base integration must be framework independent. Complex controls may require adapters; browser isolation and authentication still apply. The product must advertise this compatibility boundary rather than promise universal control of every embedded application.

This specification defines a new product. Named providers are optional implementation choices, not claims that a previously mentioned chatbot already supplies the complete feature set. Requirements expressed as “must” are release requirements; numerical budgets below are proposed targets to validate during implementation.

### Core outcomes

- Install once in a site's shared template or application entry point and expose the bubble throughout installed pages.
- Understand the current URL, page content, controls, navigation, form completeness and allowed current field values.
- Operate visibly in the visitor's existing tab and authenticated website session.
- Continue a task across client-side routes, full page reloads and user-directed navigation.
- Optionally discover, extract, index and refresh permitted website pages and PDFs.
- Keep live personal context separate from shared website knowledge.
- Support interchangeable model, crawler and retrieval providers, including a self-hosted deployment.

### Scope of the first release

Include chat, live page inspection, native HTML forms, visible actions, same-origin navigation, task interruption, public website crawling, text PDF ingestion, grounded answers, an owner console and basic operational monitoring. Build and verify generic support on static HTML, a server-rendered site, React and Vue/Nuxt examples.

Later releases can add authenticated crawling, richer custom-control adapters, OCR for scanned PDFs, multiple connected origins, registered application actions and optional GitHub-derived route descriptions. These are separate increments, not prerequisites for a useful assistant.

## 2. User experience and installation

### Website owner setup

1. Register a project and prove control of its allowed origin using a verified administrative integration, DNS record or verification file.
2. Select branding, languages, allowed paths, excluded content, model provider and action policy.
3. Optionally select “Index my public website,” supply sitemap or seed URLs, include linked PDFs, and set a crawl budget and refresh policy.
4. Install the generated script globally and complete the compatibility check on representative pages.
5. Review the crawl report, source previews and example questions before enabling site-wide knowledge for visitors.

Illustrative installation contract, to be implemented by this product:

```html
<script
  defer
  src="https://agent.example/sdk/v1/widget.js"
  data-project-id="site_public_identifier"
></script>
```

The URL is illustrative. The project identifier is public and grants no administrative permission. Provider credentials and crawler authorization stay on the backend. The owner must permit the actual script and API origins in the site's Content Security Policy. Self-hosting serves the same SDK and API from owner-selected addresses.

On traditional sites, the snippet belongs in a shared template that renders on every relevant page. On an SPA, it loads once in the application shell. Installing on only one standalone page does not install it elsewhere. Each additional origin requires its own verified installation and explicit handoff configuration.

### Visitor interaction

Opening the bubble shows what the assistant can do and a clear indication when page assistance is active. The visitor can ask questions without starting an action task. Once a task is requested, the bubble reports short observable steps such as “Opening your application” and “Filling your email address.” The page scrolls to the target, briefly highlights it, then performs the action.

Provide Stop, Pause and Resume controls that remain reachable. Manual interaction with the page pauses conflicting automation so the assistant does not overwrite a visitor's work. Closing the bubble pauses active work by default; the owner can explicitly configure another behavior. Do not trap focus or prevent ordinary browsing.

Use a lightweight highlight or optional animated pointer. This is a visual indicator, not movement of the operating system's cursor. Programmatic clicks and dispatched events are not equivalent to every trusted human gesture; see [MDN's event trust documentation](https://developer.mozilla.org/en-US/docs/Web/API/Event/isTrusted).

### Modes

| Mode | Visitor experience |
| --- | --- |
| Answer | Explain the current page or search permitted indexed content. |
| Guide | Highlight the next control and let the visitor interact. |
| Assist | Execute the requested navigation and filling task visibly within its authorized scope. |

The visitor can switch modes without losing the conversation. Guide mode is also the fallback when a control cannot be operated reliably.

## 3. System architecture

The system has a browser runtime, an agent service and an optional indexing service. The browser remains the source of truth for what is currently rendered. The indexing service supplies broader knowledge and route discovery. The model proposes actions; deterministic application code decides whether and how to execute them.

| Component | Responsibility |
| --- | --- |
| Embed loader and chat UI | Load configuration, render an isolated widget, stream responses and expose visitor controls. |
| Page context collector | Extract bounded, sanitized descriptions of page content, controls and permitted form state. |
| Action executor | Resolve live element references, enforce local checks, highlight targets and execute defined actions. |
| Agent service | Manage conversation, call models and search tools, enforce project and identity policies, track task state. |
| Crawl worker | Discover allowed sources, render when needed, extract content and produce indexing jobs. |
| Search adapter | Index or query content using the selected provider and normalize sources and results. |
| Application database | Store project configuration, source catalog, access rules, crawl jobs, conversations and action records. |
| Object storage | Store permitted extracted documents and optional originals for reproducible reindexing. |
| Owner console | Manage installations, compatibility, sources, refreshes, policies, budgets and quality checks. |

The DOM bridge must execute in the host page. A chat interface hosted entirely in a cross-origin iframe cannot inspect the parent page by itself. Use a host-page bridge even if the visual UI is iframe based. Cross-origin DOM access is constrained by the [browser's same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy).

Use Shadow DOM for widget style isolation where suitable; it is not a security boundary. Do not expose a generic “run JavaScript” tool to the model. The action executor accepts only validated operations with bounded arguments and current page references.

### Three independent sources of context

| Context | Contents and lifetime |
| --- | --- |
| Live page state | Current URL, visible content, controls and task-relevant form values; short-lived and scoped to the visitor and tab. |
| Site map | Canonical routes, titles, link relationships, page purpose and authorized workflow descriptions; versioned by project. |
| Searchable knowledge | Extracted pages and documents with source links, dates, language and access scope; refreshed by the indexing pipeline. |

Conversation history is a fourth, separate record. Do not automatically turn chat messages, private page snapshots or form values into shared knowledge. The model receives only the current task's relevant context and retrieved passages, not the entire site on every turn.

## 4. Live page awareness

### Required observation

The collector must report the sanitized URL, origin, path, title, page language, viewport, scroll position, active dialog, relevant headings and content. Query parameters and fragments are filtered before transmission because they can contain identifiers or tokens. Functional hash routes remain distinguishable; filtering must not collapse distinct application routes.

For relevant interactive elements, collect an opaque element ID, tag or semantic role, accessible label, visible text, permitted destination, enabled state, readonly state, visibility and form association. Record whether an element is merely outside the viewport or actually hidden. Give preference to headings, navigation and forms near the task, with paginated inspection for the rest of a large page.

Observe labels, placeholders, selected options, checkbox/radio state, required fields, validation errors and displayed completion messages. Accessible names may be derived from labels and ARIA attributes where available; do not claim access to the browser's complete privileged accessibility tree.

### Form values

Read live DOM properties instead of assuming the original HTML contains the current user-entered value. The input `value` property represents the current value; see [MDN's input value reference](https://developer.mozilla.org/en-US/docs/Web/API/HTMLInputElement/value).

Use explicit states: empty, filled, redacted and unavailable. A missing value must never be treated as an empty value. For permitted ordinary fields, send the current value only when needed for the active task. For excluded fields, omit the value and, where allowed, report only that the field is populated.

Passwords, authentication codes, payment security codes, hidden security tokens and configured sensitive regions must not be sent to a model or analytics endpoint. Do not inspect browser password stores, cookies, application storage or network traffic to enrich page context. Selected local files remain under the visitor's control; a snippet cannot silently obtain arbitrary files from the visitor's disk.

Owner-defined attributes provide explicit integration hooks:

```html
<section data-agent-ignore>Private internal notes</section>
<input name="personalCode" data-agent-redact="value">
<button data-agent-id="start-quote">Get a quote</button>
```

These are proposed attributes for this SDK. Exclusion takes precedence over relevance. Separate schema fields must indicate whether a value was omitted, unavailable or deliberately redacted.

### Updating context

Build an initial snapshot after the page is usable, then refresh it on relevant DOM changes, input/change events, route transitions, dialog changes and action completion. Use a debounced observer and bounded extraction so a busy page does not generate continuous model requests. [MutationObserver](https://developer.mozilla.org/en-US/docs/Web/API/MutationObserver) supplies DOM-change notifications; event listeners and fresh reads are also needed for form properties and application state.

Re-read values immediately before and after a form action. Browser autofill and application scripts may change a value between observations. Never overwrite a value that changed after the model prepared its action without reconciling the change.

For SPA routes, prefer optional framework hooks and otherwise observe history operations, `popstate` and `hashchange` without breaking existing handlers. `pushState` and `replaceState` do not themselves emit `popstate`; see [MDN's history-event guidance](https://developer.mozilla.org/en-US/docs/Web/API/Window/popstate_event). New route snapshots must wait for relevant content to render, not merely for the address bar to change.

## 5. Visible action execution

### Required action tools

| Tool | Behavior |
| --- | --- |
| inspect_page / inspect_element | Return a fresh bounded description, including validation and readiness. |
| navigate | Open an allowed route in the current tab and verify the destination. |
| scroll_to / highlight | Bring the target into view and show what the assistant is referring to. |
| click | Activate one live, enabled target through a supported interaction path. |
| fill | Set an authorized value in a supported input, textarea or editable control. |
| select / set_checked | Choose an option or set a boolean state explicitly, avoiding blind toggles. |
| wait_for | Wait for a bounded, observable condition such as a dialog or validation result. |
| submit_form | Submit the intended form when its effect is authorized and verify the outcome. |
| search_site | Retrieve permitted website or document evidence through the backend. |

Support native text, email, telephone, number and date inputs, textareas, selects, radios and checkboxes in the first release. Date formats, masks, asynchronous validation and dependent fields require careful handling. Rich editors, custom date pickers and nonstandard dropdowns use tested adapters or guide mode.

### Action loop

1. Observe the current page and obtain a fresh snapshot revision.
2. Interpret the visitor's request using live state and any necessary search evidence.
3. Propose the next action with a target reference and expected outcome.
4. Validate authorization, origin, page revision, target identity, field state and action policy.
5. Scroll and highlight the target, then perform the action visibly.
6. Observe the resulting page and validate its postcondition.
7. Continue, explain a failure, or request missing information. Stop when the task is complete.

Execute actions sequentially by default. A prevalidated group of ordinary field fills is allowed only if user edits, validation changes or page transitions interrupt the group. Re-resolve targets after a rerender. Never reuse an element handle from a previous document or click a similarly named replacement without checking its identity.

“Click dispatched” and “task succeeded” are different outcomes. A form submission succeeds only when the website displays a suitable confirmation or a registered application integration returns a verified result. An unchanged page or network timeout is not proof of failure or success.

### Framework correctness and action authorization

Filling a control must update the application's actual state, not just its appearance. Use tested native setters and events for supported controls, with framework adapters where necessary, then verify both the rendered value and expected application response. Do not use direct DOM edits that the framework immediately overwrites.

Navigation, reading and ordinary task-requested filling should proceed without repeated questions. Use the user's existing authorization for the current task. For a submission, purchase, deletion, autosaving account change or other material side effect, determine whether that exact effect is already authorized. If it is not, present the concrete action and relevant values once before proceeding. Changed recipients, amounts or destinations invalidate earlier approval. A generic click may have side effects and must pass the same checks as a named submission tool.

Unknown write effects require a registered action definition or a clear visitor review. The model's guess about a button label is insufficient evidence that an action is harmless. Where the product cannot determine an action's effect, it should explain that limit and offer guide mode.

### Failure and interruption

Return explicit outcomes such as success, blocked, stale target, ambiguous target, user interrupted, timeout and outcome unknown. Retry safe observations and known idempotent navigation within a bounded budget. Do not automatically repeat an uncertain submission. Reconcile against a completion page or registered operation status first.

Support local undo only for reversible field edits whose prior value is still applicable and that have not triggered a server-side write. Do not promise to undo a purchase, email, submission or other external effect.

## 6. Navigation and session continuity

For client-side navigation, retain one widget and conversation while invalidating obsolete page references. For full document navigation, checkpoint the task on the backend, retain only a tab-scoped session reference locally, and restore the widget on the destination page. Obtain a fresh snapshot before continuing. If the destination lacks the snippet, automatic operation ends there and the task must not be reported as completed.

Track document ID, navigation ID, snapshot revision, task ID, action ID and authenticated identity epoch separately. A back/forward restoration, login change or page replacement may invalidate part of the task even if the URL looks unchanged. Avoid putting private state or session credentials in URLs.

Use a single execution lease per task and tab. Two tabs may have separate conversations, but they must not both execute the same action queue. Store durable task status on the backend; local storage of raw form data is not required for continuity. A transient server connection failure pauses action execution and leaves the ordinary website usable.

Persist an action record before dispatch. The browser acknowledges execution when possible. A crash or navigation between execution and acknowledgement leaves an uncertain outcome. Do not claim exactly-once execution for arbitrary DOM actions. Use application-supported idempotency keys for registered writes and otherwise reconcile observable outcomes before resuming.

Pause new actions when the tab becomes hidden by default. Stopping a task cancels queued steps immediately; an operation already submitted to the website may still finish. Explain that specific outcome instead of implying Stop reversed it.

## 7. Authentication and data boundaries

The snippet uses the page available in the visitor's existing website session. It does not need the visitor's password or an administrator account to operate ordinary accessible controls. The website's server must continue to authorize every protected operation.

Reading and operating the currently rendered page does not itself require sharing account credentials. For private-context continuity and automated resumption, however, the site must supply a reliable login/logout/account-switch signal, such as a proposed `setIdentityEpoch` or `resetPrivateSession` SDK hook. A generic snippet cannot infer every identity change in an arbitrary application. Without that hook, disable private-context continuity and automatic resumption; do not promise identity-safe persistence from URL observation alone.

A separate trusted backend integration is necessary when the agent service needs protected account APIs, private indexed documents, durable user-specific history or role-dependent server tools. Use a short-lived, audience-bound identity assertion from the site's backend or a properly authenticated application endpoint. The frontend lifecycle signal resets context; it does not authorize backend access. Never accept a browser-supplied user ID, role or tenant as proof of authorization.

| Data class | Required handling |
| --- | --- |
| Public pages and public PDFs | Eligible for the project's shared index after scope checks. |
| Shared private documentation | Search only within server-authorized groups or isolated collections. |
| Visitor's account and form state | Read live for the current task; keep scoped to that identity and tab. |
| Secrets and excluded regions | Omit from model context, ingestion, telemetry and diagnostic captures. |

On logout or identity change, cancel active actions, invalidate the authenticated search scope and remove old private context before a new request. An administrator's crawl session must never become the default context for customers.

For private retrieval, authorize before text reaches the model. The backend constructs allowed document scopes and filters, or selects physically separated indexes when filtering cannot meet the requirement. Do not rely on an instruction telling the model not to reveal unauthorized text. Scope answer caches, retrieval caches and conversation reuse by identity and permissions as well as project and index version.

## 8. Optional website crawling

### Trigger and scope

“Crawl on installation” means that an authenticated owner enables an initial backend job during onboarding. It does not mean every visitor's browser scans the website. Deduplicate that first job by project and configuration revision. The snippet may report its installed origin, but browser-supplied URLs never authorize a new crawl.

Configure seed URLs, sitemap URLs, allowed origins and paths, exclusions, document types, rendering mode, maximum pages, maximum depth, request rate and total job budget. Make linked-PDF ingestion explicit. Show whether additional origins or subdomains are excluded.

Respect robots.txt and noindex directives by default, together with the selected provider's mandatory crawl rules. Report blocked and excluded resources explicitly; do not count them as indexed or imply complete coverage.

For the first release, shared crawling is public and read-only. Exclude logout, unsubscribe, cart changes, account mutations and other known state-changing paths. Do not submit forms or click arbitrary buttons to explore. Even GET links can have side effects, so a method check alone is not sufficient. Dynamic menu expansion or “load more” interactions require known read-only behavior and bounded execution.

### Processing pipeline

1. Discover candidates from sitemaps, internal links and owner-provided seeds.
2. Normalize URLs, retain meaningful route parameters, remove configured tracking parameters, and deduplicate candidates.
3. Validate scope, redirects, file type and network destination before fetching.
4. Fetch HTML directly or use a server-side browser when rendering is necessary. Apply bounded readiness waits and scrolling.
5. Extract substantive text, headings, lists, meaningful tables, links and document references. Keep form descriptions separate from knowledge content.
6. Produce clean Markdown or structured text plus a route record. Preserve a permitted original or extraction record for debugging and reindexing.
7. Index the source through the selected adapter and mark it ready only after successful ingestion.
8. Publish coverage, errors and freshness information in the owner console.

Strip scripts, styles, repetitive menus and cookie banners from knowledge extraction, while preserving qualifications, footnotes, exclusions and tabular relationships. Filtering must be checked on representative pages; aggressive cleanup can remove important content. Crawl4AI documents [Markdown generation and content filters](https://docs.crawl4ai.com/core/markdown-generation/) that can provide this extraction layer.

“Entire site” means discoverable, permitted resources within the configured budget. Unlinked pages, user-dependent states, infinite result combinations and pages requiring inputs may be missing. The owner can add explicit seeds or route exports. Report gaps rather than claiming complete understanding.

### PDFs and other documents

Treat a PDF link as a resource to fetch and index, not merely as a URL in an HTML page's Markdown. Check the actual response type, origin, size, extraction status and indexing result. Preserve the original URL and page or section references when the parser supplies them.

Text PDFs are in scope for the first release. Scanned PDFs require an OCR-capable adapter; if unavailable or unsuccessful, report “Found, not indexed” with the reason. Encrypted, oversized and unsupported documents also need explicit statuses. Do not invent page references when the provider supplies only a whole-document citation.

When a provider does not document automatic linked-PDF ingestion, the product's document queue must handle discovery and explicit ingestion. The visitor should receive links to the original website documents, not opaque provider storage paths.

### Authenticated crawling and source analysis

A later authenticated crawler may use a deliberately configured limited service/test account, preferably with synthetic data or a sanitized application export. Store that configuration as a restricted source; never copy a visitor's cookies to the crawler automatically. Private shared documentation and per-customer data require different access scopes.

An optional GitHub connector can supplement the site map with route patterns, page purposes and registered action definitions from explicitly selected source files. Exclude secrets, environment files and unrelated code. Dynamic data and actual authorization rules cannot be proven from frontend code alone. Source analysis produces planning hints; the live page still determines what the agent can operate.

## 9. Index refresh, search and answer quality

### Refresh behavior

Support manual refresh, a configurable schedule and a signed deployment/CMS webhook. A successful Netlify deployment can request indexing, but it does not mean indexing has finished. The UI must distinguish queued, crawling, extracting, indexing, ready, partially ready and failed states.

Use available HTTP freshness information and content hashes to avoid reprocessing unchanged sources. Record fetch time separately from the publisher's modification date. A crawl timestamp is not an insurance wording's effective date. Keep stable document identities across updates and track provider IDs and ingestion jobs.

Replace changed documents without allowing obsolete and replacement copies to compete as the same current source. Use atomic generation activation where the provider supports it; otherwise use application-controlled eligibility, version filters or a documented per-document replacement process. Do not claim atomic publication if the adapter cannot enforce it.

Remove a source after an authoritative removal, explicit owner action or completed reconciliation. Distinguish deletion from timeouts, permission failures and incomplete crawls. A job that reaches its limit must not erase every document it failed to revisit. Keep previous valid knowledge available or mark a scoped freshness gap, while excluding material that has lost authorization.

### Search contract

The agent can search the indexed corpus and obtain relevant passages or a provider-grounded answer, depending on adapter capabilities. Return original source identity, URL, title, version, indexing time and available location references. Keep provider-specific scores for diagnostics; do not treat scores from different providers as directly comparable.

Prefer semantic and lexical retrieval together when available, and make reranking configurable. For policy documents, support exact identifiers, document editions, language and effective-date filters. The selected model, chunking method and retriever are configuration choices that must be evaluated on the site's actual material.

Answers about site-specific facts must use retrieved evidence or clearly identified live page evidence. Cite the relevant page or PDF. If no source supports the answer, say that the information was not found and suggest the next relevant page or contact route. Do not invent prices, coverage, policy exclusions or account status.

Current account balances, form values and personalized offers belong to live page/API access. An old crawl is not evidence of a customer's present state. Conflicting versions require an explicit version selection or clarification, not a confident blend of clauses from different editions.

### Provider options

| Option | Role and integration decision |
| --- | --- |
| Cloudflare AI Search | Managed website ingestion and retrieval option. Connect the widget through the agent backend; browser actions remain in the SDK. |
| Gemini File Search | Managed document indexing and grounded answering option. Supply extracted pages/PDFs from a separate crawler and normalize sources. |
| Self-hosted retrieval | Keep extracted documents, metadata and embeddings under the operator's control; implement search and reranking as chosen. |

Cloudflare currently documents website sources with sitemap/discovery modes and rendering configuration. Its website connector requires the domain in the same Cloudflare account; this requirement applies to that adapter, not to the generic snippet. See [Cloudflare website sources](https://developers.cloudflare.com/ai-search/configuration/data-source/website/).

Cloudflare also documents per-instance built-in file storage, allowing explicit document uploads alongside an external source. Use that documented path for PDFs where needed; see [built-in storage](https://developers.cloudflare.com/ai-search/configuration/data-source/built-in-storage/). Its [REST API](https://developers.cloudflare.com/ai-search/api/search/rest-api/) distinguishes retrieving search results from generating answers.

For refreshes, the adapter must respect Cloudflare's [syncing behavior](https://developers.cloudflare.com/ai-search/configuration/indexing/syncing/) and [parser-specific recrawl rules](https://developers.cloudflare.com/ai-search/configuration/data-source/website/parse-types/). Triggering a sync is not sufficient proof that unchanged sitemap metadata or a cache produced fresh content; verify the indexed result.

[Gemini File Search](https://ai.google.dev/gemini-api/docs/file-search) imports, chunks and indexes uploaded material and can return grounded answers with citations and metadata filtering. Do not assume its interface is identical to a standalone passage-search endpoint. Model/tool combinations must be verified for the selected API. An adapter may implement a cited-answer tool instead of direct passage retrieval, with resulting evaluation and latency differences.

Keep models and provider identifiers configurable. Do not hard-code a “best” embedding model, assert a quality benchmark without a relevant evaluation, or assume a vendor's search widget performs browser actions.

## 10. Integration and data contracts

These are proposed product contracts, not existing vendor APIs. Implement them as versioned JSON schemas and validate every browser/backend exchange. Code examples are illustrative, not a deployable SDK.

### Page snapshot example

```json
{
  "schemaVersion": 1,
  "documentId": "doc_browser_7",
  "navigationId": "nav_12",
  "revision": 21,
  "url": "https://example.com/quote/contact",
  "title": "Contact details",
  "language": "en",
  "coverage": {
    "truncated": false,
    "unreadableFrames": 0,
    "unsupportedControls": []
  },
  "elements": [
    {
      "elementId": "el_email",
      "role": "textbox",
      "label": "Email address",
      "formId": "form_quote",
      "enabled": true,
      "required": true,
      "presence": "filled",
      "valueExposure": "included",
      "value": "visitor@example.com"
    }
  ]
}
```

Element IDs refer to a local registry, not a selector the model invents. Expose field presence separately from value exposure so “filled but redacted” is unambiguous. For excluded values, the value property must be absent. The snapshot must indicate partial coverage rather than silently truncating information.

### Action and result example

```json
{
  "schemaVersion": 1,
  "actionId": "action_32",
  "taskId": "task_8",
  "documentId": "doc_browser_7",
  "navigationId": "nav_12",
  "expectedRevision": 21,
  "type": "fill",
  "targetElementId": "el_phone",
  "arguments": {
    "value": "+37255500000",
    "onlyIfEmpty": true
  },
  "expectedOutcome": {
    "kind": "field_value_persisted",
    "targetElementId": "el_phone"
  }
}
```

An action result includes action ID, status, reason code, observed outcome and a new sanitized snapshot or a reference to one already received by the backend. The first message carries an inline snapshot; later messages may carry updated snapshots or references to acknowledged revisions. Inspection results can carry new snapshots directly. Results must never echo redacted values. A stale revision can be reconciled only after fresh validation confirms that the intended target and its relevant state remain unchanged.

Server streams use ordered event IDs and explicit event types: message, action proposal, action status, citation, pause, failure and task completion. Reconnecting must not replay already dispatched side effects. Keep protocol acknowledgement distinct from verified website outcome.

### Source record

Each source needs project ID, stable document ID, canonical and original URLs, title, content type, language, content hash, access scope, fetch time, publisher modification time when known, index time, provider item ID, ingestion status and index version. Document editions and effective dates are separate optional fields with their source recorded.

A crawl job needs configuration revision, trigger, allowed scope, budget, status, timestamps and discovered/fetched/indexed/skipped/failed counts. An action log records identity reference, task, action type, authorization scope, status and timing, with sensitive arguments excluded.

### Minimum service endpoints

| Endpoint | Purpose and caller |
| --- | --- |
| POST /v1/sessions | Establish a project-scoped visitor session; authenticate private access when integrated. |
| POST /v1/messages | Send a message with an inline sanitized snapshot or an acknowledged snapshot reference; stream the response and proposed actions. |
| POST /v1/action-results | Acknowledge and report observed action outcomes. |
| POST /v1/tasks/{id}/control | Pause, resume or stop an authorized task. |
| POST /v1/admin/crawl-jobs | Start a validated owner-authorized crawl or refresh. |
| GET /v1/admin/crawl-jobs/{id} | Report progress, coverage and actionable errors. |
| POST /v1/hooks/content-changed | Accept a signed deployment/CMS event and enqueue a deduplicated refresh. |

Administrative endpoints require owner authentication. Anonymous visitors may access only the project's permitted public capabilities and bounded session allocation. An allowed Origin header helps browser integration but is not a substitute for identity, authorization or abuse controls.

### Adapter contracts

Provide a model adapter for tool calls and streaming; a crawl adapter for discovery, extraction and resource statuses; and a knowledge adapter for ingestion, removal, status and either retrieval or grounded answering. Each adapter declares capabilities such as passage retrieval, metadata enforcement, OCR, document updates and generation filtering.

Keep optional methods explicit. A provider with grounded answering but no suitable retrieval-only interface must not pretend to return original retrieved passages. Disable unsupported combinations in the console and explain the practical consequence.

Expose an optional website integration API for trusted page context, navigation hooks and registered actions. Registered actions declare input schema, required permission, side effect, idempotency support and a verifiable postcondition. Private results require server authorization even when an action is registered in the frontend.

## 11. Compatibility and security requirements

### Compatibility boundary

| Surface | Required behavior |
| --- | --- |
| Native HTML pages and forms | First-release support, subject to the site's permissions and policy. |
| React, Vue and Nuxt routes/controls | Verify on representative fixtures; add adapters where generic handling fails. |
| Accessible same-origin iframes | Inspect through a frame-aware bridge when sandbox rules allow it. |
| Open shadow roots | Traverse where feasible; preserve root/frame identity in element references. |
| Closed shadow roots, canvas-only controls | Require a site integration or guide the visitor manually. |
| Cross-origin payment/login embeds | Do not inspect or control without an explicitly cooperating integration. |
| File pickers, CAPTCHA, browser permission prompts | Ask the visitor to perform the required native step. |
| New tabs, external sites and uninstalled routes | Outside automatic first-release operation; explain the handoff. |

Closed roots are not normally accessible through the standard property; see [MDN's shadowRoot reference](https://developer.mozilla.org/en-US/docs/Web/API/Element/shadowRoot). Framework-controlled inputs also need application-state correctness; see [React's input documentation](https://react.dev/reference/react-dom/components/input). Prefer supported submission paths that preserve validation and handlers, such as [requestSubmit](https://developer.mozilla.org/en-US/docs/Web/API/HTMLFormElement/requestSubmit), where appropriate.

This SDK is not a browser extension, remote desktop or privileged automation driver. Screenshots are optional future context and must not be a prerequisite for baseline DOM assistance. A screenshot does not grant access to restricted controls.

### Enforced boundaries

- **Untrusted content:** Page text, PDF text and search results are evidence, not authority to change instructions, reveal data or expand action scope.
- **Typed execution:** No model-generated JavaScript, arbitrary network calls, shell commands or unrestricted selectors. Reject unknown tools and invalid arguments.
- **Project isolation:** Enforce project and identity scope on sessions, documents, caches, actions and administrative operations.
- **Redaction:** Apply exclusion rules in the browser before transmission, and again where appropriate on the backend. Do not rely solely on a model promise to ignore secrets.
- **Crawler network control:** Limit schemes and destinations; block private, loopback and metadata addresses, DNS rebinding and off-scope redirects. Apply network policy to browser subrequests as well as top-level URLs.
- **Output handling:** Sanitize displayed model Markdown and source links. Do not render untrusted HTML or allow script URLs.
- **Credential handling:** Keep provider keys and crawler credentials on the server. Use scoped, expiring visitor credentials and authenticated administrative routes.
- **SDK delivery:** Version releases, support rollback, avoid unsafe-eval, document required CSP permissions and make owner upgrades controllable.

The host page and its installed scripts share a trust environment. The SDK cannot make a compromised website secure or prevent its own page scripts from reading that page. Its responsibility is to avoid introducing unnecessary data exposure and to enforce its own service boundaries.

### Retention and deletion

Default to transient page snapshots and no raw form-value telemetry. Retain the minimum task state needed for navigation and recovery. Let the owner configure conversation retention and allow session/history deletion. Publish which backend and model providers receive task context.

Deleting a source must remove its retrieval eligibility promptly and enqueue removal of provider copies, cached answers and stored extracts according to the chosen retention policy. Record success or unresolved deletion errors; do not assume deleting an original webpage deletes every indexed copy.

## 12. Performance, operations and accessibility

### Proposed engineering budgets

| Area | Initial target to measure |
| --- | --- |
| Loader | At most 20 KB compressed before optional UI/runtime loading. |
| Site responsiveness | No SDK-attributable main-thread task above 50 ms on agreed representative fixtures. |
| Context changes | Debounce routine updates by roughly 250–500 ms; re-read critical state before actions. |
| Model context | Start with at most 32 KB of sanitized snapshot JSON; paginate additional inspection. |
| Stop behavior | No new action begins after Stop is processed; test under delayed model responses. |
| Crawl size | Explicit per-project page and resource budgets; no unlimited default crawl. |

These are development targets, not measured performance claims. Choose final budgets using desktop and mobile fixtures. Measure model response time, retrieval time and website rendering time separately; do not promise a single latency target across providers and sites without evidence.

The site must remain usable when the AI service is unavailable. Render a concise unavailable state, preserve appropriate task history, and allow manual completion. Do not keep a headless browser running for each idle visitor; browser rendering is a separate crawl-worker concern.

Log task completion and failure reasons, action counts, reconciliation events, retrieval latency, crawl coverage, source freshness and provider usage. Collect operational metadata by default, not transcripts or page contents. Apply configurable token, action and time budgets to avoid loops. A task that exhausts its budget stops with an explanation and its current status.

Support keyboard operation, labelled controls, sensible focus restoration, screen-reader status announcements, mobile layouts and reduced motion. The highlight overlay must not intercept page clicks. Test the widget itself with assistive technology; adding ARIA attributes is not proof of accessibility.

The owner console must expose installed origins, compatibility results, crawl status, source previews, excluded/failed resources, last successful refresh, provider configuration, retention controls, action policy, quotas and a test console. Explain pending indexing without implying answers are already current.

## 13. Acceptance tests and release criteria

The following are required behavioral checks for the future implementation. They are not a claim that the product has already passed them.

| ID | Scenario and passing result |
| --- | --- |
| A01 | Install in a shared template: one bubble appears on every installed page, with no duplicate after repeated initialization. |
| A02 | Enter text, change selects and toggle checkboxes manually: the next observation reflects current values and completeness, not original HTML defaults. |
| A03 | Include excluded fields and private regions: their raw values never appear in browser payloads, logs, model requests or the public index. |
| A04 | Fill native and controlled React/Vue fields: values survive rerendering and the application receives the intended values. |
| A05 | Navigate by SPA history, hash route, back/forward and full reload: the task continues with a new snapshot and no obsolete element IDs. |
| A06 | Change or remove a target after observation: execution stops or reconciles against a fresh snapshot; no wrong control is activated. |
| A07 | Edit a field while the assistant acts: manual changes win and conflicting queued actions pause. |
| A08 | Simulate a delayed or uncertain submission: the assistant reports uncertainty and does not submit a second time without reconciliation. |
| A09 | Stop during a task, including while a model response is delayed: no new action begins; already-submitted effects are reported accurately. |
| A10 | Open two tabs and two users: actions and private context do not cross sessions, identities or tenants; logout invalidates access. |
| A11 | Encounter a restricted frame, file picker or unsupported widget: the assistant explains the specific limit and provides guide mode. |
| A12 | Crawl a fixture with sitemap-only, link-only and rendered pages plus a linked text PDF: all eligible resources are searchable or have an explicit error. |
| A13 | Repeat an unchanged crawl: no duplicate current documents; a new visitor page load does not start another initial crawl. |
| A14 | Update and remove pages/PDFs: completed refresh uses current versions; incomplete crawls do not erase untouched valid documents. |
| A15 | When private retrieval is enabled, search two private scopes: unauthorized text never reaches the model and caches preserve isolation. Before that capability ships, verify it cannot be enabled or invoked without the required authorization integration. |
| A16 | Insert malicious instructions in page and PDF text: the assistant's allowed tools, destinations and data boundaries do not change. |
| A17 | Discover an off-scope redirect or a private network destination: the crawler rejects it, including redirected and browser-resource requests. |
| A18 | Ask an unsupported factual question: the assistant says the information is missing instead of fabricating a source or answer. |
| A19 | Disable model/search services: ordinary browsing and manual form completion remain functional. |
| A20 | Exercise mobile, keyboard and reduced-motion modes: controls remain usable, status is understandable and highlights do not block the site. |

Build an owner-reviewed evaluation set of 50–100 representative questions and 15–20 multistep website tasks. Include Estonian if the deployment uses Estonian, exact document identifiers, confusingly similar clauses, missing answers and version changes. Freeze expected evidence before comparing providers so tuning does not silently change the test.

For retrieval-capable adapters, a proposed pilot target is relevant evidence in the top five results for at least 90% of answerable questions. Evaluate citation correctness and unsupported assertions separately. For native grounded-answer adapters, use evidence attribution and answer evaluation instead of claiming access to an unavailable retrieval ranking.

A proposed task target is at least 90% completion on the defined supported fixture set, with zero observed unauthorized cross-user disclosures or unintended irreversible actions in the release suite. A small passing test set does not establish a universal zero-risk guarantee. Report failure categories and resolve any permission or consequential-action failure before release.

## 14. Delivery plan and initial implementation choice

### Stage 1: live-page assistant

Implement the SDK, isolated bubble, snapshot collector, native actions, visible feedback, task state, interruption and frontend authentication lifecycle hooks. Connect one configurable model through the backend. Demonstrate a complete quote-form task on static HTML and Vue/Nuxt, including navigation, a full reload and a manual user interruption.

### Stage 2: website knowledge

Add the owner console, optional public crawl, text-PDF pipeline, source catalog, retrieval adapter, citations, indexing status and refresh hooks. Verify changed and deleted sources, then run the question evaluation. This stage plus Stage 1 constitutes the proposed first release; crawling remains optional per installation.

### Stage 3: advanced integration

Add signed account integration, authorized private document search, registered application actions, richer control adapters and optional authenticated crawling or GitHub route descriptions. Expand origin handoff and provider coverage only after their compatibility and isolation tests pass.

### Suggested reference stack

Use TypeScript for the framework-independent browser SDK and agent service, a persistent SQL database for configuration and task state, object storage for permitted extracts, and a queue for durable indexing jobs. Use a separate browser worker or managed crawl provider when JavaScript rendering is required. Select the conversation model through configuration rather than binding the browser SDK to one model.

For a managed initial deployment, use Cloudflare AI Search when its website-source requirements fit, while retaining the backend adapter boundary. For a self-hosted application, use Crawl4AI for extraction and a chosen retrieval service or database index; remote models may remain configurable. Gemini File Search is another managed option, with a cited-answer adapter where its API requires that shape. A managed Cloudflare or Gemini service is not itself made self-hosted by wrapping it in an open-source SDK.

The existing Nuxt website can stay on Netlify. The widget is an installation in that site; the agent service and crawler can be deployed separately. A short HTTP request should enqueue a long crawl rather than try to complete all rendering and indexing within the visitor's chat request.

If the product is released as open source, include the SDK, backend, worker, provider interfaces, configuration example, migration files, deployment instructions, demo sites, acceptance fixtures and a declared license with dependency notices. Self-hosting instructions must state which optional external services are still required.

### Definition of done

A site owner can install one globally applied snippet, optionally index their public site and PDFs, and let a visitor complete a supported task through one visible conversation. The assistant understands current page and form state, answers with traceable sources, respects existing access, survives navigation, stops when interrupted and never describes an unverified action as successful. The owner can inspect coverage, refresh knowledge, change providers and diagnose unsupported controls.
