import {
  ExamBlueprint,
  ExamPaper,
  ExamPaperSchema,
  PaperSection,
  PastPaperAnalysis,
  PastPaperAnalysisSchema,
  ProviderId,
  QuestionAttempt,
  SectionBlueprint,
  SectionBlueprintSchema,
} from "./types";
import { NAME_TOKEN, scrubLocalName } from "./privacy";
import { formatMark } from "./scoring";
import { QUESTION_TYPE_MAP } from "./providers";
import { z } from "zod";

/**
 * Builds a privacy-safe generation prompt that NEVER contains the user's real name.
 * Instructs the AI to emit `<name>` wherever addressing the learner.
 */
export function buildGenerationPrompt(
  blueprint: ExamBlueprint,
  localFirstName: string | undefined,
  options: { provider: ProviderId; mode: "agent" | "api"; model?: string }
): string {
  const safeChapters = blueprint.chapters.length
    ? blueprint.chapters
        .map(
          (c, i) =>
            `${i + 1}. ${c.chapter || "Untitled chapter"}` +
            (c.referenceBook ? ` | Book: ${c.referenceBook}` : "") +
            (c.whereToFind ? ` | Location: ${c.whereToFind}` : "") +
            (c.weightage ? ` | Weight: ${c.weightage}%` : "")
        )
        .join("\n")
    : "Follow attached syllabus PDF/images and exam topic.";

  const safeSections = blueprint.sections
    .map((s, i) => {
      const meta = QUESTION_TYPE_MAP[s.questionType];
      return [
        `Section ${i + 1}: "${s.title}"`,
        `  - Type: ${s.questionType} (${meta.label})`,
        `  - Question count: ${s.questionCount}`,
        `  - Marking: correct=${formatMark(s.marking.correct)}, incorrect=${formatMark(s.marking.incorrect)}, skipped=${formatMark(s.marking.skipped)}`,
        s.marking.customFormula ? `  - Custom section scoring formula: ${s.marking.customFormula}` : null,
        s.marking.freeWrongAllowance ? `  - Grace wrong allowance (unpenalized first misses): ${s.marking.freeWrongAllowance}` : null,
        s.marking.attemptBonus ? `  - Full-section attempt bonus: ${formatMark(s.marking.attemptBonus)}` : null,
        s.marking.sectionFloor !== undefined ? `  - Minimum section score floor: ${s.marking.sectionFloor}` : null,
        s.marking.sectionCap !== undefined ? `  - Maximum section score cap: ${s.marking.sectionCap}` : null,
        s.marking.partialMode && s.marking.partialMode !== "none" ? `  - Partial credit mode: ${s.marking.partialMode}${s.marking.partialUnit !== undefined ? ` (${formatMark(s.marking.partialUnit)} per item)` : ""}` : null,
        s.marking.partialRule ? `  - Custom marking/partial logic: ${s.marking.partialRule}` : null,
        s.marking.rubricCriteria?.length
          ? `  - Rubric criteria weights: ${s.marking.rubricCriteria.map((c) => `${c.label} (${c.points} pts)`).join(", ")}`
          : null,
        `  - Allow solution photo upload: ${s.allowSolutionUpload ? "true" : "false"}`,
        `  - Include rubric/solution steps: ${s.includeRubric ? "true" : "false"}`,
        s.timeLimitMinutes ? `  - Section time limit: ${s.timeLimitMinutes} minutes${s.enforceSectionTimer ? " (strict)" : ""}` : null,
        s.numberingStyle ? `  - Numbering style: ${s.numberingStyle}` : null,
        s.customPrompt ? `  - Section instructions: ${s.customPrompt}` : null,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");

  const attachmentLine =
    blueprint.attachments && blueprint.attachments.length > 0
      ? `Attached syllabus files (${blueprint.attachments.length}): ${blueprint.attachments
          .map((a) => `${a.name} (${a.kind})`)
          .join(", ")}. Ground questions strictly in these files and chapters.`
      : "No files attached — rely on the written syllabus above.";

  const refLine =
    blueprint.referenceAttachments && blueprint.referenceAttachments.length > 0
      ? `\nREFERENCE STYLE PAPER (${blueprint.referenceAttachments.length}): ${blueprint.referenceAttachments
          .map((a) => `${a.name}`)
          .join(", ")}. Mirror the rigor, question framing, and style while writing brand-new original questions.`
      : "";

  const targetLang = blueprint.language || "en";
  const rawPrompt = `You are an expert examination author designing a rigorous, publication-grade exam paper.

LANGUAGE RULE (CRITICAL):
- Target paper language code: "${targetLang}".
- Write ALL user-facing text (examName, topic, greetingNote, generalInstructions, section titles/instructions, question prompts, options, hints, rubrics, and solutionSteps) strictly in language "${targetLang}".
- Keep all JSON property keys and enum values in English.

PRIVACY & GREETING RULE (CRITICAL):
- Never ask for or guess the learner's real name.
- Whenever addressing the learner in greetingNote or feedback/instructions, write the EXACT literal placeholder ${NAME_TOKEN} (including angle brackets). The app replaces ${NAME_TOKEN} locally on the user's device.

EXAM BLUEPRINT
- Exam Name: ${blueprint.examName || "Untitled Exam"}
- Topic / Subject: ${blueprint.topic || "General"}
- Language: ${targetLang}
- Duration: ${blueprint.durationMinutes} minutes
- Difficulty Preset: ${blueprint.difficultyPreset} (Easy ${blueprint.difficultyMix.easy}%, Medium ${blueprint.difficultyMix.medium}%, Hard ${blueprint.difficultyMix.hard}%, HOTS ${blueprint.difficultyMix.hots}%)
${blueprint.difficultyCustomPrompt ? `- Difficulty Instructions: ${blueprint.difficultyCustomPrompt}` : ""}
${blueprint.instructions ? `- Exam Header Instructions: ${blueprint.instructions}` : ""}

SYLLABUS & REFERENCES
${safeChapters}
${blueprint.syllabusNotes ? `Additional notes: ${blueprint.syllabusNotes}` : ""}
${attachmentLine}${refLine}

SECTIONS & MARKING SCHEMES
${safeSections}

${blueprint.finalCustomPrompt ? `FINAL CUSTOM PROMPT\n${blueprint.finalCustomPrompt}\n` : ""}
QUESTION TYPE & MATH FORMATTING RULES
- Use KaTeX-compatible LaTeX for ALL mathematical expressions: inline \`$...$\` and display \`$$...$$\` (escape backslashes cleanly inside JSON strings).
- Include Roman numeral sub-parts \`subParts: [{ "id": "sp1", "label": "(i)", "prompt": "...", "marks": 2 }]\` when multi-part proofs/derivations improve clarity.
- "mcq": 4 options prefixed "A) ", "B) ", "C) ", "D) ". Set correctAnswer to "A", "B", "C", or "D". Distribute correct letters evenly.
- "msq": Explicitly state "One or more options is/are correct" (translated into "${targetLang}") in the section title or instructions. 4 options prefixed "A) ".."D) ". Set correctAnswer to an array of letters e.g. ["A", "C"] or ["B", "D"]. Vary the number and position of correct options naturally (avoid making 3 options like A, B, D correct repeatedly).
- "box_answer": integer/numeric/concise box expression. Set correctAnswer to exact string, optional numericTolerance (e.g. 0.01).
- "fill_blank": place "___" once per blank inside prompt (set blanksCount). Set correctAnswer to array of blank strings in order.
- "one_line": short factual/conceptual line. Set correctAnswer and optional acceptedAnswers array.
- "short" / "long" / "proof": include crisp rubric, rubricCriteria array with point weights, & solutionSteps. For "proof", include diagramNote if a sketch/diagram helps, and set allowSolutionUpload: true.
- Honor the EXACT marking numbers even when unusual or formula-based.

OUTPUT FORMAT
Return ONLY one valid JSON object inside a single \`\`\`json code block matching this exact schema (no trailing commas, no markdown outside the block):
{
  "version": 1,
  "id": "paper_${Date.now().toString(36)}",
  "examName": "${(blueprint.examName || "Untitled Exam").replace(/"/g, '\\"')}",
  "topic": "${(blueprint.topic || "General").replace(/"/g, '\\"')}",
  "language": "${targetLang}",
  "durationMinutes": ${blueprint.durationMinutes},
  "greetingNote": "Welcome, ${NAME_TOKEN}. Read each section's exact marking rule before answering.",
  "generalInstructions": ["..."],
  "difficultyLabel": "${blueprint.difficultyPreset}",
  "generatedBy": {
    "mode": "${options.mode}",
    "provider": "${options.provider}"${options.model ? `,\n    "model": "${options.model}"` : ""},
    "generatedAt": ${Date.now()}
  },
  "sections": [
    {
      "id": "sec_1",
      "title": "...",
      "instructions": "...",
      "questionType": "mcq",
      "marking": { "correct": 1, "incorrect": 0, "skipped": 0, "partialRule": "" },
      "allowSolutionUpload": false,
      "questions": [
        {
          "id": "q_1",
          "number": 1,
          "type": "mcq",
          "prompt": "...",
          "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
          "correctAnswer": "A",
          "hint": "...",
          "rubric": "...",
          "solutionSteps": "...",
          "chapterTag": "...",
          "difficulty": "medium"
        }
      ]
    }
  ]
}`;

  return scrubLocalName(rawPrompt, localFirstName);
}

/**
 * Builds a prompt to ask an API model to mutate the current sections dynamically.
 */
export function buildSectionMutationPrompt(
  instruction: string,
  currentSections: SectionBlueprint[],
  localFirstName?: string
): string {
  const clean = scrubLocalName(instruction, localFirstName);
  return `Update this exam paper's sections JSON based on the user's request.
Support adding, creating, reordering, editing, or deleting sections, and ANY numeric marking scheme (including positive marks for incorrect answers like +0.3).
Allowed questionType values: mcq, msq, box_answer, fill_blank, one_line, short, long, proof.

CURRENT SECTIONS:
${JSON.stringify(currentSections, null, 2)}

USER REQUEST:
${clean}

Return ONLY valid JSON: { "summary": "Short confirmation message", "sections": [ ...SectionBlueprint[] ] }`;
}

/**
 * Builds a prompt to evaluate subjective / proof-based responses (and uploaded solution images).
 */
export function buildCheckingPrompt(
  paper: ExamPaper,
  items: Array<{
    section: PaperSection;
    question: PaperSection["questions"][number];
    attempt?: QuestionAttempt;
    hasImage: boolean;
  }>,
  localFirstName?: string
): string {
  const fullContext = {
    examName: paper.examName,
    topic: paper.topic,
    authorType: paper.authorType ?? "ai",
    difficultyLabel: paper.difficultyLabel,
    durationMinutes: paper.durationMinutes,
    generalInstructions: paper.generalInstructions,
    originalGenerationBlueprint: paper.sourceBlueprint
      ? {
          syllabusChapters: paper.sourceBlueprint.chapters,
          syllabusNotes: paper.sourceBlueprint.syllabusNotes,
          difficultyPreset: paper.sourceBlueprint.difficultyPreset,
          difficultyMix: paper.sourceBlueprint.difficultyMix,
          difficultyCustomPrompt: paper.sourceBlueprint.difficultyCustomPrompt,
          finalCustomPrompt: paper.sourceBlueprint.finalCustomPrompt,
        }
      : null,
    paperStructureOverview: paper.sections.map((s) => ({
      id: s.id,
      title: s.title,
      questionType: s.questionType,
      timeLimitMinutes: s.timeLimitMinutes,
      marking: s.marking,
      questionCount: s.questions.length,
    })),
  };

  const payload = items.map(({ section, question, attempt, hasImage }) => ({
    questionId: question.id,
    number: question.number,
    sectionTitle: section.title,
    type: question.type,
    prompt: question.prompt,
    romanSubParts: question.subParts?.map((sp, i) => ({
      label: sp.label || `(${["i","ii","iii","iv","v","vi","vii","viii"][i] ?? i + 1})`,
      prompt: sp.prompt,
      marks: sp.marks,
      authorExpectedAnswer: sp.correctAnswer,
      authorSolution: sp.solution,
      studentSubPartAnswer: attempt?.subPartAnswers?.[sp.id] ?? "",
    })),
    authorCorrectAnswer: question.correctAnswer,
    authorSolutionSteps: question.solutionSteps,
    rubric: question.rubric ?? "Grade rigor, clarity, notation, and mathematical correctness.",
    rubricCriteria: question.rubricCriteria ?? section.marking.rubricCriteria,
    effectiveMarking: question.markingOverride ?? section.marking,
    usesCustomQuestionOverride: Boolean(question.markingOverride),
    studentTypedAnswer: attempt?.textAnswer ?? "",
    studentNotesForChecker: attempt?.solutionNotes ?? "",
    hasUploadedSolutionImage: hasImage,
  }));

  const paperLang = paper.language || "en";
  const raw = `You are a fair, expert senior examiner grading a paper (${paper.authorType === "human" ? "Human-Authored" : "AI-Generated"}) titled "${paper.examName}".

LANGUAGE RULE:
- Write ALL feedback strictly in language code "${paperLang}".

PRIVACY RULE:
- Address the learner strictly using the literal placeholder ${NAME_TOKEN}. Never ask for or guess a real name.

FULL GENERATION & PAPER CONTEXT:
${JSON.stringify(fullContext, null, 2)}

GRADING INSTRUCTIONS:
- Use the full blueprint/syllabus/difficulty context, author solution steps, rubric criteria, Roman sub-parts, and each item's effectiveMarking (including custom formulas, negative/positive wrong rules, grace allowances, or partial rules).
- Inspect any attached handwritten solution/diagram photos carefully for proof steps, equations, and geometry.
- Format any equations in your feedback with clean KaTeX LaTeX ($...$ inline, $$...$$ display).
- Be specific about what earned marks, what lost marks, and one concrete tip to improve.

ITEMS TO GRADE:
${JSON.stringify(payload, null, 2)}

Return ONLY valid JSON:
{
  "grades": [
    {
      "questionId": "q_id",
      "awarded": 4.5,
      "feedback": "Step-by-step evaluation for ${NAME_TOKEN} referencing each rubric criterion and Roman sub-part where present."
    }
  ]
}`;

  return scrubLocalName(raw, localFirstName);
}

/**
 * Resiliently extracts a JSON object from raw LLM output (code fences, surrounding chat prose,
 * smart quotes, trailing commas).
 */
export function extractJsonFromAiReply(raw: string): unknown {
  let candidate = raw.trim();
  const fenced = candidate.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    candidate = fenced[1].trim();
  } else {
    const firstBrace = candidate.indexOf("{");
    const lastBrace = candidate.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      candidate = candidate.slice(firstBrace, lastBrace + 1);
    }
  }

  // Normalize typographic quotes & remove trailing commas before } or ]
  const sanitized = candidate
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/,\s*([}\]])/g, "$1");

  return JSON.parse(sanitized) as unknown;
}

export function parseGeneratedPaperReply(
  raw: string,
  meta: { mode: "agent" | "api"; provider: ProviderId; model?: string }
): { ok: true; paper: ExamPaper } | { ok: false; error: string } {
  try {
    const parsed = extractJsonFromAiReply(raw) as Record<string, unknown>;
    const normalized: Record<string, unknown> = {
      version: 1,
      id:
        typeof parsed.id === "string" && parsed.id.trim()
          ? parsed.id
          : `paper_${Date.now().toString(36)}`,
      examName: typeof parsed.examName === "string" ? parsed.examName : "Untitled Exam",
      topic: typeof parsed.topic === "string" ? parsed.topic : "General",
      durationMinutes:
        typeof parsed.durationMinutes === "number" ? parsed.durationMinutes : 60,
      greetingNote:
        typeof parsed.greetingNote === "string"
          ? parsed.greetingNote
          : `Welcome, ${NAME_TOKEN}. Read each section's exact marking rule carefully.`,
      generalInstructions: Array.isArray(parsed.generalInstructions)
        ? parsed.generalInstructions.map(String)
        : ["Answer all sections following the marking rule printed above each section."],
      difficultyLabel:
        typeof parsed.difficultyLabel === "string" ? parsed.difficultyLabel : "custom",
      ...(typeof parsed.language === "string" &&
      ["en", "hi", "es", "fr", "de", "ja", "ar", "bn", "ta"].includes(parsed.language)
        ? { language: parsed.language }
        : {}),
      authorType: parsed.authorType === "human" ? "human" : "ai",
      origin:
        parsed.origin === "past_paper_converted" ||
        parsed.origin === "similar_from_past" ||
        parsed.origin === "human_authored"
          ? parsed.origin
          : "generated",
      ...(parsed.timeFormat === "mm:ss" ||
      parsed.timeFormat === "hh:mm:ss" ||
      parsed.timeFormat === "compact"
        ? { timeFormat: parsed.timeFormat }
        : {}),
      ...(parsed.security && typeof parsed.security === "object"
        ? { security: parsed.security }
        : {}),
      generatedBy: {
        mode: meta.mode,
        provider: meta.provider,
        ...(meta.mode === "api" && meta.model ? { model: meta.model } : {}),
        generatedAt: Date.now(),
      },
      sections: Array.isArray(parsed.sections) ? parsed.sections : [],
    };

    const validated = ExamPaperSchema.safeParse(normalized);
    if (!validated.success) {
      const firstIssue = validated.error.issues[0];
      return {
        ok: false,
        error: `Paper format issue at ${firstIssue?.path.join(".") || "root"}: ${firstIssue?.message ?? "invalid structure"}.`,
      };
    }

    if (validated.data.sections.length === 0) {
      return { ok: false, error: "The returned JSON did not contain any sections." };
    }

    return { ok: true, paper: validated.data };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Could not parse JSON from reply (${err.message}). Make sure you copied the full JSON block.`
          : "Could not parse JSON from reply.",
    };
  }
}

export function parseSectionMutationReply(
  raw: string
): { ok: true; sections: SectionBlueprint[]; summary: string } | { ok: false; error: string } {
  try {
    const parsed = extractJsonFromAiReply(raw) as {
      summary?: string;
      sections?: unknown;
    };
    const arrSchema = z.array(SectionBlueprintSchema);
    const result = arrSchema.safeParse(parsed.sections);
    if (!result.success) {
      return { ok: false, error: "AI returned an invalid sections layout." };
    }
    return {
      ok: true,
      sections: result.data,
      summary:
        typeof parsed.summary === "string"
          ? parsed.summary
          : "Updated paper sections with AI.",
    };
  } catch {
    return { ok: false, error: "Could not read section JSON from AI reply." };
  }
}

export function parseCheckingReply(
  raw: string
):
  | {
      ok: true;
      grades: Array<{ questionId: string; awarded: number; feedback: string }>;
    }
  | { ok: false; error: string } {
  try {
    const parsed = extractJsonFromAiReply(raw) as { grades?: unknown };
    const schema = z.array(
      z.object({
        questionId: z.string(),
        awarded: z.number().finite(),
        feedback: z.string(),
      })
    );
    const check = schema.safeParse(parsed.grades);
    if (!check.success) {
      return { ok: false, error: "Checking reply did not match expected grade schema." };
    }
    return { ok: true, grades: check.data };
  } catch {
    return { ok: false, error: "Could not parse checking JSON reply." };
  }
}

/**
 * Builds a prompt asking AI to reverse-engineer an uploaded past/previous exam paper
 * (PDF or photos): predict exam name, topic, syllabus chapters, difficulty mix,
 * sections, exact marking scheme/formulas, AND optionally transcribe full questions
 * so the user can convert it into a crisp interactive/PDF booklet or generate a fresh similar exam.
 */
export function buildPastPaperAnalysisPrompt(options: {
  provider: ProviderId;
  mode: "agent" | "api";
  model?: string;
  includeFullTranscription: boolean;
  userNotes?: string;
  localFirstName?: string;
}): string {
  const raw = `You are an expert academic analyst and exam-structure reverse engineer.
Analyze the attached previous/past exam paper (PDF or page photos) thoroughly.

PRIVACY RULE:
- Never ask for or guess any personal name. Wherever addressing the learner, emit the EXACT literal placeholder ${NAME_TOKEN}.

TASKS
1. Predict the exact Exam Name, Subject/Topic, and realistic Duration (minutes).
2. Infer the covered Syllabus Chapters (chapter name, likely textbook/reference source, approximate weightage %).
3. Predict the Difficulty Preset ("foundation" | "standard" | "challenging" | "olympiad" | "custom") and Easy/Medium/Hard/HOTS percentage mix summing to 100.
4. Detect every Section with its questionType ("mcq" | "msq" | "box_answer" | "fill_blank" | "one_line" | "short" | "long" | "proof"), exact questionCount, and exact Marking Scheme (correct, incorrect — negative/zero/positive, skipped, freeWrongAllowance, sectionFloor, attemptBonus, customFormula using variables correct/incorrect/skipped/partial/attempted/total if non-linear, partialRule, rubricCriteria).
5. ${
    options.includeFullTranscription
      ? 'Transcribe the uploaded paper faithfully inside "convertedPaper" using the full ExamPaper schema so the learner can immediately practice it interactively or print a crisp PDF booklet.'
      : 'If readable, omit convertedPaper or include only the structure fields.'
  }
${options.userNotes ? `\nADDITIONAL USER NOTES:\n${options.userNotes}\n` : ""}

Return ONLY valid JSON inside a single \`\`\`json block matching:
{
  "examName": "...",
  "topic": "...",
  "durationMinutes": 90,
  "inferredSyllabusSummary": "Concise 2-sentence overview of tested topics.",
  "chapters": [
    { "id": "ch_1", "chapter": "...", "referenceBook": "...", "whereToFind": "...", "weightage": 40 }
  ],
  "difficultyPreset": "challenging",
  "difficultyMix": { "easy": 15, "medium": 35, "hard": 35, "hots": 15 },
  "difficultyNotes": "Brief justification of difficulty level.",
  "markingSummary": "Human-readable overview of marking rules.",
  "sections": [
    {
      "id": "sec_a",
      "title": "Section A — ...",
      "questionType": "mcq",
      "questionCount": 5,
      "marking": {
        "correct": 4,
        "incorrect": -1,
        "skipped": 0,
        "partialMode": "none",
        "customFormula": "",
        "partialRule": ""
      },
      "allowSolutionUpload": false,
      "includeRubric": true
    }
  ]${
    options.includeFullTranscription
      ? `,
  "convertedPaper": {
    "version": 1,
    "id": "paper_conv_${Date.now().toString(36)}",
    "examName": "...",
    "topic": "...",
    "durationMinutes": 90,
    "greetingNote": "Welcome, ${NAME_TOKEN}. Converted directly from your uploaded past paper.",
    "generalInstructions": ["..."],
    "difficultyLabel": "Challenging",
    "origin": "past_paper_converted",
    "generatedBy": {
      "mode": "${options.mode}",
      "provider": "${options.provider}"${options.model ? `, "model": "${options.model}"` : ""},
      "generatedAt": ${Date.now()}
    },
    "sections": [
      {
        "id": "sec_a",
        "title": "...",
        "questionType": "mcq",
        "marking": { "correct": 4, "incorrect": -1, "skipped": 0 },
        "allowSolutionUpload": false,
        "questions": [
          { "id": "q1", "number": 1, "type": "mcq", "prompt": "...", "options": ["A) ...","B) ...","C) ...","D) ..."], "correctAnswer": "A", "solutionSteps": "..." }
        ]
      }
    ]
  }`
      : ""
  }
}`;

  return scrubLocalName(raw, options.localFirstName);
}

export function parsePastPaperAnalysisReply(
  raw: string,
  meta: { mode: "agent" | "api"; provider: ProviderId; model?: string }
): { ok: true; analysis: PastPaperAnalysis } | { ok: false; error: string } {
  try {
    const parsed = extractJsonFromAiReply(raw) as Record<string, unknown>;
    const normalized: Record<string, unknown> = {
      examName: typeof parsed.examName === "string" ? parsed.examName : "Analyzed Past Paper",
      topic: typeof parsed.topic === "string" ? parsed.topic : "General",
      durationMinutes:
        typeof parsed.durationMinutes === "number" ? parsed.durationMinutes : 60,
      inferredSyllabusSummary:
        typeof parsed.inferredSyllabusSummary === "string"
          ? parsed.inferredSyllabusSummary
          : "Topics inferred directly from uploaded paper.",
      chapters: Array.isArray(parsed.chapters) ? parsed.chapters : [],
      difficultyPreset:
        typeof parsed.difficultyPreset === "string" ? parsed.difficultyPreset : "standard",
      difficultyMix:
        parsed.difficultyMix && typeof parsed.difficultyMix === "object"
          ? parsed.difficultyMix
          : { easy: 25, medium: 50, hard: 20, hots: 5 },
      difficultyNotes:
        typeof parsed.difficultyNotes === "string" ? parsed.difficultyNotes : undefined,
      markingSummary:
        typeof parsed.markingSummary === "string" ? parsed.markingSummary : undefined,
      sections: Array.isArray(parsed.sections) ? parsed.sections : [],
    };

    if (parsed.convertedPaper && typeof parsed.convertedPaper === "object") {
      const cp = parsed.convertedPaper as Record<string, unknown>;
      normalized.convertedPaper = {
        ...cp,
        version: 1,
        origin: "past_paper_converted",
        id:
          typeof cp.id === "string" && cp.id.trim()
            ? cp.id
            : `paper_conv_${Date.now().toString(36)}`,
        generatedBy: {
          mode: meta.mode,
          provider: meta.provider,
          ...(meta.mode === "api" && meta.model ? { model: meta.model } : {}),
          generatedAt: Date.now(),
        },
      };
    }

    const validated = PastPaperAnalysisSchema.safeParse(normalized);
    if (!validated.success) {
      const issue = validated.error.issues[0];
      return {
        ok: false,
        error: `Analysis format issue at ${issue?.path.join(".") || "root"}: ${issue?.message ?? "invalid structure"}.`,
      };
    }
    return { ok: true, analysis: validated.data };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Could not parse analysis JSON (${err.message}).`
          : "Could not parse analysis JSON.",
    };
  }
}
