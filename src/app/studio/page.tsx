"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FolderOpen,
  PenSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { GeneratorBadge } from "@/components/GeneratorBadge";
import { FileDropzone } from "@/components/FileDropzone";
import { SectionBuilder } from "@/components/SectionBuilder";
import { PracticePaperPanel } from "@/components/PracticePaperPanel";
import { ModalDialog } from "@/components/ModalDialog";
import { MobileChatGuide } from "@/components/MobileChatGuide";
import {
  DifficultyPreset,
  ExamBlueprint,
  SyllabusChapter,
  TimeFormat,
  UserProfile,
} from "@/lib/types";
import { DIFFICULTY_PRESETS, PROVIDERS } from "@/lib/providers";
import {
  SAMPLE_DEMO_PAPER,
  SAMPLE_PAST_PAPER_ANALYSIS,
  createStarterBlueprint,
} from "@/lib/sampleData";
import {
  getActiveDraftId,
  loadDrafts,
  loadProfile,
  saveDraft,
  savePaper,
} from "@/lib/storage";
import {
  buildGenerationPrompt,
  buildPastPaperAnalysisPrompt,
  parseGeneratedPaperReply,
  parsePastPaperAnalysisReply,
} from "@/lib/promptBuilder";
import { analyzePastPaperWithApi, generatePaperWithApi } from "@/lib/aiClient";
import styles from "./studio.module.css";

type StudioTab = "builder" | "practice";

export default function StudioPage() {
  const router = useRouter();
  const [studioTab, setStudioTab] = useState<StudioTab>("builder");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [blueprint, setBlueprint] = useState<ExamBlueprint>(() => createStarterBlueprint());
  const [hydrated, setHydrated] = useState(false);
  const [savedAt, setSavedAt] = useState<string>("");
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [refModalOpen, setRefModalOpen] = useState(false);
  const [refBusy, setRefBusy] = useState(false);
  const [refNote, setRefNote] = useState("");
  const [pasteError, setPasteError] = useState("");
  const [genBusy, setGenBusy] = useState(false);
  const [genStage, setGenStage] = useState("");
  const [genError, setGenError] = useState("");
  const [draftsModalOpen, setDraftsModalOpen] = useState(false);
  const [allDrafts, setAllDrafts] = useState<ExamBlueprint[]>([]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = loadProfile();
      setProfile(p);
      const drafts = loadDrafts();
      setAllDrafts(drafts);
      const activeId = getActiveDraftId();
      const match = drafts.find((d) => d.id === activeId) ?? drafts[0];
      if (match) {
        setBlueprint(match);
      } else {
        setBlueprint(createStarterBlueprint());
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => {
      saveDraft(blueprint);
      setAllDrafts(loadDrafts());
      setSavedAt("Saved locally");
    }, 350);
    return () => window.clearTimeout(t);
  }, [blueprint, hydrated]);

  const update = (patch: Partial<ExamBlueprint>) => {
    setSavedAt("Saving…");
    setBlueprint((prev) => ({ ...prev, ...patch, updatedAt: Date.now() }));
  };

  const activeProvider = profile?.provider ?? "claude";
  const activeMode = profile?.mode ?? "agent";
  const activeKey = profile?.apiKeys[activeProvider] ?? "";
  const activeModel =
    profile?.selectedModels[activeProvider] ??
    PROVIDERS[activeProvider].fallbackModels[0].id;

  const totals = useMemo(() => {
    const totalQuestions = blueprint.sections.reduce((s, x) => s + x.questionCount, 0);
    const totalMarks = blueprint.sections.reduce(
      (s, x) => s + x.questionCount * Math.max(0, x.marking.correct),
      0
    );
    return {
      sections: blueprint.sections.length,
      questions: totalQuestions,
      maxMarks: Math.round(totalMarks * 100) / 100,
    };
  }, [blueprint.sections]);

  const generatedPrompt = useMemo(
    () =>
      buildGenerationPrompt(blueprint, profile?.firstName, {
        provider: activeProvider,
        mode: activeMode,
        model: activeMode === "api" ? activeModel : undefined,
      }),
    [blueprint, profile?.firstName, activeProvider, activeMode, activeModel]
  );

  const refAnalysisPrompt = useMemo(
    () =>
      buildPastPaperAnalysisPrompt({
        provider: activeProvider,
        mode: activeMode,
        model: activeMode === "api" ? activeModel : undefined,
        includeFullTranscription: false,
        userNotes: "Extract structure to pre-fill editable Studio blueprint.",
        localFirstName: profile?.firstName,
      }),
    [activeProvider, activeMode, activeModel, profile?.firstName]
  );

  const applyPredictedBlueprint = (analysis: typeof SAMPLE_PAST_PAPER_ANALYSIS) => {
    update({
      examName: `${analysis.examName} (Editable Blueprint)`,
      topic: analysis.topic,
      durationMinutes: analysis.durationMinutes,
      chapters: analysis.chapters,
      syllabusNotes: analysis.inferredSyllabusSummary,
      difficultyPreset: analysis.difficultyPreset,
      difficultyMix: { ...analysis.difficultyMix },
      difficultyCustomPrompt: analysis.difficultyNotes,
      sections: analysis.sections,
    });
    setRefNote("Auto-filled syllabus, difficulty, sections, and marking scheme from your reference paper. Edit anything freely below!");
  };

  const handleAnalyzeReference = async () => {
    setRefNote("");
    const refs = blueprint.referenceAttachments ?? [];
    if (refs.length === 0) {
      setRefNote("Upload a reference paper PDF or photo first.");
      return;
    }
    if (activeMode === "agent") {
      setRefModalOpen(true);
      return;
    }
    if (!activeKey) {
      setRefNote(`Add your ${PROVIDERS[activeProvider].name} API key in Settings or switch to Mobile Chat mode.`);
      return;
    }
    setRefBusy(true);
    const res = await analyzePastPaperWithApi({
      attachments: refs,
      includeFullTranscription: false,
      userNotes: "Extract structure to auto-fill Studio sections and marking rules.",
      provider: activeProvider,
      apiKey: activeKey,
      model: activeModel,
      localFirstName: profile?.firstName,
    });
    setRefBusy(false);
    if (!res.ok) {
      setRefNote(res.error);
      return;
    }
    applyPredictedBlueprint(res.analysis);
  };

  const addChapter = () => {
    const ch: SyllabusChapter = {
      id: `ch_${Date.now().toString(36)}`,
      chapter: "",
      referenceBook: "",
      whereToFind: "",
    };
    update({ chapters: [...blueprint.chapters, ch] });
  };

  const updateChapter = (id: string, patch: Partial<SyllabusChapter>) => {
    update({
      chapters: blueprint.chapters.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const handleDifficultyPreset = (presetId: DifficultyPreset) => {
    const preset = DIFFICULTY_PRESETS.find((d) => d.id === presetId);
    if (!preset) return;
    update({ difficultyPreset: presetId, difficultyMix: { ...preset.mix } });
  };

  const handleGenerate = async () => {
    setGenError("");
    if (blueprint.sections.length === 0) {
      setGenError("Add at least one section before generating a paper.");
      return;
    }

    if (activeMode === "agent") {
      setChatModalOpen(true);
      return;
    }

    if (!activeKey) {
      setGenError(
        `No API key found for ${PROVIDERS[activeProvider].name}. Add it in Settings or switch to Mobile Chat Mode.`
      );
      return;
    }

    setGenBusy(true);
    setGenStage("Packaging syllabus & privacy-safe <name> prompt…");
    const timer1 = window.setTimeout(
      () => setGenStage(`Generating paper via ${activeModel}…`),
      900
    );
    const res = await generatePaperWithApi({
      blueprint,
      provider: activeProvider,
      apiKey: activeKey,
      model: activeModel,
      localFirstName: profile?.firstName,
    });
    window.clearTimeout(timer1);
    setGenBusy(false);
    setGenStage("");

    if (!res.ok) {
      setGenError(res.error);
      return;
    }

    savePaper(res.paper);
    router.push(`/paper?id=${encodeURIComponent(res.paper.id)}`);
  };

  return (
    <>
      <SiteHeader />
      <main id="main-content" className="container" style={{ paddingBlock: "28px 88px" }}>
        {/* Studio Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "16px",
            flexWrap: "wrap",
            marginBottom: "20px",
          }}
        >
          <div>
            <span className="eyebrow">Paper Studio</span>
            <h1 style={{ fontSize: "clamp(1.8rem, 3.6vw, 2.5rem)", fontWeight: 700, marginTop: "6px" }}>
              {studioTab === "builder" ? "Compose your exam blueprint" : "Practice your past paper"}
            </h1>
            <p className="field-hint" style={{ marginTop: "6px" }}>
              {profile?.firstName
                ? `Designed privately for ${profile.firstName} — AI receives only <name>.`
                : "Everything auto-saves to localStorage. No account needed."}
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            <GeneratorBadge
              generatedBy={{
                mode: activeMode,
                provider: activeProvider,
                model: activeMode === "api" ? activeModel : undefined,
              }}
              prefix="Generator:"
            />
            <Link href="/settings" className="btn btn-ghost btn-sm">
              Change in Settings
            </Link>
            <Link href="/create" className="btn btn-secondary btn-sm">
              <PenSquare size={14} aria-hidden="true" />
              Human Studio
            </Link>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setDraftsModalOpen(true)}
            >
              <FolderOpen size={14} aria-hidden="true" />
              Drafts ({allDrafts.length})
            </button>
          </div>
        </div>

        {/* Mode Segmented Switcher: New Blueprint vs Practice Your Paper */}
        <div
          role="tablist"
          aria-label="Studio mode"
          style={{
            display: "inline-flex",
            padding: "4px",
            borderRadius: "var(--radius-pill)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border)",
            gap: "4px",
            marginBottom: "24px",
            flexWrap: "wrap",
          }}
        >
          {(
            [
              { id: "builder", label: "New Blueprint" },
              { id: "practice", label: "Practice Your Paper" },
            ] as const
          ).map((item) => {
            const active = studioTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStudioTab(item.id)}
                className="btn btn-sm"
                style={{
                  background: active ? "var(--surface)" : "transparent",
                  color: active ? "var(--ink)" : "var(--ink-2)",
                  boxShadow: active ? "var(--shadow-xs)" : "none",
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {studioTab === "practice" ? (
          <PracticePaperPanel
            mode={activeMode}
            provider={activeProvider}
            apiKey={activeKey}
            model={activeModel}
            firstName={profile?.firstName}
            onGenerateSimilar={(simBlueprint) => {
              setBlueprint(simBlueprint);
              saveDraft(simBlueprint);
              setStudioTab("builder");
              setRefNote("Loaded predicted syllabus, difficulty, and marking rules from your past paper — adjust anything freely, then generate!");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : (
          <div className={styles.layout}>
            <div className={styles.mainCol}>
              {/* Optional Reference Paper Auto-Fill */}
              <section className={`surface-card ${styles.card}`} style={{ background: "var(--paper)" }}>
                <div className={styles.cardHeader}>
                  <div>
                    <span className="eyebrow">Optional · Reference Paper</span>
                    <h2 className={styles.cardTitle}>Upload a Reference Paper to Auto-Fill &amp; Edit</h2>
                    <p className="field-hint" style={{ marginTop: "3px" }}>
                      Attach a sample or past paper to predict sections, difficulty, and marking logic automatically—then customize every detail yourself.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => applyPredictedBlueprint(SAMPLE_PAST_PAPER_ANALYSIS)}
                  >
                    Try Demo Auto-Fill
                  </button>
                </div>

                <FileDropzone
                  attachments={blueprint.referenceAttachments ?? []}
                  onChange={(next) => update({ referenceAttachments: next })}
                  title="Attach a reference paper (PDF or page photos)"
                  helper="Optional style & structure anchor. Kept privately in IndexedDB."
                />

                <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={refBusy}
                    onClick={() => void handleAnalyzeReference()}
                  >
                    <Wand2 size={14} aria-hidden="true" />
                    {refBusy ? "Reading reference…" : "Auto-Fill Sections & Scheme from Reference"}
                  </button>
                  {refNote ? (
                    <span role="status" className="field-hint" style={{ color: "var(--success)", fontWeight: 520 }}>
                      {refNote}
                    </span>
                  ) : null}
                </div>
              </section>

              {/* 1. Exam Identity */}
              <section className={`surface-card ${styles.card}`}>
                <div className={styles.cardHeader}>
                  <div>
                    <span className="eyebrow">01 · Identity</span>
                    <h2 className={styles.cardTitle}>Exam Name &amp; Topic</h2>
                  </div>
                  {savedAt ? (
                    <span className="chip chip-success" style={{ fontSize: "0.74rem" }}>
                      <CheckCircle2 size={12} aria-hidden="true" /> {savedAt}
                    </span>
                  ) : null}
                </div>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: "14px",
                  }}
                >
                  <div className="field-group">
                    <label htmlFor="exam-name" className="field-label">
                      Exam Name
                    </label>
                    <input
                      id="exam-name"
                      type="text"
                      placeholder="e.g. Electrostatics Mock #3"
                      value={blueprint.examName}
                      onChange={(e) => update({ examName: e.target.value })}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="exam-topic" className="field-label">
                      Topic / Subject
                    </label>
                    <input
                      id="exam-topic"
                      type="text"
                      placeholder="e.g. Electric Fields & Potential"
                      value={blueprint.topic}
                      onChange={(e) => update({ topic: e.target.value })}
                    />
                  </div>
                  <div className="field-group" style={{ maxWidth: "160px" }}>
                    <label htmlFor="exam-duration" className="field-label">
                      Duration (min)
                    </label>
                    <input
                      id="exam-duration"
                      type="number"
                      min={5}
                      max={480}
                      value={blueprint.durationMinutes}
                      onChange={(e) =>
                        update({ durationMinutes: Math.max(5, Number(e.target.value) || 45) })
                      }
                    />
                  </div>
                  <div className="field-group" style={{ maxWidth: "180px" }}>
                    <label htmlFor="exam-time-format" className="field-label">
                      Timer Format
                    </label>
                    <select
                      id="exam-time-format"
                      value={blueprint.timeFormat ?? "mm:ss"}
                      onChange={(e) => update({ timeFormat: e.target.value as TimeFormat })}
                    >
                      <option value="mm:ss">MM:SS (e.g. 45:00)</option>
                      <option value="hh:mm:ss">HH:MM:SS (01:30:00)</option>
                      <option value="compact">Compact (1h 30m)</option>
                    </select>
                  </div>
                </div>
                <div className="field-group">
                  <label htmlFor="exam-instructions" className="field-label">
                    Exam Header Instructions (Optional)
                  </label>
                  <input
                    id="exam-instructions"
                    type="text"
                    placeholder="e.g. Round box answers to 2 decimals. Use LaTeX $...$ in notes if helpful."
                    value={blueprint.instructions ?? ""}
                    onChange={(e) => update({ instructions: e.target.value })}
                  />
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "16px",
                    paddingTop: "4px",
                  }}
                >
                  {(
                    [
                      { key: "preventSelection", label: "Block text selection & copy" },
                      { key: "shieldOnBlur", label: "Blur shield on tab switch / capture keys" },
                      { key: "watermark", label: "Subtle session watermark" },
                      { key: "blockPrintShortcut", label: "Block Cmd/Ctrl+P shortcut" },
                    ] as const
                  ).map((item) => {
                    const sec = blueprint.security ?? {
                      preventSelection: true,
                      shieldOnBlur: true,
                      watermark: true,
                      blockPrintShortcut: false,
                    };
                    return (
                      <label
                        key={item.key}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "7px",
                          fontSize: "0.83rem",
                          cursor: "pointer",
                          color: "var(--ink-2)",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={sec[item.key]}
                          onChange={(e) =>
                            update({
                              security: {
                                ...sec,
                                [item.key]: e.target.checked,
                              },
                            })
                          }
                        />
                        {item.label}
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* 2. Syllabus & Books + File Upload */}
              <section className={`surface-card ${styles.card}`}>
                <div className={styles.cardHeader}>
                  <div>
                    <span className="eyebrow">02 · Syllabus</span>
                    <h2 className={styles.cardTitle}>Chapters, Reference Books &amp; Uploads</h2>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addChapter}>
                    <Plus size={14} aria-hidden="true" />
                    Add Chapter
                  </button>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                  {blueprint.chapters.map((ch, idx) => (
                    <div key={ch.id} className={styles.chapterRow}>
                      <input
                        type="text"
                        aria-label={`Chapter ${idx + 1} name`}
                        placeholder="Chapter name"
                        value={ch.chapter}
                        onChange={(e) => updateChapter(ch.id, { chapter: e.target.value })}
                      />
                      <input
                        type="text"
                        aria-label={`Chapter ${idx + 1} reference book`}
                        placeholder="Book / source"
                        value={ch.referenceBook}
                        onChange={(e) => updateChapter(ch.id, { referenceBook: e.target.value })}
                      />
                      <input
                        type="text"
                        aria-label={`Chapter ${idx + 1} pages or where to find`}
                        placeholder="Where to find (pp. / §)"
                        value={ch.whereToFind}
                        onChange={(e) => updateChapter(ch.id, { whereToFind: e.target.value })}
                      />
                      <input
                        type="number"
                        min={0}
                        max={100}
                        aria-label={`Chapter ${idx + 1} weightage percent`}
                        placeholder="%"
                        className="mono"
                        value={ch.weightage ?? ""}
                        onChange={(e) =>
                          updateChapter(ch.id, {
                            weightage: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label="Remove chapter"
                        onClick={() =>
                          update({ chapters: blueprint.chapters.filter((x) => x.id !== ch.id) })
                        }
                        style={{ padding: 0, inlineSize: "34px", color: "var(--ink-3)" }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="field-group">
                  <label htmlFor="syllabus-notes" className="field-label">
                    Syllabus Notes / Exclusions
                  </label>
                  <textarea
                    id="syllabus-notes"
                    rows={2}
                    placeholder="List specific sub-topics to emphasize or exclude…"
                    value={blueprint.syllabusNotes ?? ""}
                    onChange={(e) => update({ syllabusNotes: e.target.value })}
                  />
                </div>

                <FileDropzone
                  attachments={blueprint.attachments ?? []}
                  onChange={(next) => update({ attachments: next })}
                />
              </section>

              {/* 3. Difficulty */}
              <section className={`surface-card ${styles.card}`}>
                <div>
                  <span className="eyebrow">03 · Difficulty</span>
                  <h2 className={styles.cardTitle}>Calibrate Rigor &amp; Tone</h2>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                  {DIFFICULTY_PRESETS.map((dp) => {
                    const active = blueprint.difficultyPreset === dp.id;
                    return (
                      <button
                        key={dp.id}
                        type="button"
                        className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => handleDifficultyPreset(dp.id)}
                        title={dp.tagline}
                      >
                        {dp.label}
                      </button>
                    );
                  })}
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                    gap: "12px",
                    padding: "14px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--bg-subtle)",
                    border: "1px solid var(--border)",
                  }}
                >
                  {(
                    [
                      { key: "easy", label: "Easy %" },
                      { key: "medium", label: "Medium %" },
                      { key: "hard", label: "Hard %" },
                      { key: "hots", label: "HOTS / Proof %" },
                    ] as const
                  ).map((item) => (
                    <div key={item.key} className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.82rem" }}>
                        <label htmlFor={`diff-${item.key}`}>{item.label}</label>
                        <span className="mono" style={{ fontWeight: 620 }}>
                          {blueprint.difficultyMix[item.key]}%
                        </span>
                      </div>
                      <input
                        id={`diff-${item.key}`}
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={blueprint.difficultyMix[item.key]}
                        onChange={(e) =>
                          update({
                            difficultyPreset: "custom",
                            difficultyMix: {
                              ...blueprint.difficultyMix,
                              [item.key]: Number(e.target.value),
                            },
                          })
                        }
                      />
                    </div>
                  ))}
                </div>

                <div className="field-group">
                  <label htmlFor="diff-custom" className="field-label">
                    Custom Difficulty Prompt (Optional)
                  </label>
                  <textarea
                    id="diff-custom"
                    rows={2}
                    placeholder="e.g. Emphasize conceptual traps and edge cases; avoid repetitive formula plug-ins."
                    value={blueprint.difficultyCustomPrompt ?? ""}
                    onChange={(e) => update({ difficultyCustomPrompt: e.target.value })}
                  />
                </div>
              </section>

              {/* 4. Paper Type, Dynamic Sections & Full Custom Marking Engine */}
              <section className={`surface-card ${styles.card}`}>
                <div>
                  <span className="eyebrow">04 · Paper Structure</span>
                  <h2 className={styles.cardTitle}>Dynamic Sections &amp; Full Custom Marking Engine</h2>
                  <p className="field-hint" style={{ marginTop: "4px" }}>
                    Build any marking rule—linear, positive or negative wrong marks, grace misses, section floors/caps, completion bonuses, rubric step weights, or custom formulas—and test it live.
                  </p>
                </div>

                <SectionBuilder
                  sections={blueprint.sections}
                  onChange={(sections) => update({ sections })}
                  mode={activeMode}
                  provider={activeProvider}
                  apiKey={activeKey}
                  model={activeModel}
                  firstName={profile?.firstName}
                />
              </section>

              {/* 5. Final Custom Prompt */}
              <section className={`surface-card ${styles.card}`}>
                <div>
                  <span className="eyebrow">05 · Final Direction</span>
                  <h2 className={styles.cardTitle}>Final Custom Prompt (Optional)</h2>
                </div>
                <div className="field-group">
                  <label htmlFor="final-prompt" className="field-label">
                    Extra formatting, style, or notation constraints
                  </label>
                  <textarea
                    id="final-prompt"
                    rows={3}
                    placeholder="e.g. Use SI units throughout, include real-world engineering contexts, and keep hints subtle."
                    value={blueprint.finalCustomPrompt ?? ""}
                    onChange={(e) => update({ finalCustomPrompt: e.target.value })}
                  />
                </div>
              </section>
            </div>

            {/* Sticky Summary & Action Rail */}
            <aside className={`surface-card ${styles.rail}`}>
              <span className="eyebrow">Blueprint Summary</span>
              <div>
                <div className={styles.statRow}>
                  <span style={{ color: "var(--ink-2)" }}>Sections</span>
                  <span className="mono" style={{ fontWeight: 650 }}>{totals.sections}</span>
                </div>
                <div className={styles.statRow}>
                  <span style={{ color: "var(--ink-2)" }}>Total Questions</span>
                  <span className="mono" style={{ fontWeight: 650 }}>{totals.questions}</span>
                </div>
                <div className={styles.statRow}>
                  <span style={{ color: "var(--ink-2)" }}>Max Marks</span>
                  <span className="mono" style={{ fontWeight: 650 }}>{totals.maxMarks}</span>
                </div>
                <div className={styles.statRow}>
                  <span style={{ color: "var(--ink-2)" }}>Duration</span>
                  <span className="mono" style={{ fontWeight: 650 }}>{blueprint.durationMinutes} min</span>
                </div>
                <div className={styles.statRow} style={{ borderBottom: "none" }}>
                  <span style={{ color: "var(--ink-2)" }}>Attached Files</span>
                  <span className="mono" style={{ fontWeight: 650 }}>
                    {(blueprint.attachments?.length ?? 0) + (blueprint.referenceAttachments?.length ?? 0)}
                  </span>
                </div>
              </div>

              <div
                style={{
                  padding: "10px 12px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--success-soft)",
                  fontSize: "0.79rem",
                  color: "var(--success)",
                  display: "flex",
                  gap: "8px",
                  alignItems: "center",
                }}
              >
                <ShieldCheck size={15} style={{ flexShrink: 0 }} aria-hidden="true" />
                <span>Privacy locked: AI sees &lt;name&gt;, never your real name.</span>
              </div>

              {genError ? (
                <p role="alert" style={{ color: "var(--danger)", fontSize: "0.82rem" }}>
                  {genError}
                </p>
              ) : null}

              {genStage ? (
                <p role="status" className="field-hint mono" style={{ color: "var(--accent)" }}>
                  {genStage}
                </p>
              ) : null}

              <button
                type="button"
                className="btn btn-accent btn-lg"
                disabled={genBusy}
                onClick={() => void handleGenerate()}
                style={{ inlineSize: "100%" }}
              >
                <Sparkles size={16} aria-hidden="true" />
                {genBusy
                  ? "Generating Paper…"
                  : activeMode === "api"
                  ? `Generate via ${PROVIDERS[activeProvider].shortName}`
                  : "Prepare Mobile Chat Brief"}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  savePaper(SAMPLE_DEMO_PAPER);
                  router.push(`/paper?id=${encodeURIComponent(SAMPLE_DEMO_PAPER.id)}`);
                }}
                style={{ inlineSize: "100%" }}
              >
                Open Sample Paper
              </button>
            </aside>
          </div>
        )}

        {/* Mobile Chat Brief Modal (Agent Mode) */}
        <ModalDialog
          open={chatModalOpen}
          onClose={() => setChatModalOpen(false)}
          title={`Generate with ${PROVIDERS[activeProvider].name} Mobile Chat`}
          subtitle="Follow the 5 quick checks below — zero code skimming required."
          maxWidth={700}
        >
          <MobileChatGuide
            provider={activeProvider}
            promptText={generatedPrompt}
            attachments={[
              ...(blueprint.attachments ?? []),
              ...(blueprint.referenceAttachments ?? []),
            ]}
            pasteError={pasteError}
            onPasteReply={(raw) => {
              const parsed = parseGeneratedPaperReply(raw, {
                mode: "agent",
                provider: activeProvider,
              });
              if (!parsed.ok) {
                setPasteError(parsed.error);
                return;
              }
              setPasteError("");
              const withBlueprint = {
                ...parsed.paper,
                authorType: "ai" as const,
                origin: "generated" as const,
                timeFormat: blueprint.timeFormat ?? parsed.paper.timeFormat,
                security: blueprint.security ?? parsed.paper.security,
                sourceBlueprint: blueprint,
              };
              savePaper(withBlueprint);
              setChatModalOpen(false);
              router.push(`/paper?id=${encodeURIComponent(withBlueprint.id)}`);
            }}
          />
        </ModalDialog>

        {/* Reference Paper Auto-Fill Modal (Agent Mode) */}
        <ModalDialog
          open={refModalOpen}
          onClose={() => setRefModalOpen(false)}
          title="Auto-Fill Blueprint from Reference Paper"
          subtitle="Attach your reference paper in chat, paste the brief, and drop the returned JSON below."
          maxWidth={700}
        >
          <MobileChatGuide
            provider={activeProvider}
            promptText={refAnalysisPrompt}
            attachments={blueprint.referenceAttachments}
            pasteLabel="Paste the analysis JSON reply here"
            ctaLabel="Apply to Editable Blueprint"
            pasteError={pasteError}
            onPasteReply={(raw) => {
              const parsed = parsePastPaperAnalysisReply(raw, {
                mode: "agent",
                provider: activeProvider,
              });
              if (!parsed.ok) {
                setPasteError(parsed.error);
                return;
              }
              setPasteError("");
              applyPredictedBlueprint(parsed.analysis);
              setRefModalOpen(false);
            }}
          />
        </ModalDialog>

        {/* Drafts Switcher Modal */}
        <ModalDialog
          open={draftsModalOpen}
          onClose={() => setDraftsModalOpen(false)}
          title="Saved Drafts"
          subtitle="Switch between blueprints or start fresh."
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const fresh = createStarterBlueprint();
                setBlueprint(fresh);
                saveDraft(fresh);
                setDraftsModalOpen(false);
              }}
            >
              <Plus size={15} aria-hidden="true" /> New Blank Blueprint
            </button>
            {allDrafts.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  setBlueprint(d);
                  setStudioTab("builder");
                  setDraftsModalOpen(false);
                }}
                style={{
                  textAlign: "left",
                  padding: "12px 14px",
                  borderRadius: "var(--radius-sm)",
                  border: `1px solid ${d.id === blueprint.id ? "var(--accent)" : "var(--border)"}`,
                  background: d.id === blueprint.id ? "var(--accent-soft)" : "var(--surface)",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 600 }}>{d.examName || "Untitled Draft"}</div>
                <div className="field-hint">
                  {d.topic} · {d.sections.length} section{d.sections.length === 1 ? "" : "s"}
                </div>
              </button>
            ))}
          </div>
        </ModalDialog>
      </main>
    </>
  );
}
