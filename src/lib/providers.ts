import {
  DifficultyMix,
  DifficultyPreset,
  ModelInfo,
  ProviderId,
  QuestionType,
} from "./types";

export interface ProviderStep {
  id: string;
  title: string;
  detail: string;
}

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  shortName: string;
  company: string;
  tagline: string;
  appUrl: string;
  keyConsoleUrl: string;
  keyPlaceholder: string;
  corsNote: string;
  accentCss: string;
  fallbackModels: ModelInfo[];
  mobileSteps: ProviderStep[];
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  claude: {
    id: "claude",
    name: "Claude",
    shortName: "Claude",
    company: "Anthropic",
    tagline: "Nuanced reasoning, rigorous proofs, clean JSON formatting.",
    appUrl: "https://claude.ai/new",
    keyConsoleUrl: "https://console.anthropic.com/settings/keys",
    keyPlaceholder: "sk-ant-api03-...",
    corsNote:
      "Calls Anthropic directly from your browser using the official direct-browser-access header. Your key stays strictly in localStorage.",
    accentCss: "#d97757",
    fallbackModels: [
      { id: "claude-sonnet-4-5", label: "Claude Sonnet 4.5", supportsVision: true, source: "fallback" },
      { id: "claude-opus-4-1", label: "Claude Opus 4.1", supportsVision: true, source: "fallback" },
      { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet", supportsVision: true, source: "fallback" },
      { id: "claude-3-5-haiku-latest", label: "Claude 3.5 Haiku", supportsVision: true, source: "fallback" },
    ],
    mobileSteps: [
      {
        id: "open",
        title: "Open the Claude app or claude.ai",
        detail: "Start a fresh chat so old context never mixes into your exam blueprint.",
      },
      {
        id: "copy",
        title: "Tap Copy Brief inside Vellum Studio",
        detail: "No need to skim any code — the brief uses <name> so your real name is never sent.",
      },
      {
        id: "attach",
        title: "Tap + to attach your syllabus PDF or photos",
        detail: "In Claude mobile, tap the paperclip / plus icon next to the message box and pick your compressed syllabus files.",
      },
      {
        id: "send",
        title: "Paste the brief and send",
        detail: "Wait until Claude finishes generating the single JSON block containing your sections and marking rules.",
      },
      {
        id: "paste-back",
        title: "Copy Claude’s reply and paste it back",
        detail: "Tap the Copy button under the code block and drop it into Step 5 in Vellum. Formatting and <name> substitution happen automatically.",
      },
    ],
  },
  openai: {
    id: "openai",
    name: "ChatGPT",
    shortName: "ChatGPT",
    company: "OpenAI",
    tagline: "Fast structured generation, strong numerical & MCQ variety.",
    appUrl: "https://chatgpt.com",
    keyConsoleUrl: "https://platform.openai.com/api-keys",
    keyPlaceholder: "sk-proj-...",
    corsNote:
      "Calls OpenAI directly from your browser. Your key stays strictly in localStorage and never touches a Vellum server.",
    accentCss: "#10a37f",
    fallbackModels: [
      { id: "gpt-4.1", label: "GPT-4.1", supportsVision: true, source: "fallback" },
      { id: "gpt-4.1-mini", label: "GPT-4.1 Mini", supportsVision: true, source: "fallback" },
      { id: "o4-mini", label: "o4-mini (Reasoning)", supportsVision: true, source: "fallback" },
      { id: "gpt-4o", label: "GPT-4o", supportsVision: true, source: "fallback" },
    ],
    mobileSteps: [
      {
        id: "open",
        title: "Open ChatGPT on mobile or web",
        detail: "Tap New Chat so your exam paper follows only this syllabus and marking scheme.",
      },
      {
        id: "copy",
        title: "Copy your Vellum Brief",
        detail: "One tap copies everything structured cleanly — your first name stays local as <name>.",
      },
      {
        id: "attach",
        title: "Attach syllabus PDF or camera photos",
        detail: "Use the + icon on the left side of the ChatGPT bar to upload your PDF or clicked syllabus pages.",
      },
      {
        id: "send",
        title: "Paste & generate",
        detail: "Send the brief and wait for the finished JSON code block (avoid cutting off the reply mid-way).",
      },
      {
        id: "paste-back",
        title: "Paste the reply straight into Vellum",
        detail: "Even if ChatGPT adds intro text around the block, Vellum cleanly extracts the exam JSON for you.",
      },
    ],
  },
  gemini: {
    id: "gemini",
    name: "Gemini",
    shortName: "Gemini",
    company: "Google",
    tagline: "Large syllabus PDF context, native multimodal diagram reading.",
    appUrl: "https://gemini.google.com/app",
    keyConsoleUrl: "https://aistudio.google.com/app/apikey",
    keyPlaceholder: "AIzaSy...",
    corsNote:
      "Calls Google Gemini directly from your browser via REST. Your API key stays strictly in localStorage.",
    accentCss: "#4285f4",
    fallbackModels: [
      { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", supportsVision: true, source: "fallback" },
      { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", supportsVision: true, source: "fallback" },
      { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", supportsVision: true, source: "fallback" },
    ],
    mobileSteps: [
      {
        id: "open",
        title: "Open the Gemini app or gemini.google.com",
        detail: "Start a fresh conversation for clean syllabus focus.",
      },
      {
        id: "copy",
        title: "Copy your ready-made Vellum Brief",
        detail: "Zero code reading required. Your personal name is kept strictly off-device using <name>.",
      },
      {
        id: "attach",
        title: "Tap + to upload full PDF or page photos",
        detail: "Gemini handles multi-page PDF syllabi comfortably alongside clicked textbook photos.",
      },
      {
        id: "send",
        title: "Paste the brief and hit Send",
        detail: "Let Gemini return the full JSON exam paper block before copying.",
      },
      {
        id: "paste-back",
        title: "Drop the reply back into Vellum",
        detail: "Vellum parses it instantly, adds the Gemini attribution badge, and renders your shareable interactive exam.",
      },
    ],
  },
};

export const PROVIDER_LIST: ProviderMeta[] = [
  PROVIDERS.claude,
  PROVIDERS.openai,
  PROVIDERS.gemini,
];

export interface QuestionTypeMeta {
  id: QuestionType;
  label: string;
  shortLabel: string;
  description: string;
  autoGradable: boolean;
  defaultSolutionUpload: boolean;
}

export const QUESTION_TYPES: QuestionTypeMeta[] = [
  {
    id: "mcq",
    label: "Single-Choice MCQ",
    shortLabel: "MCQ",
    description: "Four crisp options with one exact answer.",
    autoGradable: true,
    defaultSolutionUpload: false,
  },
  {
    id: "msq",
    label: "Multi-Select MCQ",
    shortLabel: "MSQ",
    description: "One or more correct options; supports custom partial rules.",
    autoGradable: true,
    defaultSolutionUpload: false,
  },
  {
    id: "box_answer",
    label: "Answer in the Box",
    shortLabel: "Box",
    description: "Numeric, integer, fraction, or concise expression in a framed box.",
    autoGradable: true,
    defaultSolutionUpload: false,
  },
  {
    id: "fill_blank",
    label: "Fill in the Box",
    shortLabel: "Fill",
    description: "Inline blanks embedded directly inside the question stem.",
    autoGradable: true,
    defaultSolutionUpload: false,
  },
  {
    id: "one_line",
    label: "One-Line Answer",
    shortLabel: "1-Line",
    description: "Crisp single-sentence or key-term response.",
    autoGradable: true,
    defaultSolutionUpload: false,
  },
  {
    id: "short",
    label: "Short Answer",
    shortLabel: "Short",
    description: "2–4 sentence explanation graded against rubric by AI.",
    autoGradable: false,
    defaultSolutionUpload: false,
  },
  {
    id: "long",
    label: "Long Answer",
    shortLabel: "Long",
    description: "Extended derivation or structured essay response.",
    autoGradable: false,
    defaultSolutionUpload: true,
  },
  {
    id: "proof",
    label: "Proof & Diagram",
    shortLabel: "Proof",
    description: "Rigorous proof or diagram with optional solution-photo upload.",
    autoGradable: false,
    defaultSolutionUpload: true,
  },
];

export const QUESTION_TYPE_MAP: Record<QuestionType, QuestionTypeMeta> = Object.fromEntries(
  QUESTION_TYPES.map((t) => [t.id, t])
) as Record<QuestionType, QuestionTypeMeta>;

export const DIFFICULTY_PRESETS: Array<{
  id: DifficultyPreset;
  label: string;
  tagline: string;
  mix: DifficultyMix;
}> = [
  {
    id: "foundation",
    label: "Foundation",
    tagline: "Core definitions, recall & guided intuition.",
    mix: { easy: 60, medium: 35, hard: 5, hots: 0 },
  },
  {
    id: "standard",
    label: "Standard",
    tagline: "Balanced board & university mid-term spread.",
    mix: { easy: 25, medium: 50, hard: 20, hots: 5 },
  },
  {
    id: "challenging",
    label: "Challenging",
    tagline: "Multi-step reasoning, subtle edge cases & traps.",
    mix: { easy: 10, medium: 35, hard: 40, hots: 15 },
  },
  {
    id: "olympiad",
    label: "Olympiad",
    tagline: "Non-routine proofs, synthesis & creative leaps.",
    mix: { easy: 0, medium: 15, hard: 45, hots: 40 },
  },
  {
    id: "custom",
    label: "Custom Mix",
    tagline: "Dial your own distribution or write a prompt.",
    mix: { easy: 20, medium: 40, hard: 30, hots: 10 },
  },
];

export const MARKING_PRESETS = [
  { label: "Standard (+1 / 0)", correct: 1, incorrect: 0, skipped: 0 },
  { label: "Competitive (+4 / −1)", correct: 4, incorrect: -1, skipped: 0 },
  { label: "Mild Negative (+1 / −0.25)", correct: 1, incorrect: -0.25, skipped: 0 },
  { label: "Long / Proof (+5 / 0)", correct: 5, incorrect: 0, skipped: 0 },
  { label: "Custom Attempt Bonus (+2 / +0.5)", correct: 2, incorrect: 0.5, skipped: 0 },
] as const;
