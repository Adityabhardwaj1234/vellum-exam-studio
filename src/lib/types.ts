import { z } from "zod";

export const ProviderIdSchema = z.enum(["claude", "openai", "gemini"]);
export type ProviderId = z.infer<typeof ProviderIdSchema>;

export const AppModeSchema = z.enum(["agent", "api"]);
export type AppMode = z.infer<typeof AppModeSchema>;

export const ColorSchemePrefSchema = z.enum(["system", "light", "dark"]);
export type ColorSchemePref = z.infer<typeof ColorSchemePrefSchema>;

export const AuthorTypeSchema = z.enum(["ai", "human"]);
export type AuthorType = z.infer<typeof AuthorTypeSchema>;

export const NumberingStyleSchema = z.enum(["arabic", "roman_lower", "roman_upper", "alpha"]);
export type NumberingStyle = z.infer<typeof NumberingStyleSchema>;

export const TimeFormatSchema = z.enum(["mm:ss", "hh:mm:ss", "compact"]);
export type TimeFormat = z.infer<typeof TimeFormatSchema>;

export const AppLanguageSchema = z.enum([
  "en",
  "hi",
  "es",
  "fr",
  "de",
  "ja",
  "ar",
  "bn",
  "ta",
]);
export type AppLanguage = z.infer<typeof AppLanguageSchema>;

export const QuestionTypeSchema = z.enum([
  "mcq",
  "msq",
  "box_answer",
  "fill_blank",
  "one_line",
  "short",
  "long",
  "proof",
]);
export type QuestionType = z.infer<typeof QuestionTypeSchema>;

export const DifficultyPresetSchema = z.enum([
  "foundation",
  "standard",
  "challenging",
  "olympiad",
  "custom",
]);
export type DifficultyPreset = z.infer<typeof DifficultyPresetSchema>;

export const DifficultyMixSchema = z.object({
  easy: z.number().min(0).max(100),
  medium: z.number().min(0).max(100),
  hard: z.number().min(0).max(100),
  hots: z.number().min(0).max(100),
});
export type DifficultyMix = z.infer<typeof DifficultyMixSchema>;

export const RubricCriterionSchema = z.object({
  id: z.string(),
  label: z.string(),
  points: z.number().finite(),
});
export type RubricCriterion = z.infer<typeof RubricCriterionSchema>;

export const PartialModeSchema = z.enum(["none", "proportional", "per_item", "rubric"]);
export type PartialMode = z.infer<typeof PartialModeSchema>;

export const MarkingSchemeSchema = z.object({
  correct: z.number().finite(),
  incorrect: z.number().finite(),
  skipped: z.number().finite(),
  partialMode: PartialModeSchema.optional(),
  partialUnit: z.number().finite().optional(),
  freeWrongAllowance: z.number().int().min(0).max(60).optional(),
  sectionFloor: z.number().finite().optional(),
  sectionCap: z.number().finite().optional(),
  attemptBonus: z.number().finite().optional(),
  customFormula: z.string().max(400).optional(),
  rubricCriteria: z.array(RubricCriterionSchema).optional(),
  partialRule: z.string().max(400).optional(),
  label: z.string().max(80).optional(),
});
export type MarkingScheme = z.infer<typeof MarkingSchemeSchema>;

export const SubPartSchema = z.object({
  id: z.string(),
  label: z.string().optional(), // Defaults to Roman (i), (ii), (iii)...
  prompt: z.string(),
  marks: z.number().finite().optional(),
  correctAnswer: z.string().optional(),
  solution: z.string().optional(),
});
export type SubPart = z.infer<typeof SubPartSchema>;

export const ExamSecuritySchema = z.object({
  preventSelection: z.boolean().default(true),
  shieldOnBlur: z.boolean().default(true),
  watermark: z.boolean().default(true),
  blockPrintShortcut: z.boolean().default(false),
});
export type ExamSecurity = z.infer<typeof ExamSecuritySchema>;

export const SyllabusChapterSchema = z.object({
  id: z.string(),
  chapter: z.string(),
  referenceBook: z.string(),
  whereToFind: z.string(),
  weightage: z.number().min(0).max(100).optional(),
});
export type SyllabusChapter = z.infer<typeof SyllabusChapterSchema>;

export interface AttachmentMeta {
  id: string;
  name: string;
  mimeType: string;
  sizeOriginal: number;
  sizeStored: number;
  kind: "pdf" | "image";
  pageCount?: number;
  width?: number;
  height?: number;
  addedAt: number;
}

export const SectionBlueprintSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  questionType: QuestionTypeSchema,
  questionCount: z.number().int().min(1).max(60),
  timeLimitMinutes: z.number().int().min(1).max(360).optional(),
  enforceSectionTimer: z.boolean().optional(),
  numberingStyle: NumberingStyleSchema.optional(),
  marking: MarkingSchemeSchema,
  allowSolutionUpload: z.boolean(),
  includeRubric: z.boolean(),
  customPrompt: z.string().max(1000).optional(),
});
export type SectionBlueprint = z.infer<typeof SectionBlueprintSchema>;

export const ExamBlueprintSchema = z.object({
  id: z.string(),
  examName: z.string(),
  topic: z.string(),
  language: AppLanguageSchema.optional(),
  durationMinutes: z.number().int().min(5).max(480),
  timeFormat: TimeFormatSchema.optional(),
  instructions: z.string().optional(),
  chapters: z.array(SyllabusChapterSchema),
  syllabusNotes: z.string().optional(),
  difficultyPreset: DifficultyPresetSchema,
  difficultyMix: DifficultyMixSchema,
  difficultyCustomPrompt: z.string().optional(),
  sections: z.array(SectionBlueprintSchema),
  finalCustomPrompt: z.string().optional(),
  attachments: z.array(z.custom<AttachmentMeta>()).optional(),
  referenceAttachments: z.array(z.custom<AttachmentMeta>()).optional(),
  security: ExamSecuritySchema.optional(),
  updatedAt: z.number(),
});
export type ExamBlueprint = z.infer<typeof ExamBlueprintSchema>;

export const GeneratedBySchema = z.object({
  mode: AppModeSchema,
  provider: ProviderIdSchema,
  model: z.string().optional(),
  generatedAt: z.number(),
});
export type GeneratedBy = z.infer<typeof GeneratedBySchema>;

export const QuestionItemSchema = z.object({
  id: z.string(),
  number: z.number().int().positive(),
  type: QuestionTypeSchema,
  prompt: z.string(),
  options: z.array(z.string()).optional(),
  correctAnswer: z.union([z.string(), z.array(z.string())]).optional(),
  acceptedAnswers: z.array(z.string()).optional(),
  numericTolerance: z.number().nonnegative().optional(),
  blanksCount: z.number().int().min(1).max(8).optional(),
  subParts: z.array(SubPartSchema).optional(), // Roman numeral sub-questions (i), (ii), (iii)
  markingOverride: MarkingSchemeSchema.optional(), // Per-question custom marking rule!
  hint: z.string().optional(),
  rubric: z.string().optional(),
  rubricCriteria: z.array(RubricCriterionSchema).optional(),
  solutionSteps: z.string().optional(),
  diagramNote: z.string().optional(),
  allowSolutionUpload: z.boolean().optional(),
  chapterTag: z.string().optional(),
  difficulty: z.enum(["easy", "medium", "hard", "hots"]).optional(),
});
export type QuestionItem = z.infer<typeof QuestionItemSchema>;

export const PaperSectionSchema = z.object({
  id: z.string(),
  title: z.string(),
  instructions: z.string().optional(),
  questionType: QuestionTypeSchema,
  timeLimitMinutes: z.number().int().min(1).max(360).optional(),
  enforceSectionTimer: z.boolean().optional(),
  numberingStyle: NumberingStyleSchema.optional(),
  marking: MarkingSchemeSchema,
  allowSolutionUpload: z.boolean().optional(),
  questions: z.array(QuestionItemSchema),
});
export type PaperSection = z.infer<typeof PaperSectionSchema>;

export const ExamPaperSchema = z.object({
  version: z.literal(1),
  id: z.string(),
  examName: z.string(),
  topic: z.string(),
  language: AppLanguageSchema.optional(),
  durationMinutes: z.number().int().min(1).max(480),
  timeFormat: TimeFormatSchema.optional(),
  greetingNote: z.string().optional(),
  generalInstructions: z.array(z.string()),
  difficultyLabel: z.string(),
  authorType: AuthorTypeSchema.optional(), // "ai" | "human"
  origin: z.enum(["generated", "past_paper_converted", "similar_from_past", "human_authored"]).optional(),
  security: ExamSecuritySchema.optional(),
  generatedBy: GeneratedBySchema,
  sections: z.array(PaperSectionSchema),
  sourceBlueprint: ExamBlueprintSchema.optional(),
});
export type ExamPaper = z.infer<typeof ExamPaperSchema>;

export const SharedPaperPayloadSchema = z.object({
  v: z.literal(1),
  paper: ExamPaperSchema,
});
export type SharedPaperPayload = z.infer<typeof SharedPaperPayloadSchema>;

export const PastPaperAnalysisSchema = z.object({
  examName: z.string(),
  topic: z.string(),
  durationMinutes: z.number().int().min(5).max(480),
  inferredSyllabusSummary: z.string(),
  chapters: z.array(SyllabusChapterSchema),
  difficultyPreset: DifficultyPresetSchema,
  difficultyMix: DifficultyMixSchema,
  difficultyNotes: z.string().optional(),
  markingSummary: z.string().optional(),
  sections: z.array(SectionBlueprintSchema),
  convertedPaper: ExamPaperSchema.optional(),
});
export type PastPaperAnalysis = z.infer<typeof PastPaperAnalysisSchema>;

export interface UserProfile {
  firstName: string;
  uiLanguage?: AppLanguage;
  defaultPaperLanguage?: AppLanguage;
  onboardingComplete: boolean;
  mode: AppMode;
  provider: ProviderId;
  apiKeys: Partial<Record<ProviderId, string>>;
  selectedModels: Partial<Record<ProviderId, string>>;
  fetchedModels: Partial<Record<ProviderId, ModelInfo[]>>;
  agentChecklistDone: Partial<Record<ProviderId, string[]>>;
  updatedAt: number;
}

export interface ModelInfo {
  id: string;
  label: string;
  contextWindow?: number;
  supportsVision?: boolean;
  source: "live" | "fallback";
}

export type ConfidenceLevel = "sure" | "unsure" | "guess";
export type ErrorTag = "concept" | "careless" | "calculation" | "time";

export interface QuestionAttempt {
  questionId: string;
  textAnswer?: string;
  subPartAnswers?: Record<string, string>;
  selectedOption?: string;
  selectedOptions?: string[];
  blankAnswers?: string[];
  solutionImageId?: string;
  solutionImageName?: string;
  solutionNotes?: string;
  scratchpad?: string;
  checkedCriteriaIds?: string[];
  confidence?: ConfidenceLevel;
  errorTag?: ErrorTag;
  flagged?: boolean;
}

export interface QuestionGrade {
  questionId: string;
  status: "correct" | "incorrect" | "partial" | "skipped" | "pending_ai" | "checked_ai" | "checked_human";
  awarded: number;
  maxMarks: number;
  feedback?: string;
  checkedBy?: "auto" | "self" | "human" | "ai";
}

export interface PaperAttemptRecord {
  paperId: string;
  answers: Record<string, QuestionAttempt>;
  grades?: Record<string, QuestionGrade>;
  submittedAt?: number;
  elapsedSeconds: number;
  sectionElapsed?: Record<string, number>;
  focusSwitches?: number;
  totalAwarded?: number;
  totalMax?: number;
}

export interface ReaderPrefs {
  fontFamily: "serif" | "sans" | "mono";
  surfaceTone: "archival" | "crisp" | "slate";
  layoutMode: "sheet" | "focus";
  density: "spacious" | "balanced" | "compact";
  timeFormat: TimeFormat;
  securityEnabled: boolean;
  showTimer: boolean;
  showConfidence: boolean;
  showHints: boolean;
  showScratchpad: boolean;
}

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  fontFamily: "serif",
  surfaceTone: "archival",
  layoutMode: "sheet",
  density: "balanced",
  timeFormat: "mm:ss",
  securityEnabled: true,
  showTimer: true,
  showConfidence: true,
  showHints: true,
  showScratchpad: false,
};
