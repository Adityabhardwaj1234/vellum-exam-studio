"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Save,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { MathText } from "@/components/MathText";
import {
  ExamPaper,
  NumberingStyle,
  PaperSection,
  QuestionItem,
  QuestionType,
  TimeFormat,
} from "@/lib/types";
import { QUESTION_TYPES, QUESTION_TYPE_MAP } from "@/lib/providers";
import { createStarterHumanPaper } from "@/lib/sampleData";
import { loadHumanDrafts, saveHumanDraft, savePaper } from "@/lib/storage";
import { LATEX_SNIPPETS, formatQuestionLabel, toRoman } from "@/lib/roman";
import { formatMarkingSummary } from "@/lib/scoring";
import styles from "./create.module.css";

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

function renumberPaper(paper: ExamPaper): ExamPaper {
  let counter = 1;
  return {
    ...paper,
    sections: paper.sections.map((s) => ({
      ...s,
      questions: s.questions.map((q) => ({ ...q, number: counter++ })),
    })),
  };
}

function HumanBuilderInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftParam = searchParams.get("draft");
  const [paper, setPaper] = useState<ExamPaper>(() => createStarterHumanPaper());
  const [selectedSecId, setSelectedSecId] = useState<string>("");
  const [selectedQId, setSelectedQId] = useState<string>("");
  const [showPreview, setShowPreview] = useState(true);
  const [previewSolutions, setPreviewSolutions] = useState(false);
  const [savedToast, setSavedToast] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      const drafts = loadHumanDrafts();
      const matched = draftParam ? drafts.find((d) => d.id === draftParam) : undefined;
      const loaded = matched ?? drafts[0] ?? createStarterHumanPaper();
      setPaper(loaded);
      setSelectedSecId(loaded.sections[0]?.id ?? "");
      setSelectedQId(loaded.sections[0]?.questions[0]?.id ?? "");
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, [draftParam]);

  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      saveHumanDraft(paper);
      setSavedToast("Draft saved");
    }, 450);
    return () => window.clearTimeout(t);
  }, [paper, hydrated]);

  const activeSection =
    paper.sections.find((s) => s.id === selectedSecId) ?? paper.sections[0];
  const activeQuestion =
    activeSection?.questions.find((q) => q.id === selectedQId) ??
    activeSection?.questions[0];

  const updatePaper = (patch: Partial<ExamPaper>) => {
    setSavedToast("Saving…");
    setPaper((prev) => ({ ...prev, ...patch, authorType: "human", origin: "human_authored" }));
  };

  const updateSection = (secId: string, patch: Partial<PaperSection>) => {
    setPaper((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === secId ? { ...s, ...patch } : s)),
    }));
  };

  const updateQuestion = (secId: string, qId: string, patch: Partial<QuestionItem>) => {
    setPaper((prev) => ({
      ...prev,
      sections: prev.sections.map((s) =>
        s.id === secId
          ? {
              ...s,
              questions: s.questions.map((q) => (q.id === qId ? { ...q, ...patch } : q)),
            }
          : s
      ),
    }));
  };

  const addSection = () => {
    const secId = uid("hsec");
    const qId = uid("hq");
    const letter = String.fromCharCode(65 + paper.sections.length);
    const nextSec: PaperSection = {
      id: secId,
      title: `Section ${letter} — New Section`,
      questionType: "short",
      timeLimitMinutes: 15,
      numberingStyle: "arabic",
      marking: { correct: 3, incorrect: 0, skipped: 0 },
      allowSolutionUpload: true,
      questions: [
        {
          id: qId,
          number: 1,
          type: "short",
          prompt: "Write your question here. Wrap math in $...$ or $$...$$.",
          solutionSteps: "",
          allowSolutionUpload: true,
        },
      ],
    };
    setPaper((prev) => renumberPaper({ ...prev, sections: [...prev.sections, nextSec] }));
    setSelectedSecId(secId);
    setSelectedQId(qId);
  };

  const addQuestion = (secId: string, type?: QuestionType) => {
    const targetSec = paper.sections.find((s) => s.id === secId);
    if (!targetSec) return;
    const qt = type ?? targetSec.questionType;
    const qId = uid("hq");
    const newQ: QuestionItem = {
      id: qId,
      number: 1,
      type: qt,
      prompt: "",
      ...(qt === "mcq" || qt === "msq"
        ? {
            options: ["A) Option 1", "B) Option 2", "C) Option 3", "D) Option 4"],
            correctAnswer: qt === "mcq" ? "A" : ["A"],
          }
        : {}),
      ...(qt === "fill_blank" ? { blanksCount: 2, correctAnswer: ["", ""] } : {}),
      ...(qt === "proof"
        ? {
            allowSolutionUpload: true,
            subParts: [
              { id: uid("sp"), label: "(i)", prompt: "", marks: 2 },
              { id: uid("sp"), label: "(ii)", prompt: "", marks: 3 },
            ],
          }
        : {}),
      solutionSteps: "",
    };
    setPaper((prev) =>
      renumberPaper({
        ...prev,
        sections: prev.sections.map((s) =>
          s.id === secId ? { ...s, questions: [...s.questions, newQ] } : s
        ),
      })
    );
    setSelectedSecId(secId);
    setSelectedQId(qId);
  };

  const duplicateQuestion = (secId: string, q: QuestionItem) => {
    const qId = uid("hq");
    const copy: QuestionItem = { ...q, id: qId };
    setPaper((prev) =>
      renumberPaper({
        ...prev,
        sections: prev.sections.map((s) =>
          s.id === secId ? { ...s, questions: [...s.questions, copy] } : s
        ),
      })
    );
    setSelectedQId(qId);
  };

  const moveQuestion = (secId: string, qId: string, delta: -1 | 1) => {
    setPaper((prev) =>
      renumberPaper({
        ...prev,
        sections: prev.sections.map((s) => {
          if (s.id !== secId) return s;
          const idx = s.questions.findIndex((q) => q.id === qId);
          const target = idx + delta;
          if (idx < 0 || target < 0 || target >= s.questions.length) return s;
          const copy = [...s.questions];
          const [moved] = copy.splice(idx, 1);
          copy.splice(target, 0, moved);
          return { ...s, questions: copy };
        }),
      })
    );
  };

  const deleteQuestion = (secId: string, qId: string) => {
    setPaper((prev) =>
      renumberPaper({
        ...prev,
        sections: prev.sections.map((s) =>
          s.id === secId ? { ...s, questions: s.questions.filter((q) => q.id !== qId) } : s
        ),
      })
    );
  };

  const appendLatexToPrompt = (latex: string) => {
    if (!activeSection || !activeQuestion) return;
    const token = ` $${latex}$ `;
    updateQuestion(activeSection.id, activeQuestion.id, {
      prompt: `${activeQuestion.prompt}${token}`,
    });
  };

  const handlePublish = () => {
    const finalized: ExamPaper = renumberPaper({
      ...paper,
      authorType: "human",
      origin: "human_authored",
      generatedBy: { ...paper.generatedBy, generatedAt: Date.now() },
    });
    saveHumanDraft(finalized);
    savePaper(finalized);
    router.push(`/paper?id=${encodeURIComponent(finalized.id)}`);
  };

  const totalQuestions = paper.sections.reduce((s, x) => s + x.questions.length, 0);
  const totalMarks = paper.sections.reduce(
    (s, sec) =>
      s +
      sec.questions.reduce((qs, q) => {
        const subSum = q.subParts?.reduce((a, b) => a + (b.marks ?? 0), 0) ?? 0;
        const val = q.markingOverride?.correct ?? (subSum > 0 ? subSum : sec.marking.correct);
        return qs + Math.max(0, val);
      }, 0),
    0
  );

  return (
    <>
      <SiteHeader />
      <main id="main-content" className="container" style={{ maxWidth: "1440px", paddingBlock: "22px 84px" }}>
        {/* Header Bar */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "14px",
            flexWrap: "wrap",
            marginBottom: "18px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span className="eyebrow">Human Paper Studio</span>
              <span className="chip chip-accent">Human-Authored</span>
              {savedToast ? <span className="chip chip-success">{savedToast}</span> : null}
            </div>
            <h1 style={{ fontSize: "clamp(1.65rem, 3.2vw, 2.25rem)", fontWeight: 700, marginTop: "6px" }}>
              Build your own paper with live LaTeX preview
            </h1>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowPreview((v) => !v)}
            >
              {showPreview ? <EyeOff size={14} /> : <Eye size={14} />}
              {showPreview ? "Hide Preview" : "Live Preview"}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                saveHumanDraft(paper);
                setSavedToast("Saved locally!");
              }}
            >
              <Save size={14} aria-hidden="true" /> Save Draft
            </button>
            <button type="button" className="btn btn-accent" onClick={handlePublish}>
              <Sparkles size={15} aria-hidden="true" /> Publish &amp; Open Paper
            </button>
          </div>
        </div>

        {/* Compact Paper Metadata & Time / Security Strip */}
        <section
          className="surface-card"
          style={{
            padding: "14px 16px",
            marginBottom: "18px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
              gap: "10px",
            }}
          >
            <div className="field-group">
              <label htmlFor="hp-name" className="field-label">Paper Name</label>
              <input
                id="hp-name"
                type="text"
                value={paper.examName}
                onChange={(e) => updatePaper({ examName: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label htmlFor="hp-topic" className="field-label">Subject / Topic</label>
              <input
                id="hp-topic"
                type="text"
                value={paper.topic}
                onChange={(e) => updatePaper({ topic: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label htmlFor="hp-dur" className="field-label">Total Time (min)</label>
              <input
                id="hp-dur"
                type="number"
                min={1}
                max={480}
                className="mono"
                value={paper.durationMinutes}
                onChange={(e) =>
                  updatePaper({ durationMinutes: Math.max(1, Number(e.target.value) || 30) })
                }
              />
            </div>
            <div className="field-group">
              <label htmlFor="hp-tf" className="field-label">Timer Format</label>
              <select
                id="hp-tf"
                value={paper.timeFormat ?? "mm:ss"}
                onChange={(e) => updatePaper({ timeFormat: e.target.value as TimeFormat })}
              >
                <option value="mm:ss">MM:SS (30:00)</option>
                <option value="hh:mm:ss">HH:MM:SS (00:30:00)</option>
                <option value="compact">Compact (30m 00s)</option>
              </select>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", alignItems: "center", fontSize: "0.84rem" }}>
            <span className="chip mono">{totalQuestions} Q · {totalMarks} marks</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--ink-2)", fontWeight: 560 }}>
              <Shield size={14} color="var(--accent)" aria-hidden="true" /> Exam Integrity:
            </span>
            <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={paper.security?.preventSelection ?? true}
                onChange={(e) =>
                  updatePaper({
                    security: {
                      preventSelection: e.target.checked,
                      shieldOnBlur: paper.security?.shieldOnBlur ?? true,
                      watermark: paper.security?.watermark ?? true,
                      blockPrintShortcut: paper.security?.blockPrintShortcut ?? false,
                    },
                  })
                }
              />
              <span>Disable text copy/select</span>
            </label>
            <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={paper.security?.shieldOnBlur ?? true}
                onChange={(e) =>
                  updatePaper({
                    security: {
                      preventSelection: paper.security?.preventSelection ?? true,
                      shieldOnBlur: e.target.checked,
                      watermark: paper.security?.watermark ?? true,
                      blockPrintShortcut: paper.security?.blockPrintShortcut ?? false,
                    },
                  })
                }
              />
              <span>Blur shield on screenshot/blur</span>
            </label>
            <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={paper.security?.watermark ?? true}
                onChange={(e) =>
                  updatePaper({
                    security: {
                      preventSelection: paper.security?.preventSelection ?? true,
                      shieldOnBlur: paper.security?.shieldOnBlur ?? true,
                      watermark: e.target.checked,
                      blockPrintShortcut: paper.security?.blockPrintShortcut ?? false,
                    },
                  })
                }
              />
              <span>Watermark</span>
            </label>
          </div>
        </section>

        {/* 3-Pane Kahoot-Style Builder */}
        <div className={`${styles.shell} ${showPreview ? "" : styles.shellNoPreview}`}>
          {/* LEFT: Kahoot Question Card Rail */}
          <aside className={`surface-card ${styles.rail}`} aria-label="Sections and questions">
            {paper.sections.map((sec) => (
              <div key={sec.id} style={{ display: "flex", flexDirection: "column", gap: "7px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSecId(sec.id);
                      if (sec.questions[0]) setSelectedQId(sec.questions[0].id);
                    }}
                    style={{
                      background: "transparent",
                      border: "none",
                      fontWeight: 680,
                      fontSize: "0.78rem",
                      textAlign: "left",
                      color: activeSection?.id === sec.id ? "var(--accent)" : "var(--ink-2)",
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {sec.title}
                  </button>
                  {sec.timeLimitMinutes ? (
                    <span className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-3)" }}>
                      {sec.timeLimitMinutes}m
                    </span>
                  ) : null}
                </div>

                {sec.questions.map((q) => {
                  const isActive = activeQuestion?.id === q.id;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      className={`${styles.qCard} ${isActive ? styles.qCardActive : ""}`}
                      onClick={() => {
                        setSelectedSecId(sec.id);
                        setSelectedQId(q.id);
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                        <span className="mono" style={{ fontSize: "0.74rem", fontWeight: 700 }}>
                          {formatQuestionLabel(q.number, sec.numberingStyle ?? "arabic")} ·{" "}
                          {QUESTION_TYPE_MAP[q.type].shortLabel}
                        </span>
                        <span className="mono" style={{ fontSize: "0.7rem", color: q.markingOverride ? "var(--accent)" : "var(--ink-3)" }}>
                          {q.markingOverride ? "Custom" : `${sec.marking.correct}m`}
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: "0.78rem",
                          color: "var(--ink-2)",
                          overflow: "hidden",
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                        }}
                      >
                        {q.prompt || "Empty question — click to write"}
                      </span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => addQuestion(sec.id)}
                  style={{ justifyContent: "flex-start", fontSize: "0.78rem", minBlockSize: "32px" }}
                >
                  <Plus size={13} aria-hidden="true" /> Add Question
                </button>
              </div>
            ))}

            <button type="button" className="btn btn-secondary btn-sm" onClick={addSection}>
              <Plus size={14} aria-hidden="true" /> Add Section
            </button>
          </aside>

          {/* CENTER: Active Section + Kahoot Question Editor */}
          {activeSection ? (
            <section className={`surface-card ${styles.editor}`}>
              {/* Section Timing & Numbering Bar */}
              <div
                style={{
                  padding: "12px 14px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                  gap: "10px",
                  alignItems: "end",
                }}
              >
                <div className="field-group" style={{ gridColumn: "span 2" }}>
                  <label htmlFor="sec-edit-title" className="field-label">Section Title</label>
                  <input
                    id="sec-edit-title"
                    type="text"
                    value={activeSection.title}
                    onChange={(e) => updateSection(activeSection.id, { title: e.target.value })}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="sec-edit-time" className="field-label">Section Time (min)</label>
                  <input
                    id="sec-edit-time"
                    type="number"
                    min={1}
                    max={360}
                    className="mono"
                    value={activeSection.timeLimitMinutes ?? ""}
                    placeholder="Optional"
                    onChange={(e) =>
                      updateSection(activeSection.id, {
                        timeLimitMinutes: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="sec-edit-num" className="field-label">Numbering</label>
                  <select
                    id="sec-edit-num"
                    value={activeSection.numberingStyle ?? "arabic"}
                    onChange={(e) =>
                      updateSection(activeSection.id, {
                        numberingStyle: e.target.value as NumberingStyle,
                      })
                    }
                  >
                    <option value="arabic">Q1, Q2, Q3</option>
                    <option value="roman_upper">I, II, III</option>
                    <option value="roman_lower">(i), (ii), (iii)</option>
                    <option value="alpha">a, b, c</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="sec-mk-c" className="field-label">Section + / −</label>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      id="sec-mk-c"
                      type="number"
                      step="0.5"
                      className="mono"
                      aria-label="Section correct marks"
                      value={activeSection.marking.correct}
                      onChange={(e) =>
                        updateSection(activeSection.id, {
                          marking: { ...activeSection.marking, correct: Number(e.target.value) || 0 },
                        })
                      }
                      style={{ inlineSize: "100%" }}
                    />
                    <input
                      type="number"
                      step="0.5"
                      className="mono"
                      aria-label="Section incorrect marks"
                      value={activeSection.marking.incorrect}
                      onChange={(e) =>
                        updateSection(activeSection.id, {
                          marking: { ...activeSection.marking, incorrect: Number(e.target.value) || 0 },
                        })
                      }
                      style={{ inlineSize: "100%" }}
                    />
                  </div>
                </div>
              </div>

              {/* Active Question Editor */}
              {activeQuestion ? (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span className="mono" style={{ fontWeight: 700, fontSize: "1rem" }}>
                        {formatQuestionLabel(activeQuestion.number, activeSection.numberingStyle ?? "arabic")}
                      </span>
                      <select
                        aria-label="Question type"
                        value={activeQuestion.type}
                        onChange={(e) => {
                          const qt = e.target.value as QuestionType;
                          updateQuestion(activeSection.id, activeQuestion.id, {
                            type: qt,
                            ...(qt === "mcq" || qt === "msq"
                              ? {
                                  options: activeQuestion.options?.length
                                    ? activeQuestion.options
                                    : ["A) Option 1", "B) Option 2", "C) Option 3", "D) Option 4"],
                                  correctAnswer: qt === "mcq" ? "A" : ["A"],
                                }
                              : {}),
                            ...(qt === "proof" ? { allowSolutionUpload: true } : {}),
                          });
                        }}
                        style={{ minBlockSize: "36px", padding: "4px 10px" }}
                      >
                        {QUESTION_TYPES.map((t) => (
                          <option key={t.id} value={t.id}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                    <div style={{ display: "flex", gap: "4px" }}>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label="Move up" onClick={() => moveQuestion(activeSection.id, activeQuestion.id, -1)} style={{ padding: 0, inlineSize: "32px" }}>
                        <ArrowUp size={14} />
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label="Move down" onClick={() => moveQuestion(activeSection.id, activeQuestion.id, 1)} style={{ padding: 0, inlineSize: "32px" }}>
                        <ArrowDown size={14} />
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label="Duplicate" onClick={() => duplicateQuestion(activeSection.id, activeQuestion)} style={{ padding: 0, inlineSize: "32px" }}>
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label="Delete question"
                        onClick={() => deleteQuestion(activeSection.id, activeQuestion.id)}
                        style={{ padding: 0, inlineSize: "32px", color: "var(--danger)" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* Prompt + LaTeX Quick Bar */}
                  <div className="field-group">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                      <label htmlFor="hq-prompt" className="field-label">
                        Question Prompt (supports LaTeX: $inline$ &amp; $$block$$)
                      </label>
                    </div>
                    <div className={styles.latexBar}>
                      {LATEX_SNIPPETS.map((sn) => (
                        <button
                          key={sn.label}
                          type="button"
                          className={styles.latexBtn}
                          title={`Insert ${sn.title}`}
                          onClick={() => appendLatexToPrompt(sn.insert)}
                        >
                          {sn.label}
                        </button>
                      ))}
                    </div>
                    <textarea
                      id="hq-prompt"
                      rows={3}
                      value={activeQuestion.prompt}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, activeQuestion.id, { prompt: e.target.value })
                      }
                      placeholder="Type your question here… wrap math in $\frac{a}{b}$"
                    />
                  </div>

                  {/* Kahoot-style MCQ / MSQ Option Cards */}
                  {(activeQuestion.type === "mcq" || activeQuestion.type === "msq") && activeQuestion.options ? (
                    <div className="field-group">
                      <span className="field-label">
                        Options (click check to mark {activeQuestion.type === "mcq" ? "correct answer" : "all correct options"})
                      </span>
                      <div className={styles.optionGrid}>
                        {activeQuestion.options.map((opt, idx) => {
                          const letter = String.fromCharCode(65 + idx);
                          const isCorrect =
                            activeQuestion.type === "mcq"
                              ? String(activeQuestion.correctAnswer ?? "").startsWith(letter)
                              : Array.isArray(activeQuestion.correctAnswer) &&
                                activeQuestion.correctAnswer.some((a) => a.startsWith(letter));
                          return (
                            <div
                              key={idx}
                              className={`${styles.optionCard} ${isCorrect ? styles.optionCorrect : ""}`}
                            >
                              <button
                                type="button"
                                className="btn btn-sm"
                                aria-pressed={isCorrect}
                                aria-label={`Mark option ${letter} as correct`}
                                onClick={() => {
                                  if (activeQuestion.type === "mcq") {
                                    updateQuestion(activeSection.id, activeQuestion.id, {
                                      correctAnswer: letter,
                                    });
                                  } else {
                                    const cur = Array.isArray(activeQuestion.correctAnswer)
                                      ? activeQuestion.correctAnswer
                                      : [];
                                    const next = cur.includes(letter)
                                      ? cur.filter((x) => x !== letter)
                                      : [...cur, letter];
                                    updateQuestion(activeSection.id, activeQuestion.id, {
                                      correctAnswer: next,
                                    });
                                  }
                                }}
                                style={{
                                  padding: 0,
                                  inlineSize: "30px",
                                  minBlockSize: "30px",
                                  flexShrink: 0,
                                  background: isCorrect ? "var(--success)" : "var(--surface)",
                                  color: isCorrect ? "#fff" : "var(--ink-3)",
                                  border: "1px solid var(--border-strong)",
                                }}
                              >
                                {isCorrect ? <Check size={14} /> : letter}
                              </button>
                              <input
                                type="text"
                                value={opt}
                                onChange={(e) => {
                                  const nextOpts = activeQuestion.options!.map((o, i) =>
                                    i === idx ? e.target.value : o
                                  );
                                  updateQuestion(activeSection.id, activeQuestion.id, {
                                    options: nextOpts,
                                  });
                                }}
                                style={{ flex: 1, minBlockSize: "36px", padding: "4px 8px", fontSize: "0.86rem" }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {/* Box / One-line / Fill expected answer */}
                  {(activeQuestion.type === "box_answer" || activeQuestion.type === "one_line") ? (
                    <div className="field-group">
                      <label htmlFor="hq-ans" className="field-label">Author’s Correct Answer</label>
                      <input
                        id="hq-ans"
                        type="text"
                        className="mono"
                        value={String(activeQuestion.correctAnswer ?? "")}
                        onChange={(e) =>
                          updateQuestion(activeSection.id, activeQuestion.id, {
                            correctAnswer: e.target.value,
                          })
                        }
                        placeholder="Exact answer or numeric value…"
                      />
                    </div>
                  ) : null}

                  {/* Roman Numeral Sub-Parts */}
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span className="field-label">Roman Numeral Sub-Parts ((i), (ii), (iii)…)</span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          const cur = activeQuestion.subParts ?? [];
                          const next = [
                            ...cur,
                            {
                              id: uid("sp"),
                              label: `(${toRoman(cur.length + 1, true)})`,
                              prompt: "",
                              marks: 2,
                              solution: "",
                            },
                          ];
                          updateQuestion(activeSection.id, activeQuestion.id, { subParts: next });
                        }}
                      >
                        <Plus size={13} aria-hidden="true" /> Add ({toRoman((activeQuestion.subParts?.length ?? 0) + 1, true)})
                      </button>
                    </div>
                    {(activeQuestion.subParts ?? []).map((sp, i) => (
                      <div key={sp.id} style={{ display: "grid", gridTemplateColumns: "52px 1fr 70px 32px", gap: "6px", alignItems: "center" }}>
                        <span className="mono" style={{ fontWeight: 700, fontSize: "0.84rem" }}>
                          {sp.label || `(${toRoman(i + 1, true)})`}
                        </span>
                        <input
                          type="text"
                          placeholder="Sub-question prompt (LaTeX supported)…"
                          value={sp.prompt}
                          onChange={(e) => {
                            const next = (activeQuestion.subParts ?? []).map((x) =>
                              x.id === sp.id ? { ...x, prompt: e.target.value } : x
                            );
                            updateQuestion(activeSection.id, activeQuestion.id, { subParts: next });
                          }}
                          style={{ minBlockSize: "36px", fontSize: "0.86rem" }}
                        />
                        <input
                          type="number"
                          step="0.5"
                          className="mono"
                          aria-label="Sub-part marks"
                          value={sp.marks ?? 0}
                          onChange={(e) => {
                            const next = (activeQuestion.subParts ?? []).map((x) =>
                              x.id === sp.id ? { ...x, marks: Number(e.target.value) || 0 } : x
                            );
                            updateQuestion(activeSection.id, activeQuestion.id, { subParts: next });
                          }}
                          style={{ minBlockSize: "36px", padding: "4px 6px" }}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label="Remove sub-part"
                          onClick={() =>
                            updateQuestion(activeSection.id, activeQuestion.id, {
                              subParts: (activeQuestion.subParts ?? []).filter((x) => x.id !== sp.id),
                            })
                          }
                          style={{ padding: 0, inlineSize: "30px", color: "var(--danger)" }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Per-Question Custom Marking Override */}
                  <div
                    style={{
                      padding: "12px 14px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "10px",
                    }}
                  >
                    <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer", fontSize: "0.88rem", fontWeight: 560 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(activeQuestion.markingOverride)}
                        onChange={(e) =>
                          updateQuestion(activeSection.id, activeQuestion.id, {
                            markingOverride: e.target.checked
                              ? { ...activeSection.marking }
                              : undefined,
                          })
                        }
                      />
                      <span>Override section marking scheme for THIS question only</span>
                    </label>
                    {activeQuestion.markingOverride ? (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(100px, 1fr))", gap: "8px" }}>
                        <div className="field-group">
                          <label className="field-hint">Correct</label>
                          <input
                            type="number"
                            step="0.5"
                            className="mono"
                            value={activeQuestion.markingOverride.correct}
                            onChange={(e) =>
                              updateQuestion(activeSection.id, activeQuestion.id, {
                                markingOverride: {
                                  ...activeQuestion.markingOverride!,
                                  correct: Number(e.target.value) || 0,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-hint">Incorrect</label>
                          <input
                            type="number"
                            step="0.5"
                            className="mono"
                            value={activeQuestion.markingOverride.incorrect}
                            onChange={(e) =>
                              updateQuestion(activeSection.id, activeQuestion.id, {
                                markingOverride: {
                                  ...activeQuestion.markingOverride!,
                                  incorrect: Number(e.target.value) || 0,
                                },
                              })
                            }
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-hint">Skipped</label>
                          <input
                            type="number"
                            step="0.5"
                            className="mono"
                            value={activeQuestion.markingOverride.skipped}
                            onChange={(e) =>
                              updateQuestion(activeSection.id, activeQuestion.id, {
                                markingOverride: {
                                  ...activeQuestion.markingOverride!,
                                  skipped: Number(e.target.value) || 0,
                                },
                              })
                            }
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Author's Own Solution & Rubric */}
                  <div className="field-group">
                    <label htmlFor="hq-sol" className="field-label">
                      Author’s Official Solution (LaTeX supported — also passed to AI Checker!)
                    </label>
                    <textarea
                      id="hq-sol"
                      rows={3}
                      value={activeQuestion.solutionSteps ?? ""}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, activeQuestion.id, {
                          solutionSteps: e.target.value,
                        })
                      }
                      placeholder="Write your full derivation or marking explanation…"
                    />
                  </div>

                  <div className="field-group">
                    <label htmlFor="hq-rubric" className="field-label">Rubric / Grading Notes (Optional)</label>
                    <input
                      id="hq-rubric"
                      type="text"
                      value={activeQuestion.rubric ?? ""}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, activeQuestion.id, { rubric: e.target.value })
                      }
                      placeholder="e.g. Award full credit for equivalent trig form."
                    />
                  </div>

                  <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer", fontSize: "0.86rem" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(activeQuestion.allowSolutionUpload)}
                      onChange={(e) =>
                        updateQuestion(activeSection.id, activeQuestion.id, {
                          allowSolutionUpload: e.target.checked,
                        })
                      }
                    />
                    <span>Allow student to upload a handwritten solution photo</span>
                  </label>
                </>
              ) : (
                <p className="field-hint">Add a question in the left rail to begin editing.</p>
              )}
            </section>
          ) : null}

          {/* RIGHT: Real-Time Live Paper Preview (with rendered KaTeX LaTeX!) */}
          {showPreview ? (
            <aside className={`surface-card ${styles.preview}`} aria-label="Live paper preview">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", borderBottom: "1px solid var(--border)", paddingBottom: "10px" }}>
                <span className="eyebrow">Real-Time Preview</span>
                <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", fontSize: "0.76rem", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={previewSolutions}
                    onChange={(e) => setPreviewSolutions(e.target.checked)}
                  />
                  <span>Solutions</span>
                </label>
              </div>

              <div>
                <div className="field-hint" style={{ fontSize: "0.74rem" }}>{paper.topic}</div>
                <h2 className="paper-serif" style={{ fontSize: "1.35rem", fontWeight: 600, marginTop: "2px" }}>
                  {paper.examName || "Untitled Paper"}
                </h2>
                <div className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-3)", marginTop: "4px" }}>
                  {paper.durationMinutes} min · {totalQuestions} Q · {totalMarks} marks
                </div>
              </div>

              {paper.sections.map((sec) => (
                <div key={sec.id} style={{ display: "flex", flexDirection: "column", gap: "10px", borderTop: "1px solid var(--border-strong)", paddingTop: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: "6px", flexWrap: "wrap" }}>
                    <strong className="paper-serif" style={{ fontSize: "0.95rem" }}>{sec.title}</strong>
                    <span className="mono" style={{ fontSize: "0.7rem", color: "var(--ink-3)" }}>
                      {sec.timeLimitMinutes ? `${sec.timeLimitMinutes}m · ` : ""}
                      {formatMarkingSummary(sec.marking)}
                    </span>
                  </div>

                  {sec.questions.map((q) => (
                    <div key={q.id} style={{ fontSize: "0.86rem", display: "flex", flexDirection: "column", gap: "5px" }}>
                      <div className="paper-serif">
                        <strong className="mono" style={{ marginRight: "6px", fontSize: "0.8rem" }}>
                          {formatQuestionLabel(q.number, sec.numberingStyle ?? "arabic")}.
                        </strong>
                        <MathText text={q.prompt || "…"} />
                      </div>
                      {q.options ? (
                        <div style={{ paddingInlineStart: "18px", display: "flex", flexDirection: "column", gap: "2px", fontSize: "0.8rem", color: "var(--ink-2)" }}>
                          {q.options.map((opt, i) => (
                            <div key={i}><MathText text={opt} /></div>
                          ))}
                        </div>
                      ) : null}
                      {q.subParts && q.subParts.length > 0 ? (
                        <div style={{ paddingInlineStart: "18px", display: "flex", flexDirection: "column", gap: "4px", fontSize: "0.82rem" }}>
                          {q.subParts.map((sp, i) => (
                            <div key={sp.id}>
                              <strong className="mono" style={{ marginRight: "4px" }}>
                                {sp.label || `(${toRoman(i + 1, true)})`}
                              </strong>
                              <MathText text={sp.prompt || "…"} />{" "}
                              {sp.marks ? <span className="mono" style={{ color: "var(--ink-3)", fontSize: "0.74rem" }}>[{sp.marks}m]</span> : null}
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {previewSolutions && q.solutionSteps ? (
                        <div style={{ padding: "6px 8px", borderRadius: "6px", background: "var(--bg-subtle)", fontSize: "0.78rem", color: "var(--ink-2)" }}>
                          <strong>Sol:</strong> <MathText text={q.solutionSteps} />
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ))}
            </aside>
          ) : null}
        </div>
      </main>
    </>
  );
}

export default function HumanBuilderPage() {
  return (
    <Suspense fallback={null}>
      <HumanBuilderInner />
    </Suspense>
  );
}
