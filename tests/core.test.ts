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
  parseGeneratedPaperReply,
  parsePastPaperAnalysisReply,
} from "../src/lib/promptBuilder";
import { SAMPLE_DEMO_PAPER, STARTER_SECTIONS } from "../src/lib/sampleData";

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
