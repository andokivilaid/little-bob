# Website Agent Demo

This is a Next.js (App Router + TypeScript) application implementing the Website Agent Specification.

## Features Included
1. **Embeddable Browser SDK** (\`public/sdk/v1/widget.js\`) built using esbuild.
2. **Backend Agent Service** mock endpoints in \`src/app/api/v1/*\`.
3. **Pluggable Adapters** mock in \`src/server/adapters/\`.
4. **Demo Website** (Nordic Travel Insurance) with pages for Home, Conditions, Quote, FAQ, and Console.
5. **Quality Gates** implemented via Vitest for testing edge behaviors (sanitization, controlled inputs, SSRF guards, etc.).

## How to Run Locally

### 1. Install Dependencies
\`\`\`bash
npm install
\`\`\`

### 2. Run Tests
\`\`\`bash
npm test
\`\`\`

### 3. Run Development Server
\`\`\`bash
npm run dev
\`\`\`

Navigate to [http://localhost:3000](http://localhost:3000) to view the website.

## Notes
The widget logic handles state injection, but is currently a simplified mock illustrating event dispatch for controlled react forms, redaction of sensitive info (\`data-agent-redact\`), and integration flow.

## Configuration

To enable the real Google Gemini intelligence, configure your environment:

1. Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```
2. Open `.env.local` and add your Google Gemini API key:
```
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-4-hydrogen
```

When `GEMINI_API_KEY` is present, the app will use real Google Gemini output parsing with structured JSON instead of the local deterministic fallback.
