import {
  ExamPaper,
  MarkingScheme,
  PaperSection,
  QuestionAttempt,
  QuestionGrade,
  QuestionItem,
} from "./types";
import { evaluateMarkingFormula } from "./formulaEngine";

function roundMark(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatMark(value: number): string {
  const r = roundMark(value);
  if (r > 0) return `+${r}`;
  if (r < 0) return `${r}`;
  return "0";
}

export function formatMarkingSummary(marking: MarkingScheme): string {
  if (marking.customFormula?.trim()) {
    return marking.label?.trim() || "Custom Formula";
  }
  const parts = [`${formatMark(marking.correct)} correct`];
  parts.push(`${formatMark(marking.incorrect)} wrong`);
  if (marking.skipped !== 0) {
    parts.push(`${formatMark(marking.skipped)} skipped`);
  }
  if (marking.freeWrongAllowance && marking.freeWrongAllowance > 0) {
    parts.push(`${marking.freeWrongAllowance} grace`);
  }
  return parts.join(" · ");
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function parseNumeric(value: string): number | null {
  const cleaned = value.trim().replace(/,/g, "").replace(/^\+/, "");
  if (!cleaned) return null;
  if (/^-?\d+\/\d+$/.test(cleaned)) {
    const [num, den] = cleaned.split("/").map(Number);
    return den === 0 ? null : num / den;
  }
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
}

function isAttemptEmpty(question: QuestionItem, attempt?: QuestionAttempt): boolean {
  if (!attempt) return true;
  if (
    attempt.subPartAnswers &&
    Object.values(attempt.subPartAnswers).some((v) => v.trim().length > 0)
  ) {
    return false;
  }
  switch (question.type) {
    case "mcq":
      return !attempt.selectedOption;
    case "msq":
      return !attempt.selectedOptions || attempt.selectedOptions.length === 0;
    case "fill_blank": {
      const blanks = attempt.blankAnswers ?? [];
      return blanks.length === 0 || blanks.every((b) => !b.trim());
    }
    default:
      return (
        !(attempt.textAnswer?.trim()) &&
        !attempt.solutionImageId &&
        !(attempt.checkedCriteriaIds?.length)
      );
  }
}

export function extractOptionLetter(optionOrValue: string): string {
  const trimmed = optionOrValue.trim();
  const match = trimmed.match(/^([A-H])(?:[).:\s]|$)/i);
  return match ? match[1].toUpperCase() : normalizeText(trimmed);
}

/**
 * Deterministic auto-grader supporting arbitrary linear, partial-credit,
 * rubric-checklist self-grading, per-question markingOverride, and custom formulas.
 */
export function gradeQuestionAuto(
  question: QuestionItem,
  sectionMarking: MarkingScheme,
  attempt?: QuestionAttempt
): QuestionGrade {
  const marking = question.markingOverride ?? sectionMarking;
  const criteria = question.rubricCriteria ?? marking.rubricCriteria ?? [];
  const subPartsSum = question.subParts?.reduce((s, sp) => s + (sp.marks ?? 0), 0) ?? 0;
  const maxMarks = roundMark(
    subPartsSum > 0 && !question.markingOverride
      ? subPartsSum
      : criteria.length > 0 && (question.type === "proof" || question.type === "long")
      ? criteria.reduce((sum, c) => sum + c.points, 0)
      : marking.correct
  );

  // If the learner explicitly checked rubric criteria on a subjective/proof item, compute live self-score
  if (
    (question.type === "proof" || question.type === "long" || question.type === "short") &&
    criteria.length > 0 &&
    attempt?.checkedCriteriaIds &&
    attempt.checkedCriteriaIds.length > 0
  ) {
    const awarded = roundMark(
      criteria
        .filter((c) => attempt.checkedCriteriaIds?.includes(c.id))
        .reduce((sum, c) => sum + c.points, 0)
    );
    return {
      questionId: question.id,
      status: awarded >= maxMarks ? "correct" : awarded > 0 ? "partial" : "incorrect",
      awarded,
      maxMarks,
      feedback: `Self-checked ${attempt.checkedCriteriaIds.length}/${criteria.length} rubric criteria (${formatMark(awarded)} / ${maxMarks}).`,
      checkedBy: "self",
    };
  }

  if (isAttemptEmpty(question, attempt)) {
    return {
      questionId: question.id,
      status: "skipped",
      awarded: roundMark(marking.skipped),
      maxMarks,
      feedback:
        marking.skipped !== 0
          ? `Unattempted (${formatMark(marking.skipped)} per rule).`
          : "Unattempted.",
      checkedBy: "auto",
    };
  }

  // Open-ended or uploaded solution image waits for rubric self-check or AI checker
  if (
    question.type === "proof" ||
    question.type === "long" ||
    question.type === "short" ||
    Boolean(attempt?.solutionImageId)
  ) {
    return {
      questionId: question.id,
      status: "pending_ai",
      awarded: 0,
      maxMarks,
      feedback: attempt?.solutionImageId
        ? "Solution photo attached — use rubric checklist or run AI check."
        : "Open-ended answer — use rubric checklist or run AI check.",
    };
  }

  if (question.type === "mcq") {
    const expected = String(question.correctAnswer ?? "");
    const got = attempt?.selectedOption ?? "";
    const isCorrect =
      normalizeText(got) === normalizeText(expected) ||
      extractOptionLetter(got) === extractOptionLetter(expected);
    return {
      questionId: question.id,
      status: isCorrect ? "correct" : "incorrect",
      awarded: roundMark(isCorrect ? marking.correct : marking.incorrect),
      maxMarks,
      feedback: isCorrect
        ? `Correct (${formatMark(marking.correct)}).`
        : `Expected ${expected}. Rule awarded ${formatMark(marking.incorrect)}.`,
      checkedBy: "auto",
    };
  }

  if (question.type === "msq") {
    const expectedList = Array.isArray(question.correctAnswer)
      ? question.correctAnswer
      : String(question.correctAnswer ?? "")
          .split(/[,;\s]+/)
          .filter(Boolean);
    const expectedSet = new Set(expectedList.map(extractOptionLetter));
    const gotSet = new Set((attempt?.selectedOptions ?? []).map(extractOptionLetter));

    const exact =
      expectedSet.size === gotSet.size && [...expectedSet].every((v) => gotSet.has(v));
    if (exact) {
      return {
        questionId: question.id,
        status: "correct",
        awarded: roundMark(marking.correct),
        maxMarks,
        feedback: `All correct options selected (${formatMark(marking.correct)}).`,
        checkedBy: "auto",
      };
    }

    const hasWrong = [...gotSet].some((v) => !expectedSet.has(v));
    const allowPartial =
      marking.partialMode === "proportional" ||
      marking.partialMode === "per_item" ||
      Boolean(marking.partialRule);

    if (!hasWrong && gotSet.size > 0 && expectedSet.size > 0 && allowPartial) {
      const partial =
        marking.partialMode === "per_item" && marking.partialUnit !== undefined
          ? roundMark(gotSet.size * marking.partialUnit)
          : roundMark((gotSet.size / expectedSet.size) * marking.correct);
      return {
        questionId: question.id,
        status: "partial",
        awarded: partial,
        maxMarks,
        feedback: `Partial match (${gotSet.size}/${expectedSet.size} right, no wrong picks): ${formatMark(partial)}.`,
        checkedBy: "auto",
      };
    }

    return {
      questionId: question.id,
      status: "incorrect",
      awarded: roundMark(marking.incorrect),
      maxMarks,
      feedback: `Expected ${[...expectedSet].join(", ")}. Rule awarded ${formatMark(marking.incorrect)}.`,
      checkedBy: "auto",
    };
  }

  if (question.type === "fill_blank") {
    const expectedList = Array.isArray(question.correctAnswer)
      ? question.correctAnswer
      : String(question.correctAnswer ?? "")
          .split("|")
          .map((s) => s.trim())
          .filter(Boolean);
    const gotList = attempt?.blankAnswers ?? [];
    const total = Math.max(expectedList.length, 1);
    let matches = 0;
    for (let i = 0; i < expectedList.length; i++) {
      const exp = normalizeText(expectedList[i]);
      const got = normalizeText(gotList[i] ?? "");
      if (exp && got === exp) matches++;
    }
    if (matches === total) {
      return {
        questionId: question.id,
        status: "correct",
        awarded: roundMark(marking.correct),
        maxMarks,
        feedback: `All blanks match (${formatMark(marking.correct)}).`,
        checkedBy: "auto",
      };
    }
    if (
      matches > 0 &&
      (marking.partialMode === "proportional" || marking.partialMode === "per_item")
    ) {
      const partial =
        marking.partialMode === "per_item" && marking.partialUnit !== undefined
          ? roundMark(matches * marking.partialUnit)
          : roundMark((matches / total) * marking.correct);
      return {
        questionId: question.id,
        status: "partial",
        awarded: partial,
        maxMarks,
        feedback: `${matches}/${total} blanks matched: ${formatMark(partial)}.`,
        checkedBy: "auto",
      };
    }
    return {
      questionId: question.id,
      status: "incorrect",
      awarded: roundMark(marking.incorrect),
      maxMarks,
      feedback: `${matches}/${total} blanks matched. Expected: ${expectedList.join(" | ")}.`,
      checkedBy: "auto",
    };
  }

  // box_answer and one_line
  const rawGot = attempt?.textAnswer ?? "";
  const candidates = [
    ...(Array.isArray(question.correctAnswer)
      ? question.correctAnswer
      : question.correctAnswer
      ? [question.correctAnswer]
      : []),
    ...(question.acceptedAnswers ?? []),
  ];

  const tol = question.numericTolerance ?? 0.005;
  const numGot = parseNumeric(rawGot);
  const matched = candidates.some((cand) => {
    if (normalizeText(rawGot) === normalizeText(cand)) return true;
    const numCand = parseNumeric(cand);
    if (numGot !== null && numCand !== null && Math.abs(numGot - numCand) <= tol) {
      return true;
    }
    return false;
  });

  if (!candidates.length) {
    return {
      questionId: question.id,
      status: "pending_ai",
      awarded: 0,
      maxMarks,
      feedback: "No canonical key attached — ready for rubric self-check or AI evaluation.",
    };
  }

  return {
    questionId: question.id,
    status: matched ? "correct" : "incorrect",
    awarded: roundMark(matched ? marking.correct : marking.incorrect),
    maxMarks,
    feedback: matched
      ? `Matched answer key (${formatMark(marking.correct)}).`
      : `Expected ${candidates[0]}. Rule awarded ${formatMark(marking.incorrect)}.`,
    checkedBy: "auto",
  };
}

export interface PaperScoreSummary {
  totalAwarded: number;
  totalMax: number;
  percentage: number;
  counts: {
    correct: number;
    incorrect: number;
    partial: number;
    skipped: number;
    pendingAi: number;
    checkedAi: number;
  };
  confidenceStats: {
    sureTotal: number;
    sureCorrect: number;
    guessTotal: number;
    guessCorrect: number;
    overconfidentMisses: string[];
  };
  sectionBreakdown: Array<{
    sectionId: string;
    title: string;
    awarded: number;
    rawAwarded: number;
    max: number;
    pendingAi: number;
    ruleNote?: string;
  }>;
  grades: Record<string, QuestionGrade>;
}

/**
 * Computes total paper score applying per-section custom formulas, grace wrong allowances,
 * attempt bonuses, floor/cap clamping, and confidence calibration analytics.
 */
export function scorePaper(
  paper: ExamPaper,
  answers: Record<string, QuestionAttempt>,
  existingAiGrades?: Record<string, QuestionGrade>
): PaperScoreSummary {
  const grades: Record<string, QuestionGrade> = {};
  const counts = {
    correct: 0,
    incorrect: 0,
    partial: 0,
    skipped: 0,
    pendingAi: 0,
    checkedAi: 0,
  };
  const confidenceStats = {
    sureTotal: 0,
    sureCorrect: 0,
    guessTotal: 0,
    guessCorrect: 0,
    overconfidentMisses: [] as string[],
  };
  let totalAwarded = 0;
  let totalMax = 0;

  const sectionBreakdown = paper.sections.map((section: PaperSection) => {
    let secCorrect = 0;
    let secIncorrect = 0;
    let secSkipped = 0;
    let secPartial = 0;
    let secAwarded = 0;
    let secMax = 0;
    let secPending = 0;
    const ruleNotes: string[] = [];

    for (const q of section.questions) {
      const prior = existingAiGrades?.[q.id];
      const grade =
        prior && (prior.checkedBy === "ai" || prior.checkedBy === "human")
          ? prior
          : gradeQuestionAuto(q, section.marking, answers[q.id]);

      grades[q.id] = grade;
      secAwarded += grade.awarded;
      secMax += grade.maxMarks;

      if (grade.status === "correct") {
        counts.correct++;
        secCorrect++;
      } else if (grade.status === "incorrect") {
        counts.incorrect++;
        secIncorrect++;
      } else if (grade.status === "partial") {
        counts.partial++;
        secPartial++;
      } else if (grade.status === "skipped") {
        counts.skipped++;
        secSkipped++;
      } else if (grade.status === "pending_ai") {
        counts.pendingAi++;
        secPending++;
      } else if (grade.status === "checked_ai" || grade.status === "checked_human") {
        counts.checkedAi++;
      }

      const conf = answers[q.id]?.confidence;
      if (conf === "sure" && grade.status !== "pending_ai" && grade.status !== "skipped") {
        confidenceStats.sureTotal++;
        if (grade.status === "correct") confidenceStats.sureCorrect++;
        else if (grade.status === "incorrect") {
          confidenceStats.overconfidentMisses.push(q.id);
        }
      } else if (conf === "guess" && grade.status !== "pending_ai" && grade.status !== "skipped") {
        confidenceStats.guessTotal++;
        if (grade.status === "correct") confidenceStats.guessCorrect++;
      }
    }

    const rawAwarded = roundMark(secAwarded);
    const totalQ = section.questions.length;
    const attemptedQ = totalQ - secSkipped;
    const grace = section.marking.freeWrongAllowance ?? 0;

    // 1. Grace wrong allowance (refund penalty on first N misses)
    if (!section.marking.customFormula && grace > 0 && secIncorrect > 0 && section.marking.incorrect < 0) {
      const forgiven = Math.min(grace, secIncorrect);
      secAwarded -= forgiven * section.marking.incorrect;
      ruleNotes.push(`${forgiven} grace miss${forgiven === 1 ? "" : "es"} forgiven`);
    }

    // 2. Section-level custom formula override
    if (section.marking.customFormula?.trim()) {
      const formulaRes = evaluateMarkingFormula(section.marking.customFormula, {
        correct: secCorrect,
        incorrect: secIncorrect,
        skipped: secSkipped,
        partial: secPartial,
        attempted: attemptedQ,
        total: totalQ,
        max_possible: secMax,
        wrong_after_grace: Math.max(0, secIncorrect - grace),
      });
      if (formulaRes.ok) {
        // Keep AI-graded, human-graded, or self-checked subjective points added on top if section mixes types
        const subjectivePoints = section.questions.reduce((sum, q) => {
          const g = grades[q.id];
          return g && (g.checkedBy === "ai" || g.checkedBy === "human" || g.checkedBy === "self")
            ? sum + g.awarded
            : sum;
        }, 0);
        secAwarded = formulaRes.value + subjectivePoints;
        ruleNotes.push(`Formula: ${section.marking.customFormula}`);
      }
    }

    // 3. Full-section attempt bonus
    if (section.marking.attemptBonus && secSkipped === 0 && totalQ > 0) {
      secAwarded += section.marking.attemptBonus;
      ruleNotes.push(`${formatMark(section.marking.attemptBonus)} completion bonus`);
    }

    // 4. Optional section floor / cap
    if (section.marking.sectionFloor !== undefined && secAwarded < section.marking.sectionFloor) {
      secAwarded = section.marking.sectionFloor;
      ruleNotes.push(`Floored at ${section.marking.sectionFloor}`);
    }
    if (section.marking.sectionCap !== undefined && secAwarded > section.marking.sectionCap) {
      secAwarded = section.marking.sectionCap;
      ruleNotes.push(`Capped at ${section.marking.sectionCap}`);
    }

    const finalSec = roundMark(secAwarded);
    totalAwarded += finalSec;
    totalMax += secMax;
    return {
      sectionId: section.id,
      title: section.title,
      awarded: finalSec,
      rawAwarded,
      max: roundMark(secMax),
      pendingAi: secPending,
      ruleNote: ruleNotes.length ? ruleNotes.join(" · ") : undefined,
    };
  });

  const roundedAwarded = roundMark(totalAwarded);
  const roundedMax = roundMark(totalMax);
  return {
    totalAwarded: roundedAwarded,
    totalMax: roundedMax,
    percentage: roundedMax > 0 ? roundMark((roundedAwarded / roundedMax) * 100) : 0,
    counts,
    confidenceStats,
    sectionBreakdown,
    grades,
  };
}
