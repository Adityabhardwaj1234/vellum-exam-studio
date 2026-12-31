# Vellum — Architectural Plan & Specification

> Precision AI exam studio. 100% serverless, privacy-first, Apple-editorial UI/UX.

## 1. Core Architectural Decisions

- **Framework:** Next.js App Router (`src/` directory), TypeScript, React 19, Vanilla CSS + CSS Modules with a tiered CSS custom-property design system (`@layer reset, base, theme, components, utilities`).
- **Motion & 3D:** Framer Motion spring physics + GPU-accelerated CSS 3D transforms (`perspective`, `rotateX/Y`, cursor-tracked specular sheen, scroll-linked depth layers) honoring `prefers-reduced-motion`.
- **Serverless Storage:**
  - `localStorage` (versioned `vellum:v1:*` keys): User first-name profile, provider/mode preferences, API key & fetched model cache, onboarding checklist state, generation drafts (metadata & sections), generated papers, attempt answers & grades.
  - `IndexedDB` (`vellum-blobs-v1`): Heavy binary attachments (syllabus PDFs, compressed syllabus photos, proof solution images) linked by ID so `localStorage` never hits its ~5 MB quota.
- **Zero-Leak Privacy (`<name>` Substitution):**
  - Onboarding collects **only the user's first name**.
  - Prompts, API payloads, and compressed share URLs **never** include the user's real name.
  - Every generated prompt instructs the AI to emit the literal token `<name>` wherever addressing the learner.
  - Client-side rendering replaces `<name>` with the local stored first name (with a live verification toggle).
- **Two Modes & Model-Picker Placement:**
  - **Mobile / Web Chat (Agent Mode):** Claude, ChatGPT, or Gemini. No API key, no model picker. Generates concise copy-paste briefs with tailored step-by-step checklists users tick off manually, plus a smart JSON extractor to paste results back in.
  - **Direct API Key (BYOK Mode):** Anthropic Claude (`anthropic-dangerous-direct-browser-access: true`), OpenAI ChatGPT, or Google Gemini. Fetches live models from each provider endpoint. **Model picker appears ONLY in API onboarding and `/settings`.** The generation page (`/studio`) and generated paper pages (`/paper`, `/shared`) show only a read-only attribution badge naming the active/generating model.
- **Dynamic Sections & Arbitrary Marking Logic:**
  - Supports 8 question variations: `mcq`, `msq`, `box_answer`, `fill_blank`, `one_line`, `short`, `long`, `proof` (with optional solution-image upload for AI checking).
  - Marking schemes allow **any numeric value** for correct, incorrect (negative, zero, or **positive** such as `+0.3` for incorrect / `+1` for correct), and skipped answers, plus optional custom partial-credit / rubric logic text.
  - Natural-language section command bar works via a deterministic local command parser (instant, zero API calls) AND via live AI mutation in API mode.
- **Compressed URL Sharing (`/shared#p=...`):**
  - Uses `fflate` deflate (`level: 9`) + URL-safe Base64 in the URL `#hash` fragment (strips binary attachments to keep links safe and shareable).
  - Strict `zod` schema validation + automatic round-trip verification before copying.
- **Theming & Modern Web Standards:**
  - Adaptive `color-scheme: light dark` with `<meta name="color-scheme">` FOUC guard, `light-dark()` tokens with media-query fallbacks, tri-state Settings toggle (`System` / `Light` / `Dark`).
  - Native `<dialog>` modals with `closedby="any"` + fallback, `@starting-style` transitions, `:user-invalid` validation, skip links, accessible `for`/`id` labels, WCAG AA contrast.

## 2. File Structure

```
src/
├── app/
│   ├── layout.tsx              # Fonts (Inter, Newsreader, JetBrains Mono), color-scheme FOUC script, skip link
│   ├── globals.css             # Cascade layers, design tokens, modern dark/light themes, print styles
│   ├── page.tsx                # Apple-grade Landing Page with 3D tilting paper hero & interactive demos
│   ├── onboarding/page.tsx     # 3-step Setup: Name Privacy → Mode/Provider (API Model Picker OR Chat Checklist) → Ready
│   ├── studio/page.tsx         # Paper Generator: Blueprint, Syllabus+Uploads, Difficulty, Dynamic Sections, Summary Rail
│   ├── paper/page.tsx          # Interactive Paper View (?id=...): Attempt / Print Booklet / Share URL + AI Checker
│   ├── shared/page.tsx         # Serverless URL-hash decoder (/shared#p=...) with error recovery & library import
│   ├── library/page.tsx        # Saved Drafts & Generated Papers hub
│   └── settings/page.tsx       # Profile, Mode/Provider/Key/Model Picker, Appearance, Storage Inspector & Backup
├── components/
│   ├── SiteHeader.tsx          # Shrinking frosted glass header, responsive mobile drawer
│   ├── HeroPaper3D.tsx         # Interactive 3D tilting layered exam paper stack
│   ├── SpotlightCard.tsx       # ReactBits-inspired cursor-spotlight surface card
│   ├── MotionPrimitives.tsx    # BlurFade, MagneticButton, ScrollParallax helpers (reduced-motion safe)
│   ├── ModalDialog.tsx         # Native <dialog> wrapper with closedby fallback & top-layer animation
│   ├── ProviderGlyph.tsx       # Crisp custom SVG brand marks for Claude, ChatGPT, Gemini
│   ├── GeneratorBadge.tsx      # Read-only model/provider attribution pill
│   ├── FileDropzone.tsx        # Drag-drop + camera photo upload with Canvas compression telemetry
│   ├── SectionBuilder.tsx      # Dynamic section cards + NL command bar + presets + marking logic editor
│   ├── QuestionRenderer.tsx    # Bespoke UI for all 8 question types + solution photo upload
│   ├── ShareModal.tsx          # Compressed URL builder, compression ratio readout & round-trip verifier
│   └── MobileChatGuide.tsx     # Tailored Claude/ChatGPT/Gemini step checklist + JSON paste-back extractor
├── lib/
│   ├── types.ts                # All TypeScript domain types + Zod schemas
│   ├── storage.ts              # Versioned localStorage + IndexedDB blob helpers
│   ├── privacy.ts              # <name> token enforcement, scrubber & local hydrator
│   ├── compression.ts          # fflate deflate-raw + Base64URL encode/decode & round-trip verifier
│   ├── media.ts                # Canvas image compression, PDF binary page count scan, byte formatters
│   ├── scoring.ts              # Arbitrary marking scheme engine (+1/+0.3, +4/-1, MSQ, fill, numeric)
│   ├── sectionParser.ts        # Deterministic NL parser for adding/updating/deleting sections & marks
│   ├── promptBuilder.ts        # Zero-leak generation, section-mutation, and checking prompts + JSON extractor
│   ├── aiClient.ts             # Browser-direct Anthropic, OpenAI, and Gemini model fetch + generation/grading
│   ├── providers.ts            # Provider metadata, mobile chat checklists, curated fallback models
│   └── sampleData.ts           # Rich showcase exam paper & starter blueprint presets
└── tests/
    └── core.test.ts            # Node test suite covering scoring, privacy, compression, parser, JSON extraction
```

## 3. Verification Strategy

1. Unit tests (`npm test`) for scoring (`+1 / +0.3`, `+4 / -1`, MSQ, box, fill), `<name>` scrubbing/hydration, `fflate` URL compression round-trip & corruption handling, NL section command parser, and JSON reply extraction.
2. Production build & lint (`npm run lint && npm run build`) with zero TypeScript or ESLint errors.
3. Live visual & interactive browser QA against `http://localhost:3000` (desktop + mobile viewport check, landing 3D hero, onboarding, studio, dynamic section command, sample paper attempt/score, share URL round-trip).
4. Package clean zip archive `/home/antigravity/vellum-nextjs-vercel.zip` (excluding `node_modules` and `.next`).
