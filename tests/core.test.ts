import test from "node:test";
import assert from "node:assert/strict";
import {
  containsLocalName,
  hydrateNameToken,
  normalizeFirstName,
  sanitizePaperForSharing,
  scrubLocalName,
} from "../src/lib/privacy";
import {
  decodePaperFromToken,
  encodePaperToToken,
} from "../src/lib/compression";
import { evaluateMarkingFormula } from "../src/lib/formulaEngine";
import { gradeQuestionAuto, scorePaper } from "../src/lib/scoring";
import { applyLocalSectionCommand } from "../src/lib/sectionParser";
import {
  buildCheckingPrompt,
  buildGenerationPrompt,
  parseGeneratedPaperReply,
  parsePastPaperAnalysisReply,
} from "../src/lib/promptBuilder";
import {
  SAMPLE_DEMO_PAPER,
  STARTER_SECTIONS,
  createExampleBlueprint,
  createExampleHumanPaper,
  createStarterBlueprint,
  createStarterHumanPaper,
} from "../src/lib/sampleData";
import { getLanguageMeta, getUiStrings } from "../src/lib/i18n";
import { formatQuestionLabel, formatTimer, toRoman } from "../src/lib/roman";
import { ExamPaper } from "../src/lib/types";

test("privacy: normalizes to first name and scrubs/hydrates <name>", () => {
  assert.equal(normalizeFirstName("  Priya Sharma  "), "Priya");
  assert.equal(
    hydrateNameToken("Welcome, <name>. Good luck, <NAME>!", "Priya Sharma"),
    "Welcome, Priya. Good luck, Priya!"
  );
  const scrubbed = scrubLocalName("Hello Priya, your paper Priya!", "Priya");
  assert.equal(scrubbed, "Hello <name>, your paper <name>!");
  assert.equal(containsLocalName(scrubbed, "Priya"), false);

  const sanitized = sanitizePaperForSharing(
    { greeting: "Hi Priya", sourceBlueprint: { attachments: [{ id: "1" }] } },
    "Priya"
  );
  assert.equal(sanitized.greeting, "Hi <name>");
  assert.equal("attachments" in (sanitized.sourceBlueprint ?? {}), false);
});

test("compression: round-trips full exam paper cleanly", () => {
  const encoded = encodePaperToToken(SAMPLE_DEMO_PAPER, "Priya");
  assert.equal(encoded.verified, true);

  const decoded = decodePaperFromToken(encoded.token);
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.paper.id, SAMPLE_DEMO_PAPER.id);
    assert.equal(decoded.paper.sections.length, SAMPLE_DEMO_PAPER.sections.length);
    assert.equal(decoded.paper.generatedBy.model, "claude-sonnet-4-5");
    assert.match(decoded.paper.greetingNote ?? "", /<name>/);
  }

  assert.equal(decodePaperFromToken("not-valid!!!").ok, false);
});

test("formulaEngine: evaluates grace misses, cluster penalties, floors, conditionals, and rejects bad syntax", () => {
  const base = {
    correct: 6,
    incorrect: 3,
    skipped: 0,
    partial: 0,
    attempted: 9,
    total: 9,
    max_possible: 36,
  };

  assert.deepEqual(
    evaluateMarkingFormula("correct * 4 - incorrect * 1", base),
    { ok: true, value: 21 }
  );
  assert.deepEqual(
    evaluateMarkingFormula("correct * 2 - max(0, incorrect - 1) * 0.5", base),
    { ok: true, value: 11 }
  );
  assert.deepEqual(
    evaluateMarkingFormula("correct * 3 - floor(incorrect / 2) * 1", base),
    { ok: true, value: 17 }
  );
  assert.deepEqual(
    evaluateMarkingFormula("max(0, correct * 1 - incorrect * 5)", base),
    { ok: true, value: 0 }
  );
  assert.deepEqual(
    evaluateMarkingFormula("correct * 2 + if(attempted == total, 1.5, 0)", base),
    { ok: true, value: 13.5 }
  );
  assert.equal(
    evaluateMarkingFormula("correct + unknownVar", base).ok,
    false
  );
});

test("scoring: applies grace wrong allowance, rubric self-check, custom formulas, and confidence calibration", () => {
  const secA = SAMPLE_DEMO_PAPER.sections[0]; // +2 / -0.5, 1 grace miss, floor 0
  const q1 = secA.questions[0]; // correct B
  const q2 = secA.questions[1]; // correct C

  // 1 wrong miss is forgiven by freeWrongAllowance: 1!
  const summary = scorePaper(SAMPLE_DEMO_PAPER, {
    [q1.id]: {
      questionId: q1.id,
      selectedOption: q1.options![0], // wrong
      confidence: "sure",
    },
    [q2.id]: {
      questionId: q2.id,
      selectedOption: q2.options![2], // right
      confidence: "sure",
    },
  });

  const secARow = summary.sectionBreakdown[0];
  assert.equal(secARow.rawAwarded, 1.5);
  assert.equal(secARow.awarded, 2); // 1 grace miss refunded!
  assert.equal(summary.confidenceStats.sureTotal, 2);
  assert.equal(summary.confidenceStats.sureCorrect, 1);
  assert.equal(summary.confidenceStats.overconfidentMisses.length, 1);

  // Rubric checklist self-scoring on Proof question
  const proof = SAMPLE_DEMO_PAPER.sections[2].questions[1];
  const selfChecked = gradeQuestionAuto(
    proof,
    SAMPLE_DEMO_PAPER.sections[2].marking,
    {
      questionId: proof.id,
      checkedCriteriaIds: ["c8_1", "c8_2", "c8_4"],
    }
  );
  assert.equal(selfChecked.checkedBy, "self");
  assert.equal(selfChecked.awarded, 3);
  assert.equal(selfChecked.maxMarks, 5);
});

test("sectionParser: adds proof section, updates custom marks, and deletes section", () => {
  const added = applyLocalSectionCommand(
    "Add a Proof section with 2 questions +5 correct allow photo upload",
    STARTER_SECTIONS
  );
  assert.equal(added.applied, true);
  assert.equal(added.sections.length, STARTER_SECTIONS.length + 1);
  const last = added.sections[added.sections.length - 1];
  assert.equal(last.questionType, "proof");
  assert.equal(last.questionCount, 2);
  assert.equal(last.marking.correct, 5);
  assert.equal(last.allowSolutionUpload, true);

  const updated = applyLocalSectionCommand(
    "Set +4 correct -1 wrong on Section A",
    STARTER_SECTIONS
  );
  assert.equal(updated.applied, true);
  assert.equal(updated.sections[0].marking.correct, 4);
  assert.equal(updated.sections[0].marking.incorrect, -1);

  const deleted = applyLocalSectionCommand("Delete Section C", STARTER_SECTIONS);
  assert.equal(deleted.applied, true);
  assert.equal(deleted.sections.length, STARTER_SECTIONS.length - 1);
});

test("promptBuilder: parses generated paper and past-paper analysis JSON cleanly", () => {
  const paperReply = `Sure <name>!\n\`\`\`json\n{"version":1,"id":"p_1","examName":"Quiz","topic":"Math","durationMinutes":20,"generalInstructions":["Check units",],"difficultyLabel":"Standard","sections":[{"id":"s1","title":"A","questionType":"mcq","marking":{"correct":2,"incorrect":-0.5,"skipped":0},"questions":[{"id":"q1","number":1,"type":"mcq","prompt":"2+2?","options":["A) 3","B) 4"],"correctAnswer":"B"}]}]}\n\`\`\``;
  const parsed = parseGeneratedPaperReply(paperReply, { mode: "agent", provider: "claude" });
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.paper.authorType, "ai");
  }

  const analysisReply = `\`\`\`json\n{"examName":"Midterm 2024","topic":"Mechanics","durationMinutes":60,"inferredSyllabusSummary":"Torques and SHM.","chapters":[{"id":"c1","chapter":"Torque","referenceBook":"Kleppner","whereToFind":"Ch 6","weightage":100}],"difficultyPreset":"challenging","difficultyMix":{"easy":10,"medium":40,"hard":40,"hots":10},"sections":[{"id":"s1","title":"Section A","questionType":"mcq","questionCount":5,"marking":{"correct":4,"incorrect":-1,"skipped":0},"allowSolutionUpload":false,"includeRubric":true}]}\n\`\`\``;
  const parsedAnalysis = parsePastPaperAnalysisReply(analysisReply, {
    mode: "agent",
    provider: "gemini",
  });
  assert.equal(parsedAnalysis.ok, true);
  if (parsedAnalysis.ok) {
    assert.equal(parsedAnalysis.analysis.examName, "Midterm 2024");
    assert.equal(parsedAnalysis.analysis.chapters[0].chapter, "Torque");
  }
});

test("roman: formats Roman numerals, question labels, and timer strings", () => {
  assert.equal(toRoman(1, true), "i");
  assert.equal(toRoman(4, true), "iv");
  assert.equal(toRoman(9, false), "IX");
  assert.equal(toRoman(42, false), "XLII");
  assert.equal(formatQuestionLabel(2, "roman_lower"), "(ii)");
  assert.equal(formatQuestionLabel(3, "roman_upper"), "III");
  assert.equal(formatQuestionLabel(1, "alpha"), "a");
  assert.equal(formatQuestionLabel(5, "arabic"), "Q5");
  assert.equal(formatTimer(3725, "mm:ss"), "62:05");
  assert.equal(formatTimer(3725, "hh:mm:ss"), "01:02:05");
  assert.equal(formatTimer(3725, "compact"), "1h 2m");
  assert.equal(formatTimer(95, "compact"), "1m 35s");
});

test("scoring: respects per-question markingOverride, Roman subParts sum, and checked_human preservation", () => {
  const humanPaper = createStarterHumanPaper();
  const basePaper: ExamPaper = {
    ...humanPaper,
    sections: [
      {
        id: "s_mix",
        title: "Mixed Override Section",
        questionType: "mcq",
        marking: {
          correct: 2,
          incorrect: -0.5,
          skipped: 0,
          customFormula: "correct * 2 - incorrect * 0.5",
        },
        questions: [
          {
            id: "q_ovr",
            number: 1,
            type: "mcq",
            prompt: "Override check",
            options: ["A) 1", "B) 2"],
            correctAnswer: "B",
            markingOverride: { correct: 5, incorrect: -2, skipped: 0 },
          },
          {
            id: "q_sub",
            number: 2,
            type: "proof",
            prompt: "Multi-part proof",
            subParts: [
              { id: "sp1", prompt: "Part (i)", marks: 3 },
              { id: "sp2", prompt: "Part (ii)", marks: 4 },
            ],
          },
        ],
      },
    ],
  };

  // Per-question override gives +5 / -2 instead of section +2 / -0.5
  const rightOvr = gradeQuestionAuto(basePaper.sections[0].questions[0], basePaper.sections[0].marking, {
    questionId: "q_ovr",
    selectedOption: "B) 2",
  });
  assert.equal(rightOvr.awarded, 5);
  assert.equal(rightOvr.maxMarks, 5);

  const wrongOvr = gradeQuestionAuto(basePaper.sections[0].questions[0], basePaper.sections[0].marking, {
    questionId: "q_ovr",
    selectedOption: "A) 1",
  });
  assert.equal(wrongOvr.awarded, -2);

  // Roman subParts answer marks question non-empty & maxMarks sums subParts (3+4=7)
  const subAttempt = gradeQuestionAuto(basePaper.sections[0].questions[1], basePaper.sections[0].marking, {
    questionId: "q_sub",
    subPartAnswers: { sp1: "My derivation for part (i)" },
  });
  assert.equal(subAttempt.status, "pending_ai");
  assert.equal(subAttempt.maxMarks, 7);

  // scorePaper preserves checked_human inside a customFormula section too
  const scored = scorePaper(
    basePaper,
    {
      q_ovr: { questionId: "q_ovr", selectedOption: "B) 2" },
      q_sub: { questionId: "q_sub", subPartAnswers: { sp1: "Answer" } },
    },
    {
      q_sub: {
        questionId: "q_sub",
        status: "checked_human",
        awarded: 6,
        maxMarks: 7,
        feedback: "Great induction step",
        checkedBy: "human",
      },
    }
  );
  assert.equal(scored.grades.q_sub.status, "checked_human");
  assert.equal(scored.grades.q_sub.awarded, 6);
  assert.equal(scored.counts.checkedAi, 1);
  // customFormula gives 1*2 = 2, plus human subjective 6 => 8
  assert.equal(scored.sectionBreakdown[0].awarded, 8);
});

test("promptBuilder: buildCheckingPrompt embeds full blueprint context, Roman sub-parts, and override flag", () => {
  const blueprint = createStarterBlueprint();
  blueprint.finalCustomPrompt = "Require rigorous convergence checks.";
  const paper: ExamPaper = {
    ...SAMPLE_DEMO_PAPER,
    sourceBlueprint: blueprint,
    sections: [
      {
        ...SAMPLE_DEMO_PAPER.sections[2],
        questions: [
          {
            ...SAMPLE_DEMO_PAPER.sections[2].questions[1],
            markingOverride: { correct: 6, incorrect: 0, skipped: 0 },
          },
        ],
      },
    ],
  };

  const q = paper.sections[0].questions[0];
  const prompt = buildCheckingPrompt(
    paper,
    [
      {
        section: paper.sections[0],
        question: q,
        attempt: {
          questionId: q.id,
          subPartAnswers: {
            [q.subParts![0].id]: "By symmetry E is radial.",
          },
        },
        hasImage: false,
      },
    ],
    "Priya"
  );

  assert.match(prompt, /originalGenerationBlueprint/);
  assert.match(prompt, /Require rigorous convergence checks/);
  assert.match(prompt, /romanSubParts/);
  assert.match(prompt, /By symmetry E is radial/);
  assert.match(prompt, /"usesCustomQuestionOverride": true/);
  assert.equal(containsLocalName(prompt, "Priya"), false);
  assert.match(prompt, /<name>/);
});

test("vellum 4.0: MSQ answer key fixed, blank studio defaults, i18n isolation/RTL, and language-aware generation prompt", () => {
  // 1. Sample MSQ must NOT be ["A", "B", "D"] 3-in-a-row, and heading must state one or more options is/are correct
  const secB = SAMPLE_DEMO_PAPER.sections[1];
  const msq = secB.questions.find((q) => q.type === "msq");
  assert.ok(msq, "Expected MSQ question in SAMPLE_DEMO_PAPER");
  assert.deepEqual(msq.correctAnswer, ["A", "C"]);
  assert.match(secB.title, /One or More Options Is\/Are Correct/i);
  assert.match(secB.instructions ?? "", /One or more options is\/are correct/i);

  // 2. Both studios start genuinely BLANK unless a draft is saved
  const blankAi = createStarterBlueprint("hi");
  assert.equal(blankAi.examName, "");
  assert.equal(blankAi.topic, "");
  assert.equal(blankAi.chapters.length, 0);
  assert.equal(blankAi.sections.length, 0);
  assert.equal(blankAi.language, "hi");

  const blankHuman = createStarterHumanPaper("ar");
  assert.equal(blankHuman.examName, "");
  assert.equal(blankHuman.topic, "");
  assert.equal(blankHuman.sections.length, 0);
  assert.equal(blankHuman.language, "ar");

  // Optional example loaders still exist separately
  assert.ok(createExampleBlueprint().sections.length > 0);
  assert.ok(createExampleHumanPaper().sections.length > 0);

  // 3. i18n supports Hindi, Arabic (RTL), and localized MSQ headings
  assert.equal(getUiStrings("en").paper.msqHeading, "One or more options is/are correct");
  assert.match(getUiStrings("hi").paper.msqHeading, /एक या अधिक/);
  assert.equal(getLanguageMeta("ar").dir, "rtl");
  assert.equal(getLanguageMeta("hi").dir, "ltr");

  // 4. Generation prompt enforces target paper language and MSQ rule
  const genPrompt = buildGenerationPrompt(
    { ...createExampleBlueprint("hi") },
    "Priya",
    { provider: "claude", mode: "agent" }
  );
  assert.match(genPrompt, /Target paper language code: "hi"/);
  assert.match(genPrompt, /One or more options is\/are correct/);
  assert.equal(containsLocalName(genPrompt, "Priya"), false);
});
