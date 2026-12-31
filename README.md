# Vellum — Intelligent Exam Paper Studio

A serverless, privacy-first Next.js application for authoring, taking, grading, printing, and sharing AI-generated exam papers.

## Highlights

- **Two Honest Modes (Claude, ChatGPT & Gemini):**
  - **Mobile / Web Chat Mode (Free, no key):** Step-by-step interactive checklists tailored to each mobile app with zero code skimming, plus a forgiving JSON reply extractor.
  - **Direct API Key Mode (BYOK):** Browser-direct calls to Anthropic (`anthropic-dangerous-direct-browser-access: true`), OpenAI, or Gemini. Fetches live available models. **The model picker lives strictly in API onboarding and `/settings`**—the Studio and generated papers display only a read-only generator badge.
- **Zero-Leak Privacy (`<name>` Substitution):**
  - Onboarding asks **only for your first name**, kept strictly in `localStorage`.
  - Outgoing prompts and share URLs never include your name; the AI emits `<name>` and Vellum swaps it in client-side.
- **Dynamic Sections & Arbitrary Marking Schemes:**
  - Supports 8 question variations: `mcq`, `msq`, `box_answer`, `fill_blank`, `one_line`, `short`, `long`, and `proof` (with optional solution-photo upload for checking AI).
  - Supports **any numeric marking logic**, including **positive marks for incorrect answers** (e.g., `+1` correct / `+0.3` incorrect / `0` skipped), negative penalties (`+4 / -1`), skipped penalties, and custom partial-credit rules.
  - Natural-language command bar updates sections instantly locally or via your configured AI model.
- **Syllabus Uploads & Proof Images:**
  - Client-side Canvas image compression and PDF attachment storage via **IndexedDB**, keeping `localStorage` lean for drafts, settings, papers, and attempts.
- **Serverless Compressed URL Sharing:**
  - Deflate-compresses (`fflate`, level 9) the full exam JSON into `/shared#p=...` with live savings telemetry and automatic round-trip verification.

## Development

```bash
npm install
npm run dev
```

Run tests, lint, and production build:

```bash
npm run test
npm run lint
npm run build
```

## Deploy to GitHub & Vercel

1. Push this directory to a new GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "feat: initial Vellum exam studio"
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```
2. Open [vercel.com/new](https://vercel.com/new), import the repository, keep the default Next.js settings (no environment variables required — Vellum is 100% client-side / serverless!), and click **Deploy**.
