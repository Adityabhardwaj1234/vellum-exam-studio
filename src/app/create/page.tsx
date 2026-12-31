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
  Globe,
  Plus,
  Save,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { MathText } from "@/components/MathText";
import { StudioGuideBanner } from "@/components/StudioGuideBanner";
import { SpeechTools } from "@/components/SpeechTools";
import {
  AppLanguage,
  ExamPaper,
  NumberingStyle,
  PaperSection,
  QuestionItem,
  QuestionType,
  TimeFormat,
  UserProfile,
} from "@/lib/types";
import { QUESTION_TYPES, QUESTION_TYPE_MAP } from "@/lib/providers";
import { createExampleHumanPaper, createStarterHumanPaper } from "@/lib/sampleData";
import { loadHumanDrafts, loadProfile, saveHumanDraft, savePaper } from "@/lib/storage";
import { LATEX_SNIPPETS, formatQuestionLabel, toRoman } from "@/lib/roman";
import { formatMarkingSummary } from "@/lib/scoring";
import { LANGUAGES, getLanguageMeta, getUiStrings, useAppLanguage } from "@/lib/i18n";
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
  const { lang: uiLang, t } = useAppLanguage();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [paper, setPaper] = useState<ExamPaper>(() => createStarterHumanPaper("en"));
  const [selectedSecId, setSelectedSecId] = useState<string>("");
  const [selectedQId, setSelectedQId] = useState<string>("");
  const [showPreview, setShowPreview] = useState(true);
  const [previewSolutions, setPreviewSolutions] = useState(false);
  const [savedToast, setSavedToast] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const p = loadProfile();
      setProfile(p);
      const drafts = loadHumanDrafts();
      const matched = draftParam ? drafts.find((d) => d.id === draftParam) : undefined;
      const loaded =
        matched ??
        (draftParam ? undefined : drafts[0]) ??
        createStarterHumanPaper(p.defaultPaperLanguage ?? p.uiLanguage ?? "en");
      setPaper(loaded);
      setSelectedSecId(loaded.sections[0]?.id ?? "");
      setSelectedQId(loaded.sections[0]?.questions[0]?.id ?? "");
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [draftParam]);

  // Only save draft once user actually enters content or adds a section (never save empty shells)
  useEffect(() => {
    if (!hydrated) return;
    const isEmpty = !paper.examName.trim() && !paper.topic.trim() && paper.sections.length === 0;
    if (isEmpty) return;
    const timer = window.setTimeout(() => {
      saveHumanDraft(paper);
      setSavedToast("Draft saved");
    }, 450);
    return () => window.clearTimeout(timer);
  }, [paper, hydrated]);

  const paperLang: AppLanguage = paper.language ?? "en";
  const paperT = getUiStrings(paperLang);
  const paperMeta = getLanguageMeta(paperLang);

  const activeSection = paper.sections.find((s) => s.id === selectedSecId) ?? paper.sections[0];
  const activeQuestion =
    activeSection?.questions.find((q) => q.id === selectedQId) ?? activeSection?.questions[0];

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

  const addSection = (type: QuestionType = "mcq") => {
    const secId = uid("hsec");
    const qId = uid("hq");
    const letter = String.fromCharCode(65 + paper.sections.length);
    const meta = QUESTION_TYPE_MAP[type];
    const isChoice = type === "mcq" || type === "msq";
    const nextSec: PaperSection = {
      id: secId,
      title: `Section ${letter} — ${meta.label}`,
      instructions: type === "msq" ? paperT.paper.msqHeading : undefined,
      questionType: type,
      timeLimitMinutes: 15,
      numberingStyle: type === "proof" ? "roman_upper" : "arabic",
      marking: { correct: type === "proof" || type === "long" ? 5 : 2, incorrect: 0, skipped: 0 },
      allowSolutionUpload: meta.defaultSolutionUpload,
      questions: [
        {
          id: qId,
          number: 1,
          type,
          prompt: "",
          ...(isChoice
            ? {
                options: ["A) ", "B) ", "C) ", "D) "],
                correctAnswer: type === "mcq" ? "A" : ["A"],
              }
            : {}),
          ...(type === "proof"
            ? {
                subParts: [
                  { id: uid("sp"), label: "(i)", prompt: "", marks: 2 },
                  { id: uid("sp"), label: "(ii)", prompt: "", marks: 3 },
                ],
              }
            : {}),
          solutionSteps: "",
          allowSolutionUpload: meta.defaultSolutionUpload,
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
            options: ["A) ", "B) ", "C) ", "D) "],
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
    updateQuestion(activeSection.id, activeQuestion.id, {
      prompt: `${activeQuestion.prompt} $${latex}$ `,
    });
  };

  const handlePublish = () => {
    if (paper.sections.length === 0) {
      setSavedToast("Add at least one section first");
      return;
    }
    const finalized: ExamPaper = renumberPaper({
      ...paper,
      examName: paper.examName.trim() || "Untitled Human Paper",
      topic: paper.topic.trim() || "General",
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
            marginBottom: "16px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <span className="eyebrow">{t.nav.buildPaper}</span>
              <span className="chip chip-accent">Human-Authored</span>
              {savedToast ? <span className="chip chip-success">{savedToast}</span> : null}
            </div>
            <h1 style={{ fontSize: "clamp(1.65rem, 3.2vw, 2.25rem)", fontWeight: 700, marginTop: "6px" }}>
              {t.studios.humanTitle}
            </h1>
            <p className="field-hint" style={{ marginTop: "3px" }}>{t.studios.humanSubtitle}</p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowPreview((v) => !v)}>
              {showPreview ? <EyeOff size={14} /> : <Eye size={14} />}
              {showPreview ? t.studios.hidePreview : t.studios.showPreview}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                saveHumanDraft(paper);
                setSavedToast("Saved locally!");
              }}
            >
              <Save size={14} aria-hidden="true" /> {t.studios.saveDraft}
            </button>
            <button type="button" className="btn btn-accent" onClick={handlePublish}>
              <Sparkles size={15} aria-hidden="true" /> {t.studios.publishOpen}
            </button>
          </div>
        </div>

        {/* Simple Collapsible Beginner Guide */}
        <StudioGuideBanner
          title={t.studios.humanGuideTitle}
          description={t.studios.humanGuideWhat}
          steps={t.studios.humanGuideSteps}
          switchHref="/studio"
          switchLabel={t.studios.switchToAi}
          showGuideLabel={t.common.showGuide}
          hideGuideLabel={t.common.hideGuide}
          loadExampleLabel={t.common.loadExample}
          onLoadExample={() => {
            const ex = createExampleHumanPaper(paperLang);
            setPaper(ex);
            setSelectedSecId(ex.sections[0]?.id ?? "");
            setSelectedQId(ex.sections[0]?.questions[0]?.id ?? "");
            setSavedToast("Loaded example");
          }}
        />

        {/* Compact Paper Metadata & Language Strip */}
        <section
          className="surface-card"
          style={{ padding: "14px 16px", marginBottom: "18px", display: "flex", flexDirection: "column", gap: "12px" }}
        >
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "10px" }}>
            <div className="field-group">
              <label htmlFor="hp-name" className="field-label">{t.studios.examName}</label>
              <input
                id="hp-name"
                type="text"
                placeholder="e.g. Algebra Unit Quiz"
                value={paper.examName}
                onChange={(e) => updatePaper({ examName: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label htmlFor="hp-topic" className="field-label">{t.studios.topic}</label>
              <input
                id="hp-topic"
                type="text"
                placeholder="e.g. Quadratic Equations"
                value={paper.topic}
                onChange={(e) => updatePaper({ topic: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label htmlFor="hp-lang" className="field-label" style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <Globe size={13} aria-hidden="true" /> Paper Language
              </label>
              <select
                id="hp-lang"
                value={paperLang}
                onChange={(e) => updatePaper({ language: e.target.value as AppLanguage })}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
              <span className="field-hint" style={{ fontSize: "0.7rem" }}>
                {t.studios.paperLanguageHelp}
              </span>
            </div>
            <div className="field-group">
              <label htmlFor="hp-dur" className="field-label">{t.studios.duration}</label>
              <input
                id="hp-dur"
                type="number"
                min={1}
                max={480}
                className="mono"
                value={paper.durationMinutes}
                onChange={(e) => updatePaper({ durationMinutes: Math.max(1, Number(e.target.value) || 30) })}
              />
            </div>
            <div className="field-group">
              <label htmlFor="hp-tf" className="field-label">{t.studios.timerFormat}</label>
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

          <div style={{ display: "flex", flexWrap: "wrap", gap: "14px", alignItems: "center", fontSize: "0.82rem" }}>
            <span className="chip mono">{totalQuestions} Q · {totalMarks} marks</span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "var(--ink-2)", fontWeight: 560 }}>
              <Shield size={13} color="var(--accent)" aria-hidden="true" /> Focus Shield:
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
              <span>Disable copy/select</span>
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
              <span>Blur on switch</span>
            </label>
          </div>
        </section>

        {/* Empty State when no sections yet — Zero Dummy Data! */}
        {paper.sections.length === 0 ? (
          <section className="surface-card" style={{ padding: "clamp(28px, 5vw, 56px)", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
            <h2 style={{ fontSize: "1.45rem", fontWeight: 690 }}>{t.studios.emptyTitle}</h2>
            <p className="field-hint" style={{ maxWidth: "56ch", fontSize: "0.94rem" }}>
              {t.studios.emptyBody}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", justifyContent: "center", marginTop: "6px" }}>
              <button type="button" className="btn btn-primary" onClick={() => addSection("mcq")}>
                <Plus size={15} aria-hidden="true" /> Add MCQ Section
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => addSection("msq")}>
                <Plus size={15} aria-hidden="true" /> Multi-Select (1+ correct)
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => addSection("box_answer")}>
                <Plus size={15} aria-hidden="true" /> Box Answer
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => addSection("proof")}>
                <Plus size={15} aria-hidden="true" /> Proof &amp; Diagram
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  const ex = createExampleHumanPaper(paperLang);
                  setPaper(ex);
                  setSelectedSecId(ex.sections[0]?.id ?? "");
                  setSelectedQId(ex.sections[0]?.questions[0]?.id ?? "");
                }}
              >
                {t.common.loadExample}
              </button>
            </div>
          </section>
        ) : (
          /* 3-Pane Kahoot-Style Builder */
          <div className={`${styles.shell} ${showPreview ? "" : styles.shellNoPreview}`}>
            {/* LEFT: Question Rail */}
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
                            {formatQuestionLabel(q.number, sec.numberingStyle ?? "arabic")} · {QUESTION_TYPE_MAP[q.type].shortLabel}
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
                          {q.prompt || "Empty — click to write"}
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

              <button type="button" className="btn btn-secondary btn-sm" onClick={() => addSection("mcq")}>
                <Plus size={14} aria-hidden="true" /> Add Section
              </button>
            </aside>

            {/* CENTER: Active Question Editor */}
            {activeSection ? (
              <section className={`surface-card ${styles.editor}`}>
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
                    <label htmlFor="sec-edit-time" className="field-label">Time (min)</label>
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
                        updateSection(activeSection.id, { numberingStyle: e.target.value as NumberingStyle })
                      }
                    >
                      <option value="arabic">Q1, Q2, Q3</option>
                      <option value="roman_upper">I, II, III</option>
                      <option value="roman_lower">(i), (ii), (iii)</option>
                      <option value="alpha">a, b, c</option>
                    </select>
                  </div>
                  <div className="field-group">
                    <label htmlFor="sec-mk-c" className="field-label">+ / − Marks</label>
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
                                      : ["A) ", "B) ", "C) ", "D) "],
                                    correctAnswer: qt === "mcq" ? "A" : ["A"],
                                  }
                                : {}),
                              ...(qt === "proof" ? { allowSolutionUpload: true } : {}),
                            });
                          }}
                          style={{ minBlockSize: "36px", padding: "4px 10px" }}
                        >
                          {QUESTION_TYPES.map((qt) => (
                            <option key={qt.id} value={qt.id}>{qt.label}</option>
                          ))}
                        </select>
                        {activeQuestion.type === "msq" ? (
                          <span className="chip chip-accent" style={{ fontSize: "0.74rem" }}>
                            {paperT.paper.msqHeading}
                          </span>
                        ) : null}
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
                        <button type="button" className="btn btn-ghost btn-sm" aria-label="Delete question" onClick={() => deleteQuestion(activeSection.id, activeQuestion.id)} style={{ padding: 0, inlineSize: "32px", color: "var(--danger)" }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Prompt + Voice + LaTeX */}
                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                        <label htmlFor="hq-prompt" className="field-label">Question Prompt (LaTeX: $...$)</label>
                        <SpeechTools
                          text={activeQuestion.prompt}
                          language={paperLang}
                          uiLanguage={uiLang}
                          profile={profile}
                          onTranscript={(txt) =>
                            updateQuestion(activeSection.id, activeQuestion.id, {
                              prompt: `${activeQuestion.prompt ? `${activeQuestion.prompt} ` : ""}${txt}`,
                            })
                          }
                        />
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
                        onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { prompt: e.target.value })}
                        placeholder="Write your question here… wrap math in $\frac{a}{b}$"
                      />
                    </div>

                    {/* Options */}
                    {(activeQuestion.type === "mcq" || activeQuestion.type === "msq") && activeQuestion.options ? (
                      <div className="field-group">
                        <span className="field-label">
                          Options ({activeQuestion.type === "mcq" ? "pick one correct" : paperT.paper.msqHeading})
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
                              <div key={idx} className={`${styles.optionCard} ${isCorrect ? styles.optionCorrect : ""}`}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  aria-pressed={isCorrect}
                                  aria-label={`Mark option ${letter} as correct`}
                                  onClick={() => {
                                    if (activeQuestion.type === "mcq") {
                                      updateQuestion(activeSection.id, activeQuestion.id, { correctAnswer: letter });
                                    } else {
                                      const cur = Array.isArray(activeQuestion.correctAnswer) ? activeQuestion.correctAnswer : [];
                                      const next = cur.includes(letter) ? cur.filter((x) => x !== letter) : [...cur, letter];
                                      updateQuestion(activeSection.id, activeQuestion.id, { correctAnswer: next });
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
                                    const nextOpts = activeQuestion.options!.map((o, i) => (i === idx ? e.target.value : o));
                                    updateQuestion(activeSection.id, activeQuestion.id, { options: nextOpts });
                                  }}
                                  style={{ flex: 1, minBlockSize: "36px", padding: "4px 8px", fontSize: "0.86rem" }}
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    {(activeQuestion.type === "box_answer" || activeQuestion.type === "one_line") ? (
                      <div className="field-group">
                        <label htmlFor="hq-ans" className="field-label">Author’s Correct Answer</label>
                        <input
                          id="hq-ans"
                          type="text"
                          className="mono"
                          value={String(activeQuestion.correctAnswer ?? "")}
                          onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { correctAnswer: e.target.value })}
                          placeholder="Exact answer or numeric value…"
                        />
                      </div>
                    ) : null}

                    {/* Collapsible Advanced Options (Roman sub-parts + Per-Question Override + Rubric) */}
                    <details style={{ padding: "12px 14px", borderRadius: "var(--radius-sm)", background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                      <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: "0.88rem" }}>
                        More Options: Roman Sub-Parts ((i), (ii)) &amp; Custom Marks Override
                      </summary>
                      <div style={{ marginTop: "12px", display: "flex", flexDirection: "column", gap: "12px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                          <span className="field-label">Roman Numeral Sub-Parts</span>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              const cur = activeQuestion.subParts ?? [];
                              updateQuestion(activeSection.id, activeQuestion.id, {
                                subParts: [
                                  ...cur,
                                  { id: uid("sp"), label: `(${toRoman(cur.length + 1, true)})`, prompt: "", marks: 2, solution: "" },
                                ],
                              });
                            }}
                          >
                            <Plus size={13} aria-hidden="true" /> Add ({toRoman((activeQuestion.subParts?.length ?? 0) + 1, true)})
                          </button>
                        </div>
                        {(activeQuestion.subParts ?? []).map((sp, i) => (
                          <div key={sp.id} style={{ display: "grid", gridTemplateColumns: "48px 1fr 68px 30px", gap: "6px", alignItems: "center" }}>
                            <span className="mono" style={{ fontWeight: 700, fontSize: "0.82rem" }}>{sp.label || `(${toRoman(i + 1, true)})`}</span>
                            <input
                              type="text"
                              placeholder="Sub-question prompt…"
                              value={sp.prompt}
                              onChange={(e) => {
                                const next = (activeQuestion.subParts ?? []).map((x) => (x.id === sp.id ? { ...x, prompt: e.target.value } : x));
                                updateQuestion(activeSection.id, activeQuestion.id, { subParts: next });
                              }}
                              style={{ minBlockSize: "36px", fontSize: "0.84rem" }}
                            />
                            <input
                              type="number"
                              step="0.5"
                              className="mono"
                              value={sp.marks ?? 0}
                              onChange={(e) => {
                                const next = (activeQuestion.subParts ?? []).map((x) => (x.id === sp.id ? { ...x, marks: Number(e.target.value) || 0 } : x));
                                updateQuestion(activeSection.id, activeQuestion.id, { subParts: next });
                              }}
                              style={{ minBlockSize: "36px", padding: "4px 6px" }}
                            />
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              aria-label="Remove sub-part"
                              onClick={() => updateQuestion(activeSection.id, activeQuestion.id, { subParts: (activeQuestion.subParts ?? []).filter((x) => x.id !== sp.id) })}
                              style={{ padding: 0, inlineSize: "28px", color: "var(--danger)" }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}

                        <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer", fontSize: "0.86rem", fontWeight: 560 }}>
                          <input
                            type="checkbox"
                            checked={Boolean(activeQuestion.markingOverride)}
                            onChange={(e) =>
                              updateQuestion(activeSection.id, activeQuestion.id, {
                                markingOverride: e.target.checked ? { ...activeSection.marking } : undefined,
                              })
                            }
                          />
                          <span>Override marking scheme for THIS question only</span>
                        </label>
                        {activeQuestion.markingOverride ? (
                          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "8px" }}>
                            <input type="number" step="0.5" className="mono" aria-label="Correct" value={activeQuestion.markingOverride.correct} onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { markingOverride: { ...activeQuestion.markingOverride!, correct: Number(e.target.value) || 0 } })} />
                            <input type="number" step="0.5" className="mono" aria-label="Incorrect" value={activeQuestion.markingOverride.incorrect} onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { markingOverride: { ...activeQuestion.markingOverride!, incorrect: Number(e.target.value) || 0 } })} />
                            <input type="number" step="0.5" className="mono" aria-label="Skipped" value={activeQuestion.markingOverride.skipped} onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { markingOverride: { ...activeQuestion.markingOverride!, skipped: Number(e.target.value) || 0 } })} />
                          </div>
                        ) : null}

                        <input
                          type="text"
                          value={activeQuestion.rubric ?? ""}
                          onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { rubric: e.target.value })}
                          placeholder="Optional rubric / grading note…"
                        />
                        <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer", fontSize: "0.84rem" }}>
                          <input
                            type="checkbox"
                            checked={Boolean(activeQuestion.allowSolutionUpload)}
                            onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { allowSolutionUpload: e.target.checked })}
                          />
                          <span>Allow solution / diagram photo upload</span>
                        </label>
                      </div>
                    </details>

                    {/* Author's Official Solution + Voice */}
                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "6px" }}>
                        <label htmlFor="hq-sol" className="field-label">Author’s Official Solution (passed to AI Checker)</label>
                        <SpeechTools
                          text={activeQuestion.solutionSteps ?? ""}
                          language={paperLang}
                          uiLanguage={uiLang}
                          profile={profile}
                          compact
                          onTranscript={(txt) =>
                            updateQuestion(activeSection.id, activeQuestion.id, {
                              solutionSteps: `${activeQuestion.solutionSteps ? `${activeQuestion.solutionSteps} ` : ""}${txt}`,
                            })
                          }
                        />
                      </div>
                      <textarea
                        id="hq-sol"
                        rows={2}
                        value={activeQuestion.solutionSteps ?? ""}
                        onChange={(e) => updateQuestion(activeSection.id, activeQuestion.id, { solutionSteps: e.target.value })}
                        placeholder="Write your full derivation or marking explanation…"
                      />
                    </div>
                  </>
                ) : (
                  <p className="field-hint">Add a question in the left rail to begin editing.</p>
                )}
              </section>
            ) : null}

            {/* RIGHT: Real-Time Preview (scoped to paper's own language & dir!) */}
            {showPreview ? (
              <aside className={`surface-card ${styles.preview}`} dir={paperMeta.dir} lang={paperLang} aria-label="Live paper preview">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", borderBottom: "1px solid var(--border)", paddingBottom: "10px" }}>
                  <span className="eyebrow">{paperMeta.nativeName} · Live</span>
                  <label style={{ display: "inline-flex", gap: "6px", alignItems: "center", fontSize: "0.76rem", cursor: "pointer" }}>
                    <input type="checkbox" checked={previewSolutions} onChange={(e) => setPreviewSolutions(e.target.checked)} />
                    <span>{paperT.paper.solution}</span>
                  </label>
                </div>

                <div>
                  <div className="field-hint" style={{ fontSize: "0.74rem" }}>{paper.topic}</div>
                  <h2 className="paper-serif" style={{ fontSize: "1.35rem", fontWeight: 600, marginTop: "2px" }}>
                    {paper.examName || "Untitled Paper"}
                  </h2>
                  <div className="mono" style={{ fontSize: "0.72rem", color: "var(--ink-3)", marginTop: "4px" }}>
                    {paper.durationMinutes} min · {totalQuestions} Q · {totalMarks} {paperT.paper.marksLabel}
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
                    {sec.questionType === "msq" ? (
                      <span className="chip chip-accent" style={{ alignSelf: "flex-start", fontSize: "0.72rem" }}>
                        {paperT.paper.msqHeading}
                      </span>
                    ) : null}

                    {sec.questions.map((q) => (
                      <div key={q.id} style={{ fontSize: "0.86rem", display: "flex", flexDirection: "column", gap: "5px" }}>
                        {q.type === "msq" && sec.questionType !== "msq" ? (
                          <span className="field-hint" style={{ fontSize: "0.74rem", fontWeight: 600, color: "var(--accent)" }}>
                            {paperT.paper.msqHeading}
                          </span>
                        ) : null}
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
                                <strong className="mono" style={{ marginRight: "4px" }}>{sp.label || `(${toRoman(i + 1, true)})`}</strong>
                                <MathText text={sp.prompt || "…"} />{" "}
                                {sp.marks ? <span className="mono" style={{ color: "var(--ink-3)", fontSize: "0.74rem" }}>[{sp.marks}m]</span> : null}
                              </div>
                            ))}
                          </div>
                        ) : null}
                        {previewSolutions && q.solutionSteps ? (
                          <div style={{ padding: "6px 8px", borderRadius: "6px", background: "var(--bg-subtle)", fontSize: "0.78rem", color: "var(--ink-2)" }}>
                            <strong>{paperT.paper.solution}:</strong> <MathText text={q.solutionSteps} />
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                ))}
              </aside>
            ) : null}
          </div>
        )}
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
