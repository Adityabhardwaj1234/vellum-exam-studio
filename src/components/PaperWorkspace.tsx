"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Pause,
  Play,
  Printer,
  RotateCcw,
  Share2,
  Shield,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  DEFAULT_READER_PREFS,
  ExamPaper,
  QuestionAttempt,
  QuestionGrade,
  ReaderPrefs,
  TimeFormat,
  UserProfile,
} from "@/lib/types";
import { formatMark, formatMarkingSummary, scorePaper } from "@/lib/scoring";
import { formatQuestionLabel, formatTimer, toRoman } from "@/lib/roman";
import { getLanguageMeta, getUiStrings } from "@/lib/i18n";
import { hydrateNameToken } from "@/lib/privacy";
import {
  loadAttempt,
  loadProfile,
  loadReaderPrefs,
  saveAttempt,
  savePaper,
  saveReaderPrefs,
} from "@/lib/storage";
import { buildCheckingPrompt, parseCheckingReply } from "@/lib/promptBuilder";
import { checkSubjectiveWithApi } from "@/lib/aiClient";
import { GeneratorBadge } from "./GeneratorBadge";
import { QuestionRenderer } from "./QuestionRenderer";
import { MathText } from "./MathText";
import { ShareModal } from "./ShareModal";
import { ModalDialog } from "./ModalDialog";
import { MobileChatGuide } from "./MobileChatGuide";

interface PaperWorkspaceProps {
  initialPaper: ExamPaper;
  isSharedPreview?: boolean;
}

type ViewTab = "attempt" | "print" | "results";

export function PaperWorkspace({ initialPaper, isSharedPreview = false }: PaperWorkspaceProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [prefs, setPrefs] = useState<ReaderPrefs>(DEFAULT_READER_PREFS);
  const [answers, setAnswers] = useState<Record<string, QuestionAttempt>>({});
  const [manualGrades, setManualGrades] = useState<Record<string, QuestionGrade>>({});
  const [submitted, setSubmitted] = useState(false);
  const [tab, setTab] = useState<ViewTab>("attempt");
  const [showKey, setShowKey] = useState(false);
  const [showRawToken, setShowRawToken] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [checkModalOpen, setCheckModalOpen] = useState(false);
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [savedNotice, setSavedNotice] = useState("");
  const [integrityToast, setIntegrityToast] = useState("");
  const [shielded, setShielded] = useState(false);
  const [focusSwitches, setFocusSwitches] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeSecId, setActiveSecId] = useState<string>(initialPaper.sections[0]?.id ?? "");
  const [sectionElapsed, setSectionElapsed] = useState<Record<string, number>>({});
  const [focusIndex, setFocusIndex] = useState(0);
  const [retryMissedIds, setRetryMissedIds] = useState<string[] | null>(null);

  const paperLang = initialPaper.language ?? "en";
  const paperMeta = getLanguageMeta(paperLang);
  const pt = getUiStrings(paperLang).paper;

  useEffect(() => {
    const t = window.setTimeout(() => {
      const p = loadProfile();
      setProfile(p);
      setPrefs(loadReaderPrefs());
      const prev = loadAttempt(initialPaper.id);
      if (prev) {
        setAnswers(prev.answers ?? {});
        setElapsedSeconds(prev.elapsedSeconds ?? 0);
        setSectionElapsed(prev.sectionElapsed ?? {});
        setFocusSwitches(prev.focusSwitches ?? 0);
        if (prev.submittedAt) setSubmitted(true);
        if (prev.grades) {
          const kept: Record<string, QuestionGrade> = {};
          for (const [k, g] of Object.entries(prev.grades)) {
            if (g.checkedBy === "ai" || g.checkedBy === "human") kept[k] = g;
          }
          setManualGrades(kept);
        }
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [initialPaper.id]);

  // Dual timer: total paper countdown + active section countdown
  useEffect(() => {
    if (!timerRunning || submitted) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
      if (activeSecId) {
        setSectionElapsed((prev) => ({ ...prev, [activeSecId]: (prev[activeSecId] ?? 0) + 1 }));
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, submitted, activeSecId]);

  const protectionActive =
    tab === "attempt" &&
    !submitted &&
    (prefs.securityEnabled && (initialPaper.security?.preventSelection ?? true));

  const blurShieldActive =
    tab === "attempt" &&
    !submitted &&
    (prefs.securityEnabled && (initialPaper.security?.shieldOnBlur ?? true));

  // Browser-level anti-copy / anti-screenshot deterrence
  useEffect(() => {
    if (!protectionActive && !blurShieldActive) return;

    const flashNotice = (msg: string) => {
      setIntegrityToast(msg);
      window.setTimeout(() => setIntegrityToast(""), 2400);
    };

    const onVisibility = () => {
      if (blurShieldActive && document.hidden) {
        setShielded(true);
        setFocusSwitches((c) => c + 1);
      }
    };
    const onBlur = () => {
      if (blurShieldActive) {
        setShielded(true);
        setFocusSwitches((c) => c + 1);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen") {
        setShielded(true);
        flashNotice("Screenshot attempt detected — paper shielded.");
        window.setTimeout(() => setShielded(false), 1800);
        return;
      }
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && (e.key.toLowerCase() === "s" || e.key === "3" || e.key === "4" || e.key === "5")) {
        setShielded(true);
        flashNotice("Capture shortcut detected — paper shielded.");
        window.setTimeout(() => setShielded(false), 1800);
      }
      if (protectionActive && mod && ["c", "x"].includes(e.key.toLowerCase())) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
          flashNotice("Text copying is locked during this exam attempt.");
        }
      }
      if (initialPaper.security?.blockPrintShortcut && mod && e.key.toLowerCase() === "p") {
        e.preventDefault();
        flashNotice("Printing is paused during a locked attempt.");
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [protectionActive, blurShieldActive, initialPaper.security?.blockPrintShortcut]);

  useEffect(() => {
    if (!profile) return;
    const summary = submitted ? scorePaper(initialPaper, answers, manualGrades) : null;
    saveAttempt({
      paperId: initialPaper.id,
      answers,
      grades: summary?.grades,
      submittedAt: submitted ? Date.now() : undefined,
      elapsedSeconds,
      sectionElapsed,
      focusSwitches,
      totalAwarded: summary?.totalAwarded,
      totalMax: summary?.totalMax,
    });
  }, [answers, submitted, manualGrades, initialPaper, profile, elapsedSeconds, sectionElapsed, focusSwitches]);

  const updatePrefs = (patch: Partial<ReaderPrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    saveReaderPrefs(next);
  };

  const localName = profile?.firstName || "";
  const maybeHydrate = (text?: string) =>
    showRawToken ? text ?? "" : hydrateNameToken(text, localName);

  const scoreSummary = useMemo(
    () => scorePaper(initialPaper, answers, manualGrades),
    [initialPaper, answers, manualGrades]
  );

  const visibleSections = useMemo(() => {
    if (!retryMissedIds) return initialPaper.sections;
    return initialPaper.sections
      .map((s) => ({
        ...s,
        questions: s.questions.filter((q) => retryMissedIds.includes(q.id)),
      }))
      .filter((s) => s.questions.length > 0);
  }, [initialPaper.sections, retryMissedIds]);

  const flatQuestions = useMemo(
    () =>
      visibleSections.flatMap((section) =>
        section.questions.map((question) => ({ section, question }))
      ),
    [visibleSections]
  );

  const pendingQuestions = useMemo(() => {
    const list: Array<{
      section: ExamPaper["sections"][number];
      question: ExamPaper["sections"][number]["questions"][number];
      attempt?: QuestionAttempt;
      hasImage: boolean;
    }> = [];
    for (const sec of initialPaper.sections) {
      for (const q of sec.questions) {
        const g = scoreSummary.grades[q.id];
        if (g?.status === "pending_ai" || q.type === "proof" || q.type === "long" || q.type === "short") {
          list.push({
            section: sec,
            question: q,
            attempt: answers[q.id],
            hasImage: Boolean(answers[q.id]?.solutionImageId),
          });
        }
      }
    }
    return list;
  }, [initialPaper, scoreSummary.grades, answers]);

  const checkingPrompt = useMemo(
    () =>
      pendingQuestions.length > 0
        ? buildCheckingPrompt(initialPaper, pendingQuestions, localName)
        : "",
    [initialPaper, pendingQuestions, localName]
  );

  const activeTimeFmt = initialPaper.timeFormat ?? prefs.timeFormat;
  const remainingSeconds = Math.max(0, initialPaper.durationMinutes * 60 - elapsedSeconds);
  const currentSec = initialPaper.sections.find((s) => s.id === activeSecId) ?? initialPaper.sections[0];
  const secLimitSeconds = currentSec?.timeLimitMinutes ? currentSec.timeLimitMinutes * 60 : null;
  const secRemaining = secLimitSeconds !== null ? Math.max(0, secLimitSeconds - (sectionElapsed[currentSec.id] ?? 0)) : null;

  const sheetSurface =
    prefs.surfaceTone === "crisp"
      ? "var(--surface)"
      : prefs.surfaceTone === "slate"
      ? "var(--bg-subtle)"
      : "var(--paper)";

  const handleSubmitPaper = () => {
    setTimerRunning(false);
    setShielded(false);
    setSubmitted(true);
    setTab("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleResetAttempt = () => {
    setAnswers({});
    setManualGrades({});
    setSubmitted(false);
    setRetryMissedIds(null);
    setFocusIndex(0);
    setElapsedSeconds(0);
    setSectionElapsed({});
    setFocusSwitches(0);
    setShielded(false);
    setTimerRunning(false);
    setTab("attempt");
  };

  const handleRetryMissed = () => {
    const missed = Object.values(scoreSummary.grades)
      .filter((g) => g.status === "incorrect" || g.status === "partial" || g.status === "skipped")
      .map((g) => g.questionId);
    if (missed.length === 0) return;
    setRetryMissedIds(missed);
    setSubmitted(false);
    setFocusIndex(0);
    setTab("attempt");
  };

  const applyAiGradeList = (
    grades: Array<{ questionId: string; awarded: number; feedback: string }>
  ) => {
    const next = { ...manualGrades };
    for (const item of grades) {
      let max = 1;
      for (const s of initialPaper.sections) {
        const matchQ = s.questions.find((q) => q.id === item.questionId);
        if (matchQ) {
          max = matchQ.markingOverride?.correct ?? s.marking.correct;
          break;
        }
      }
      next[item.questionId] = {
        questionId: item.questionId,
        status: "checked_ai",
        awarded: item.awarded,
        maxMarks: max,
        feedback: item.feedback,
        checkedBy: "ai",
      };
    }
    setManualGrades(next);
  };

  const handleHumanGrade = (questionId: string, maxMarks: number, awarded: number, feedback: string) => {
    setManualGrades((prev) => ({
      ...prev,
      [questionId]: {
        questionId,
        status: "checked_human",
        awarded,
        maxMarks,
        feedback,
        checkedBy: "human",
      },
    }));
  };

  const handleApiCheck = async () => {
    if (!profile) return;
    const provider = profile.provider;
    const key = profile.apiKeys[provider];
    const model = profile.selectedModels[provider];
    if (profile.mode !== "api" || !key || !model) {
      setCheckModalOpen(true);
      return;
    }
    setCheckBusy(true);
    setCheckError("");
    const res = await checkSubjectiveWithApi({
      paper: initialPaper,
      answers,
      questionIds: pendingQuestions.map((p) => p.question.id),
      provider,
      apiKey: key,
      model,
      localFirstName: localName,
    });
    setCheckBusy(false);
    if (res.ok) {
      applyAiGradeList(res.grades);
    } else {
      setCheckError(res.error);
    }
  };

  const totalQuestions = initialPaper.sections.reduce((sum, s) => sum + s.questions.length, 0);
  const currentFocus = flatQuestions[Math.min(focusIndex, Math.max(0, flatQuestions.length - 1))];
  const missedCount =
    scoreSummary.counts.incorrect + scoreSummary.counts.partial + scoreSummary.counts.skipped;

  return (
    <div
      dir={paperMeta.dir}
      lang={paperLang}
      className={`container ${protectionActive ? "exam-protected" : ""}`}
      style={{ paddingBlock: "28px 88px", position: "relative" }}
      onCopy={(e) => {
        if (protectionActive) {
          const tag = (e.target as HTMLElement | null)?.tagName;
          if (tag !== "INPUT" && tag !== "TEXTAREA") {
            e.preventDefault();
            setIntegrityToast("Text copying is locked during this exam attempt.");
            window.setTimeout(() => setIntegrityToast(""), 2000);
          }
        }
      }}
      onContextMenu={(e) => {
        if (protectionActive) {
          const tag = (e.target as HTMLElement | null)?.tagName;
          if (tag !== "INPUT" && tag !== "TEXTAREA") {
            e.preventDefault();
            setIntegrityToast("Context menu paused during protected attempt.");
            window.setTimeout(() => setIntegrityToast(""), 2000);
          }
        }
      }}
    >
      {/* Subtle diagonal session watermark when integrity is active */}
      {protectionActive && (initialPaper.security?.watermark ?? true) ? (
        <div
          aria-hidden="true"
          className="no-print"
          style={{
            position: "fixed",
            inset: 0,
            pointerEvents: "none",
            zIndex: 5,
            overflow: "hidden",
            opacity: 0.045,
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "60px",
            transform: "rotate(-24deg) scale(1.25)",
          }}
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <span key={i} className="mono" style={{ fontSize: "0.9rem", fontWeight: 700, whiteSpace: "nowrap" }}>
              {localName || "Protected Exam"} · {initialPaper.examName.slice(0, 22)}
            </span>
          ))}
        </div>
      ) : null}

      {/* Floating integrity toast */}
      {integrityToast ? (
        <div
          role="status"
          className="no-print"
          style={{
            position: "fixed",
            top: "78px",
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 90,
            padding: "10px 18px",
            borderRadius: "var(--radius-pill)",
            background: "var(--ink)",
            color: "var(--bg)",
            fontSize: "0.85rem",
            fontWeight: 580,
            boxShadow: "var(--shadow-lg)",
          }}
        >
          {integrityToast}
        </div>
      ) : null}

      {/* Privacy / Blur Shield Curtain on tab switch or screenshot chord */}
      {shielded ? (
        <div
          className="no-print"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 80,
            display: "grid",
            placeItems: "center",
            background: "rgba(9, 9, 11, 0.55)",
            backdropFilter: "blur(18px)",
            padding: "24px",
          }}
        >
          <div className="surface-card" style={{ padding: "28px", textAlign: "center", maxWidth: "420px", display: "flex", flexDirection: "column", gap: "12px", alignItems: "center" }}>
            <ShieldAlert size={28} color="var(--warning)" aria-hidden="true" />
            <h2 style={{ fontSize: "1.25rem", fontWeight: 670 }}>Exam Shielded</h2>
            <p className="field-hint">
              Tab focus shifted or a screen-capture shortcut was pressed. Content blurs automatically during protected attempts.
            </p>
            <button type="button" className="btn btn-primary" onClick={() => setShielded(false)}>
              Resume Exam
            </button>
          </div>
        </div>
      ) : null}

      <div className={shielded ? "exam-shielded" : undefined} style={{ position: "relative", zIndex: 6 }}>
        {/* Top Action Bar */}
        <div
          className="no-print"
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px" }}>
            {initialPaper.authorType === "human" ? (
              <span className="chip chip-accent">{pt.humanAuthored}</span>
            ) : (
              <GeneratorBadge generatedBy={initialPaper.generatedBy} prefix={`${pt.aiGenerated} ·`} />
            )}
            <span className="chip">{pt.paperLangPill}: {paperMeta.nativeName}</span>
            {protectionActive ? (
              <span className="chip chip-success">
                <Shield size={12} aria-hidden="true" /> {pt.protectedBadge}
              </span>
            ) : null}
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowRawToken((v) => !v)}
            >
              {showRawToken ? <Eye size={14} /> : <EyeOff size={14} />}
              <span>{showRawToken ? "Show local name" : "Inspect <name>"}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCustomizeOpen(true)}
            >
              <SlidersHorizontal size={14} aria-hidden="true" /> {pt.customizeView}
            </button>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
            {isSharedPreview ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  savePaper(initialPaper);
                  setSavedNotice("Saved!");
                  setTimeout(() => setSavedNotice(""), 2400);
                }}
              >
                <BookmarkPlus size={14} aria-hidden="true" />
                {savedNotice || "Save to Library"}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setTab("print");
                setTimeout(() => window.print(), 180);
              }}
            >
              <Printer size={14} aria-hidden="true" /> {pt.printPdf}
            </button>
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={14} aria-hidden="true" /> {pt.share}
            </button>
          </div>
        </div>

        {/* Editorial Header Sheet */}
        <div
          className="surface-card"
          style={{
            padding: "clamp(20px, 4vw, 34px)",
            background: sheetSurface,
            marginBottom: "22px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" }}>
            <div style={{ minWidth: 0, flex: "1 1 300px" }}>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                <span className="eyebrow">{initialPaper.topic}</span>
                {retryMissedIds ? (
                  <span className="chip chip-warning">Retry Missed ({retryMissedIds.length})</span>
                ) : null}
                {initialPaper.origin === "past_paper_converted" ? (
                  <span className="chip chip-accent">Converted Past Paper</span>
                ) : null}
              </div>
              <h1
                className={prefs.fontFamily === "sans" ? undefined : "paper-serif"}
                style={{ fontSize: "clamp(1.75rem, 3.8vw, 2.5rem)", fontWeight: 600, marginTop: "6px" }}
              >
                {initialPaper.examName}
              </h1>
              {initialPaper.greetingNote ? (
                <p style={{ marginTop: "10px", color: "var(--ink-2)", maxWidth: "68ch", fontSize: "0.96rem" }}>
                  <MathText text={maybeHydrate(initialPaper.greetingNote)} />
                </p>
              ) : null}
            </div>

            <div className="no-print" style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "8px" }}>
              {prefs.showTimer ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "flex-end" }}>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "8px 14px",
                      borderRadius: "var(--radius-pill)",
                      border: "1px solid var(--border-strong)",
                      background: "var(--surface)",
                    }}
                  >
                    <Clock size={15} color={remainingSeconds < 300 ? "var(--danger)" : "var(--ink-2)"} aria-hidden="true" />
                    <span className="mono" style={{ fontWeight: 650, fontSize: "0.95rem" }}>
                      {formatTimer(remainingSeconds, activeTimeFmt)}
                    </span>
                    {!submitted ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setTimerRunning((v) => !v)}
                        aria-label={timerRunning ? "Pause timer" : "Start timer"}
                        style={{ minBlockSize: "26px", padding: "0 6px" }}
                      >
                        {timerRunning ? <Pause size={13} /> : <Play size={13} />}
                      </button>
                    ) : null}
                  </div>
                  {secRemaining !== null && currentSec ? (
                    <span className={`chip mono ${secRemaining < 60 ? "chip-danger" : "chip-accent"}`}>
                      Sec: {formatTimer(secRemaining, activeTimeFmt)}
                    </span>
                  ) : null}
                </div>
              ) : null}
              <span className="field-hint mono">
                {totalQuestions} Questions · Max {scoreSummary.totalMax} marks · {initialPaper.difficultyLabel}
                {focusSwitches > 0 ? ` · ${focusSwitches} focus shift${focusSwitches === 1 ? "" : "s"}` : ""}
              </span>
            </div>
          </div>

          {initialPaper.generalInstructions.length > 0 ? (
            <ul
              style={{
                marginTop: "18px",
                paddingTop: "14px",
                borderTop: "1px solid var(--border)",
                paddingInlineStart: "20px",
                color: "var(--ink-2)",
                fontSize: "0.88rem",
                display: "flex",
                flexDirection: "column",
                gap: "4px",
              }}
            >
              {initialPaper.generalInstructions.map((line, i) => (
                <li key={i}><MathText text={maybeHydrate(line)} /></li>
              ))}
            </ul>
          ) : null}
        </div>

        {/* Mode Switcher Bar */}
        <div
          className="no-print"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "20px",
          }}
        >
          <div
            role="tablist"
            aria-label="Paper view"
            style={{
              display: "inline-flex",
              padding: "4px",
              borderRadius: "var(--radius-pill)",
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              gap: "4px",
              flexWrap: "wrap",
            }}
          >
            {(
              [
                { id: "attempt", label: prefs.layoutMode === "focus" ? pt.focusMode : pt.interactiveAttempt },
                {
                  id: "results",
                  label: submitted ? `${pt.scoreAndGrade} (${scoreSummary.totalAwarded}/${scoreSummary.totalMax})` : pt.scoreAndGrade,
                },
                { id: "print", label: pt.bookletPrint },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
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

          <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.86rem", cursor: "pointer" }}>
            <input type="checkbox" checked={showKey} onChange={(e) => setShowKey(e.target.checked)} />
            <span>{pt.showKeys}</span>
          </label>
        </div>

        {/* Results Dashboard */}
        {tab === "results" ? (
          <div className="surface-card" style={{ padding: "24px", marginBottom: "24px", display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "16px" }}>
              <div>
                <span className="eyebrow">Hybrid Human &amp; AI Grading</span>
                <h2 className="mono" style={{ fontSize: "clamp(1.8rem, 4vw, 2.4rem)", marginTop: "4px" }}>
                  {scoreSummary.totalAwarded}{" "}
                  <span style={{ color: "var(--ink-3)", fontSize: "0.6em" }}>
                    / {scoreSummary.totalMax} {pt.marksLabel} ({scoreSummary.percentage}%)
                  </span>
                </h2>
              </div>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {pendingQuestions.length > 0 ? (
                  profile?.mode === "api" && profile.apiKeys[profile.provider] ? (
                    <button type="button" className="btn btn-accent" disabled={checkBusy} onClick={() => void handleApiCheck()}>
                      <Sparkles size={15} aria-hidden="true" />
                      {checkBusy ? "Checking…" : `${pt.aiCheckApi} (${pendingQuestions.length})`}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-accent" onClick={() => setCheckModalOpen(true)}>
                      <Sparkles size={15} aria-hidden="true" />
                      {pt.aiCheckChat} ({pendingQuestions.length})
                    </button>
                  )
                ) : null}
                {missedCount > 0 ? (
                  <button type="button" className="btn btn-secondary" onClick={handleRetryMissed}>
                    {pt.retryMissed} ({missedCount})
                  </button>
                ) : null}
                <button type="button" className="btn btn-ghost" onClick={handleResetAttempt}>
                  <RotateCcw size={14} aria-hidden="true" /> {pt.resetAll}
                </button>
              </div>
            </div>

            {checkError ? (
              <p role="alert" style={{ color: "var(--danger)", fontSize: "0.86rem" }}>{checkError}</p>
            ) : null}

            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              <span className="chip chip-success mono">{scoreSummary.counts.correct} {pt.correct}</span>
              <span className="chip chip-danger mono">{scoreSummary.counts.incorrect} {pt.incorrect}</span>
              {scoreSummary.counts.partial > 0 ? (
                <span className="chip chip-warning mono">{scoreSummary.counts.partial} {pt.partial}</span>
              ) : null}
              <span className="chip mono">{scoreSummary.counts.skipped} {pt.skipped}</span>
              {scoreSummary.confidenceStats.sureTotal > 0 ? (
                <span className="chip chip-accent mono">
                  Sure accuracy: {scoreSummary.confidenceStats.sureCorrect}/{scoreSummary.confidenceStats.sureTotal}
                </span>
              ) : null}
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid var(--border-strong)", textAlign: "left" }}>
                    <th style={{ padding: "8px 6px" }}>{pt.sectionCol}</th>
                    <th style={{ padding: "8px 6px" }}>{pt.awardedCol}</th>
                    <th style={{ padding: "8px 6px" }}>{pt.maxCol}</th>
                    <th style={{ padding: "8px 6px" }}>{pt.ruleCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {scoreSummary.sectionBreakdown.map((row) => (
                    <tr key={row.sectionId} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td style={{ padding: "10px 6px", fontWeight: 540 }}>{row.title}</td>
                      <td className="mono" style={{ padding: "10px 6px" }}>{formatMark(row.awarded)}</td>
                      <td className="mono" style={{ padding: "10px 6px" }}>{row.max}</td>
                      <td className="field-hint mono" style={{ padding: "10px 6px", fontSize: "0.78rem" }}>
                        {row.ruleNote ?? "Linear sum"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* Booklet Print View */}
        {tab === "print" ? (
          <div className="surface-card" style={{ background: sheetSurface, padding: "clamp(24px, 5vw, 52px)", display: "flex", flexDirection: "column", gap: "32px" }}>
            {initialPaper.sections.map((section) => (
              <section key={section.id} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
                <div style={{ borderBottom: "1.5px solid var(--ink)", paddingBottom: "8px", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px" }}>
                  <div>
                    <h2 className="paper-serif" style={{ fontSize: "1.32rem" }}>{section.title}</h2>
                    {section.questionType === "msq" ? (
                      <p style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--accent)", marginTop: "2px" }}>
                        {pt.msqHeading}
                      </p>
                    ) : null}
                    {section.instructions ? <p className="field-hint"><MathText text={maybeHydrate(section.instructions)} /></p> : null}
                  </div>
                  <span className="mono" style={{ fontSize: "0.82rem", fontWeight: 600 }}>
                    {section.timeLimitMinutes ? `${section.timeLimitMinutes} min · ` : ""}
                    {formatMarkingSummary(section.marking)}
                  </span>
                </div>

                {section.questions.map((q) => (
                  <div key={q.id} style={{ breakInside: "avoid", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div className="paper-serif" style={{ fontSize: "1.03rem", lineHeight: 1.55 }}>
                      <strong className="mono" style={{ marginRight: "8px" }}>
                        {formatQuestionLabel(q.number, section.numberingStyle ?? "arabic")}.
                      </strong>
                      <MathText text={maybeHydrate(q.prompt)} />
                    </div>
                    {q.subParts && q.subParts.length > 0 ? (
                      <div style={{ paddingInlineStart: "24px", display: "flex", flexDirection: "column", gap: "6px" }}>
                        {q.subParts.map((sp, i) => (
                          <div key={sp.id} className="paper-serif">
                            <strong className="mono" style={{ marginRight: "6px" }}>{sp.label || `(${toRoman(i + 1, true)})`}</strong>
                            <MathText text={maybeHydrate(sp.prompt)} />{" "}
                            {sp.marks !== undefined ? <span className="mono" style={{ fontSize: "0.8rem" }}>[{sp.marks}m]</span> : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {q.options ? (
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "6px", paddingInlineStart: "24px", fontSize: "0.94rem" }}>
                        {q.options.map((opt) => (
                          <div key={opt}><MathText text={maybeHydrate(opt)} /></div>
                        ))}
                      </div>
                    ) : null}
                    {q.type === "box_answer" ? (
                      <div style={{ marginInlineStart: "24px", width: "160px", height: "38px", border: "1.5px solid var(--ink)", borderRadius: "4px" }} />
                    ) : null}
                    {q.type === "proof" || q.type === "long" ? (
                      <div style={{ marginInlineStart: "24px", height: "110px", border: "1px dashed var(--border-strong)", borderRadius: "6px", padding: "8px", fontSize: "0.75rem", color: "var(--ink-3)" }}>
                        Workspace / diagram box
                      </div>
                    ) : null}
                    {showKey && q.solutionSteps ? (
                      <div style={{ marginInlineStart: "24px", fontSize: "0.84rem", color: "var(--ink-2)", borderLeft: "2px solid var(--accent)", paddingLeft: "10px" }}>
                        <strong>{pt.answerKey}:</strong> <MathText text={maybeHydrate(q.solutionSteps)} />
                      </div>
                    ) : null}
                  </div>
                ))}
              </section>
            ))}
          </div>
        ) : prefs.layoutMode === "focus" && tab === "attempt" && currentFocus ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
              <span className="chip mono">
                {focusIndex + 1} / {flatQuestions.length} · {currentFocus.section.title}
              </span>
              <span className="chip chip-accent mono">
                {formatMarkingSummary(currentFocus.question.markingOverride ?? currentFocus.section.marking)}
              </span>
            </div>
            <QuestionRenderer
              question={currentFocus.question}
              marking={currentFocus.section.marking}
              numberingStyle={currentFocus.section.numberingStyle}
              sectionAllowUpload={Boolean(currentFocus.section.allowSolutionUpload)}
              attempt={answers[currentFocus.question.id] ?? { questionId: currentFocus.question.id }}
              onChange={(next) => {
                setActiveSecId(currentFocus.section.id);
                setAnswers((prev) => ({ ...prev, [currentFocus.question.id]: next }));
              }}
              grade={submitted ? scoreSummary.grades[currentFocus.question.id] : undefined}
              onHumanGrade={(awarded, fb) =>
                handleHumanGrade(
                  currentFocus.question.id,
                  scoreSummary.grades[currentFocus.question.id]?.maxMarks ?? currentFocus.section.marking.correct,
                  awarded,
                  fb
                )
              }
              showKey={showKey}
              localFirstName={localName}
              showRawNameToken={showRawToken}
              readerPrefs={prefs}
              paperLanguage={paperLang}
            />
            <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={focusIndex === 0}
                onClick={() => setFocusIndex((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={15} aria-hidden="true" /> {pt.previous}
              </button>
              {focusIndex < flatQuestions.length - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const nextIdx = Math.min(flatQuestions.length - 1, focusIndex + 1);
                    setFocusIndex(nextIdx);
                    setActiveSecId(flatQuestions[nextIdx].section.id);
                  }}
                >
                  Next <ArrowRight size={15} aria-hidden="true" />
                </button>
              ) : (
                <button type="button" className="btn btn-accent" onClick={handleSubmitPaper}>
                  <CheckCircle2 size={16} aria-hidden="true" /> {pt.submitPaper}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "30px" }}>
            {visibleSections.map((section) => (
              <section
                key={section.id}
                style={{ display: "flex", flexDirection: "column", gap: "14px" }}
                onFocusCapture={() => setActiveSecId(section.id)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "12px", flexWrap: "wrap", paddingBottom: "8px", borderBottom: "1px solid var(--border-strong)" }}>
                  <div>
                    <h2 style={{ fontSize: "1.28rem", fontWeight: 650 }}>{section.title}</h2>
                    {section.questionType === "msq" ? (
                      <span className="chip chip-accent" style={{ marginTop: "6px", fontSize: "0.75rem", fontWeight: 650 }}>
                        {pt.msqHeading}
                      </span>
                    ) : null}
                    {section.instructions ? <p className="field-hint" style={{ marginTop: "4px" }}><MathText text={maybeHydrate(section.instructions)} /></p> : null}
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {section.timeLimitMinutes ? (
                      <span className="chip mono">
                        <Clock size={12} aria-hidden="true" /> {section.timeLimitMinutes} min
                      </span>
                    ) : null}
                    <span className={`chip mono ${section.marking.customFormula ? "chip-accent" : section.marking.incorrect < 0 ? "chip-danger" : ""}`}>
                      {formatMarkingSummary(section.marking)}
                    </span>
                  </div>
                </div>

                {section.questions.map((q) => (
                  <QuestionRenderer
                    key={q.id}
                    question={q}
                    marking={section.marking}
                    numberingStyle={section.numberingStyle}
                    sectionAllowUpload={Boolean(section.allowSolutionUpload)}
                    attempt={answers[q.id] ?? { questionId: q.id }}
                    onChange={(next) => setAnswers((prev) => ({ ...prev, [q.id]: next }))}
                    grade={tab === "results" || submitted ? scoreSummary.grades[q.id] : undefined}
                    onHumanGrade={(awarded, fb) =>
                      handleHumanGrade(
                        q.id,
                        scoreSummary.grades[q.id]?.maxMarks ?? section.marking.correct,
                        awarded,
                        fb
                      )
                    }
                    showKey={showKey}
                    localFirstName={localName}
                    showRawNameToken={showRawToken}
                    readerPrefs={prefs}
                    paperLanguage={paperLang}
                  />
                ))}
              </section>
            ))}

            {!submitted ? (
              <div
                className="no-print"
                style={{
                  marginTop: "8px",
                  position: "sticky",
                  bottom: "16px",
                  zIndex: 20,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "12px",
                  flexWrap: "wrap",
                  padding: "12px 18px",
                  borderRadius: "var(--radius-pill)",
                  background: "var(--surface-glass)",
                  backdropFilter: "blur(20px) saturate(180%)",
                  border: "1px solid var(--border-strong)",
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                <span className="field-hint mono" style={{ color: "var(--ink-2)" }}>
                  {pt.autoSaved}
                </span>
                <button type="button" className="btn btn-primary" onClick={handleSubmitPaper}>
                  <CheckCircle2 size={16} aria-hidden="true" /> {pt.submitPaper}
                </button>
              </div>
            ) : (
              <div className="no-print" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "10px" }}>
                <Link href="/studio" className="btn btn-secondary">
                  AI Studio
                </Link>
                <Link href="/create" className="btn btn-secondary">
                  Build Paper
                </Link>
                <button type="button" className="btn btn-primary" onClick={() => setTab("results")}>
                  {pt.viewBreakdown}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customize View Modal */}
      <ModalDialog
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
        title="Customize Paper Experience"
        subtitle="Saved locally so every paper matches how you read, time, and protect sessions."
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div className="field-group">
            <span className="field-label">Typography</span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {(
                [
                  ["serif", "Editorial Serif"],
                  ["sans", "Clean Sans"],
                  ["mono", "Technical Mono"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`btn btn-sm ${prefs.fontFamily === id ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => updatePrefs({ fontFamily: id })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Timer Display Format</span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {(
                [
                  ["mm:ss", "MM:SS"],
                  ["hh:mm:ss", "HH:MM:SS"],
                  ["compact", "Compact"],
                ] as [TimeFormat, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`btn btn-sm ${prefs.timeFormat === id ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => updatePrefs({ timeFormat: id })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Paper Surface Tone</span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {(
                [
                  ["archival", "Archival Cream"],
                  ["crisp", "Pure Paper"],
                  ["slate", "Soft Slate"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`btn btn-sm ${prefs.surfaceTone === id ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => updatePrefs({ surfaceTone: id })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Layout &amp; Spacing</span>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <button type="button" className={`btn btn-sm ${prefs.layoutMode === "sheet" ? "btn-primary" : "btn-secondary"}`} onClick={() => updatePrefs({ layoutMode: "sheet" })}>Full Sheet</button>
              <button type="button" className={`btn btn-sm ${prefs.layoutMode === "focus" ? "btn-primary" : "btn-secondary"}`} onClick={() => updatePrefs({ layoutMode: "focus" })}>Focus (1 at a Time)</button>
              {(["spacious", "balanced", "compact"] as const).map((d) => (
                <button key={d} type="button" className={`btn btn-sm ${prefs.density === d ? "btn-accent" : "btn-ghost"}`} onClick={() => updatePrefs({ density: d })} style={{ textTransform: "capitalize" }}>{d}</button>
              ))}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingTop: "6px" }}>
            <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer" }}>
              <input type="checkbox" checked={prefs.securityEnabled} onChange={(e) => updatePrefs({ securityEnabled: e.target.checked })} />
              <span>Exam integrity (anti-select, copy lock &amp; blur shield)</span>
            </label>
            <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer" }}>
              <input type="checkbox" checked={prefs.showTimer} onChange={(e) => updatePrefs({ showTimer: e.target.checked })} />
              <span>Show total &amp; section timers</span>
            </label>
            <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer" }}>
              <input type="checkbox" checked={prefs.showConfidence} onChange={(e) => updatePrefs({ showConfidence: e.target.checked })} />
              <span>Show confidence tags</span>
            </label>
            <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer" }}>
              <input type="checkbox" checked={prefs.showHints} onChange={(e) => updatePrefs({ showHints: e.target.checked })} />
              <span>Enable hint toggles</span>
            </label>
            <label style={{ display: "inline-flex", gap: "8px", alignItems: "center", cursor: "pointer" }}>
              <input type="checkbox" checked={prefs.showScratchpad} onChange={(e) => updatePrefs({ showScratchpad: e.target.checked })} />
              <span>Show rough-work scratchpad</span>
            </label>
          </div>
        </div>
      </ModalDialog>

      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} paper={initialPaper} localFirstName={localName} />

      <ModalDialog
        open={checkModalOpen}
        onClose={() => setCheckModalOpen(false)}
        title="Full-Context AI Checking via Mobile Chat"
        subtitle="Includes the full paper structure, generation blueprint, author solutions, rubrics, and Roman sub-parts."
        maxWidth={680}
      >
        <MobileChatGuide
          provider={profile?.provider ?? initialPaper.generatedBy.provider}
          promptText={checkingPrompt}
          pasteLabel="Paste the grading JSON reply here"
          ctaLabel="Apply AI Grades"
          pasteError={checkError}
          onPasteReply={(raw) => {
            const parsed = parseCheckingReply(raw);
            if (!parsed.ok) {
              setCheckError(parsed.error);
              return;
            }
            setCheckError("");
            applyAiGradeList(parsed.grades);
            setCheckModalOpen(false);
          }}
        />
      </ModalDialog>
    </div>
  );
}
