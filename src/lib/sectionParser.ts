import { QuestionType, SectionBlueprint } from "./types";
import { QUESTION_TYPE_MAP } from "./providers";

export interface SectionCommandResult {
  sections: SectionBlueprint[];
  summary: string;
  applied: boolean;
}

function makeId(prefix = "sec"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

function detectQuestionType(text: string): QuestionType | null {
  const lower = text.toLowerCase();
  if (/\b(proof|prove|theorem|diagram)\b/.test(lower)) return "proof";
  if (/\b(msq|multi[- ]?select|multiple correct)\b/.test(lower)) return "msq";
  if (/\b(fill|blank)\b/.test(lower)) return "fill_blank";
  if (/\b(box|integer|numeric|numerical|answer in (the )?box)\b/.test(lower)) return "box_answer";
  if (/\b(one[- ]?line|single[- ]?line|1[- ]?line)\b/.test(lower)) return "one_line";
  if (/\b(long|essay|detailed|derivation)\b/.test(lower)) return "long";
  if (/\b(short|brief|2-4)\b/.test(lower)) return "short";
  if (/\b(mcq|multiple choice|single choice)\b/.test(lower)) return "mcq";
  return null;
}

function parseMarksFromCommand(text: string): {
  correct?: number;
  incorrect?: number;
  skipped?: number;
} {
  const out: { correct?: number; incorrect?: number; skipped?: number } = {};
  const correctMatch = text.match(/([+-]?\d+(?:\.\d+)?)\s*(?:for|on|per)?\s*(?:a\s+)?(?:correct|right)/i);
  if (correctMatch) out.correct = Number(correctMatch[1]);

  const incorrectMatch = text.match(/([+-]?\d+(?:\.\d+)?)\s*(?:for|on|per)?\s*(?:an?\s+)?(?:incorrect|wrong|mistake)/i);
  if (incorrectMatch) out.incorrect = Number(incorrectMatch[1]);

  const skippedMatch = text.match(/([+-]?\d+(?:\.\d+)?)\s*(?:for|on|per)?\s*(?:skipped|unattempted|blank)/i);
  if (skippedMatch) out.skipped = Number(skippedMatch[1]);

  // Also support shorthand like "+1 / +0.3" or "+4/-1"
  if (out.correct === undefined && out.incorrect === undefined) {
    const slash = text.match(/([+-]?\d+(?:\.\d+)?)\s*\/\s*([+-]?\d+(?:\.\d+)?)/);
    if (slash) {
      out.correct = Number(slash[1]);
      out.incorrect = Number(slash[2]);
    }
  }
  return out;
}

function findTargetSectionIndex(text: string, sections: SectionBlueprint[]): number {
  const letterMatch = text.match(/\bsection\s+([a-h])\b/i);
  if (letterMatch) {
    const letter = letterMatch[1].toUpperCase();
    const byTitle = sections.findIndex((s) =>
      new RegExp(`\\bsection\\s+${letter}\\b`, "i").test(s.title)
    );
    if (byTitle >= 0) return byTitle;
    const byAlpha = letter.charCodeAt(0) - 65;
    if (byAlpha >= 0 && byAlpha < sections.length) return byAlpha;
  }
  const numMatch = text.match(/\bsection\s+(\d+)\b/i);
  if (numMatch) {
    const idx = Number(numMatch[1]) - 1;
    if (idx >= 0 && idx < sections.length) return idx;
  }
  // Match by section title words or question type
  const lower = text.toLowerCase();
  const byName = sections.findIndex((s) => s.title && lower.includes(s.title.toLowerCase()));
  if (byName >= 0) return byName;
  const qType = detectQuestionType(text);
  if (qType) {
    const byType = sections.findIndex((s) => s.questionType === qType);
    if (byType >= 0) return byType;
  }
  return sections.length > 0 ? sections.length - 1 : -1;
}

/**
 * Deterministic natural-language command parser so users in Agent Mode (or offline)
 * can dynamically add, update, delete sections and set arbitrary marking rules
 * (e.g. "+0.3 for incorrect and +1 for correct") with zero latency.
 */
export function applyLocalSectionCommand(
  command: string,
  sections: SectionBlueprint[]
): SectionCommandResult {
  const text = command.trim();
  if (!text) {
    return { sections, summary: "Enter a section command first.", applied: false };
  }

  const lower = text.toLowerCase();

  // DELETE / REMOVE
  if (/\b(delete|remove|drop)\b/.test(lower)) {
    if (/\ball\b/.test(lower)) {
      return {
        sections: [],
        summary: "Cleared all sections.",
        applied: true,
      };
    }
    const idx = findTargetSectionIndex(text, sections);
    if (idx < 0) {
      return { sections, summary: "Could not find a section to remove.", applied: false };
    }
    const removed = sections[idx];
    return {
      sections: sections.filter((_, i) => i !== idx),
      summary: `Removed "${removed.title}".`,
      applied: true,
    };
  }

  // ADD / CREATE / NEW
  if (/\b(add|create|insert|new|append)\b/.test(lower)) {
    const qType = detectQuestionType(text) ?? "mcq";
    const meta = QUESTION_TYPE_MAP[qType];
    const countMatch = text.match(/(\d+)\s*(?:q|qs|questions?|items?|problems?)?/i);
    // Avoid mistaking marks like "+1" or "0.3" for question count
    const cleanForCount = text.replace(/[+-]?\d+(?:\.\d+)?\s*(?:for|on|per|\/)\s*(?:a\s+|an?\s+)?(?:correct|wrong|incorrect|skipped|unattempted|right)/gi, "");
    const safeCountMatch = cleanForCount.match(/\b(\d{1,2})\s*(?:q|qs|questions?|items?|problems?)\b/i);
    const questionCount = safeCountMatch
      ? Math.max(1, Math.min(60, Number(safeCountMatch[1])))
      : countMatch && Number(countMatch[1]) >= 1 && Number(countMatch[1]) <= 30 && !/[\+\-\.]/.test(countMatch[1])
      ? Number(countMatch[1])
      : 4;

    const marks = parseMarksFromCommand(text);
    const nextLetter = String.fromCharCode(65 + sections.length);
    const titleQuoted = text.match(/["“]([^"”]+)["”]/);
    const allowUpload =
      /\b(upload|photo|image|diagram|picture|scan)\b/.test(lower) ||
      meta.defaultSolutionUpload;

    const newSection: SectionBlueprint = {
      id: makeId(),
      title: titleQuoted
        ? titleQuoted[1].trim()
        : `Section ${nextLetter} — ${meta.label}`,
      questionType: qType,
      questionCount,
      marking: {
        correct: marks.correct ?? (qType === "proof" || qType === "long" ? 5 : 1),
        incorrect: marks.incorrect ?? 0,
        skipped: marks.skipped ?? 0,
        label: marks.incorrect && marks.incorrect > 0 ? "Encouraging" : undefined,
      },
      allowSolutionUpload: allowUpload,
      includeRubric: !meta.autoGradable,
    };

    return {
      sections: [...sections, newSection],
      summary: `Added "${newSection.title}" (${questionCount} ${meta.shortLabel}, ${newSection.marking.correct >= 0 ? "+" : ""}${newSection.marking.correct} / ${newSection.marking.incorrect >= 0 ? "+" : ""}${newSection.marking.incorrect}).`,
      applied: true,
    };
  }

  // UPDATE / SET / CHANGE / MAKE / GIVE
  if (/\b(set|change|update|make|give|allot|allow|enable|disable|toggle|rename)\b/.test(lower)) {
    const idx = findTargetSectionIndex(text, sections);
    if (idx < 0) {
      return { sections, summary: "Add a section first before updating it.", applied: false };
    }
    const target = sections[idx];
    const marks = parseMarksFromCommand(text);
    const qType = detectQuestionType(text);
    const countMatch = text.match(/\b(\d{1,2})\s*(?:q|qs|questions?|items?|problems?)\b/i);
    const wantsUpload = /\b(allow|enable|with)\s+.*(upload|photo|image|diagram)\b/.test(lower);
    const noUpload = /\b(disable|no|remove|without)\s+.*(upload|photo|image)\b/.test(lower);

    const updated: SectionBlueprint = {
      ...target,
      questionType: qType ?? target.questionType,
      questionCount: countMatch ? Math.max(1, Math.min(60, Number(countMatch[1]))) : target.questionCount,
      marking: {
        ...target.marking,
        correct: marks.correct ?? target.marking.correct,
        incorrect: marks.incorrect ?? target.marking.incorrect,
        skipped: marks.skipped ?? target.marking.skipped,
      },
      allowSolutionUpload: noUpload
        ? false
        : wantsUpload
        ? true
        : target.allowSolutionUpload,
    };

    const next = sections.map((s, i) => (i === idx ? updated : s));
    return {
      sections: next,
      summary: `Updated "${updated.title}" (${updated.questionCount} ${QUESTION_TYPE_MAP[updated.questionType].shortLabel}, ${updated.marking.correct >= 0 ? "+" : ""}${updated.marking.correct} / ${updated.marking.incorrect >= 0 ? "+" : ""}${updated.marking.incorrect}).`,
      applied: true,
    };
  }

  // Fallback: if marks appear directly, apply to last section
  const marksOnly = parseMarksFromCommand(text);
  if (
    sections.length > 0 &&
    (marksOnly.correct !== undefined || marksOnly.incorrect !== undefined)
  ) {
    const idx = findTargetSectionIndex(text, sections);
    const updated = {
      ...sections[idx],
      marking: {
        ...sections[idx].marking,
        correct: marksOnly.correct ?? sections[idx].marking.correct,
        incorrect: marksOnly.incorrect ?? sections[idx].marking.incorrect,
        skipped: marksOnly.skipped ?? sections[idx].marking.skipped,
      },
    };
    return {
      sections: sections.map((s, i) => (i === idx ? updated : s)),
      summary: `Updated marking on "${updated.title}".`,
      applied: true,
    };
  }

  return {
    sections,
    summary:
      'Try: "Add a Proof section with 2 questions, +5 correct, allow photo upload" or "Give +0.3 for incorrect and +1 for correct on Section A".',
    applied: false,
  };
}
