"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckSquare,
  Flag,
  Image as ImageIcon,
  Lightbulb,
  PenLine,
  Trash2,
} from "lucide-react";
import {
  ConfidenceLevel,
  ErrorTag,
  MarkingScheme,
  QuestionAttempt,
  QuestionGrade,
  QuestionItem,
  ReaderPrefs,
} from "@/lib/types";
import { QUESTION_TYPE_MAP } from "@/lib/providers";
import { formatMark } from "@/lib/scoring";
import { blobToDataUrl, compressImageFile, formatBytes } from "@/lib/media";
import { deleteBlob, loadBlob, saveBlob } from "@/lib/storage";
import { hydrateNameToken } from "@/lib/privacy";

interface QuestionRendererProps {
  question: QuestionItem;
  marking: MarkingScheme;
  sectionAllowUpload: boolean;
  attempt: QuestionAttempt;
  onChange: (next: QuestionAttempt) => void;
  grade?: QuestionGrade;
  disabled?: boolean;
  showKey?: boolean;
  localFirstName?: string;
  showRawNameToken?: boolean;
  readerPrefs?: ReaderPrefs;
}

const CONFIDENCE_OPTIONS: Array<{ id: ConfidenceLevel; label: string }> = [
  { id: "sure", label: "Sure" },
  { id: "unsure", label: "50-50" },
  { id: "guess", label: "Guess" },
];

const ERROR_TAGS: Array<{ id: ErrorTag; label: string }> = [
  { id: "concept", label: "Concept gap" },
  { id: "careless", label: "Careless slip" },
  { id: "calculation", label: "Calculation" },
  { id: "time", label: "Time pressure" },
];

export function QuestionRenderer({
  question,
  marking,
  sectionAllowUpload,
  attempt,
  onChange,
  grade,
  disabled = false,
  showKey = false,
  localFirstName,
  showRawNameToken = false,
  readerPrefs,
}: QuestionRendererProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [scratchOpen, setScratchOpen] = useState(Boolean(attempt.scratchpad));

  useEffect(() => {
    let active = true;
    const id = attempt.solutionImageId;
    if (id) {
      loadBlob(id).then(async (blob) => {
        if (!active || !blob) return;
        const url = await blobToDataUrl(blob);
        if (active) setPreviewUrl(url);
      });
    } else {
      const t = window.setTimeout(() => {
        if (active) setPreviewUrl("");
      }, 0);
      return () => {
        active = false;
        window.clearTimeout(t);
      };
    }
    return () => {
      active = false;
    };
  }, [attempt.solutionImageId]);

  const maybeHydrate = (text?: string) =>
    showRawNameToken ? text ?? "" : hydrateNameToken(text, localFirstName);

  const allowUpload =
    question.allowSolutionUpload ?? sectionAllowUpload ?? question.type === "proof";

  const criteria = question.rubricCriteria ?? marking.rubricCriteria ?? [];
  const fontClass =
    readerPrefs?.fontFamily === "sans"
      ? undefined
      : readerPrefs?.fontFamily === "mono"
      ? "mono"
      : "paper-serif";

  const pad =
    readerPrefs?.density === "spacious"
      ? "26px"
      : readerPrefs?.density === "compact"
      ? "15px"
      : "20px";

  const showHints = readerPrefs?.showHints ?? true;
  const showConfidence = readerPrefs?.showConfidence ?? true;
  const showScratchpad = readerPrefs?.showScratchpad ?? false;

  const handleUploadImage = async (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/")) {
      setUploadNote("Please pick an image photo of your handwritten proof or diagram.");
      return;
    }
    setUploading(true);
    setUploadNote("");
    try {
      const compressed = await compressImageFile(file, "balanced");
      const id = `sol_${question.id}_${Date.now().toString(36)}`;
      const ok = await saveBlob(id, compressed.blob);
      if (!ok) {
        setUploadNote("Could not save image in browser storage.");
        return;
      }
      if (attempt.solutionImageId) await deleteBlob(attempt.solutionImageId);
      onChange({
        ...attempt,
        solutionImageId: id,
        solutionImageName: file.name,
      });
      setUploadNote(
        `Saved ${formatBytes(compressed.sizeStored)}` +
          (compressed.sizeOriginal > compressed.sizeStored
            ? ` (from ${formatBytes(compressed.sizeOriginal)})`
            : "")
      );
    } catch {
      setUploadNote("Could not read image.");
    } finally {
      setUploading(false);
    }
  };

  const renderFillBlankPrompt = () => {
    const parts = maybeHydrate(question.prompt).split(/___+/);
    const blanksNeeded = Math.max(parts.length - 1, question.blanksCount ?? 1);
    const current = attempt.blankAnswers ?? Array(blanksNeeded).fill("");

    return (
      <div className={fontClass} style={{ fontSize: "1.06rem", lineHeight: 1.8, color: "var(--ink)" }}>
        {parts.map((part, idx) => (
          <React.Fragment key={idx}>
            <span>{part}</span>
            {idx < parts.length - 1 ? (
              <input
                type="text"
                disabled={disabled}
                aria-label={`Blank ${idx + 1} for question ${question.number}`}
                value={current[idx] ?? ""}
                onChange={(e) => {
                  const next = Array.from({ length: blanksNeeded }, (_, k) =>
                    k === idx ? e.target.value : current[k] ?? ""
                  );
                  onChange({ ...attempt, blankAnswers: next });
                }}
                placeholder={`Blank ${idx + 1}`}
                style={{
                  display: "inline-block",
                  inlineSize: "clamp(120px, 24vw, 190px)",
                  minBlockSize: "34px",
                  padding: "3px 10px",
                  marginInline: "6px",
                  borderWidth: "1.5px",
                  borderRadius: "8px",
                  fontFamily: "var(--font-sans)",
                  fontSize: "0.92rem",
                  verticalAlign: "baseline",
                }}
              />
            ) : null}
          </React.Fragment>
        ))}
      </div>
    );
  };

  const statusChip = grade ? (
    <span
      className={`chip mono ${
        grade.status === "correct" || grade.status === "checked_ai"
          ? "chip-success"
          : grade.status === "incorrect"
          ? marking.incorrect > 0
            ? "chip-warning"
            : "chip-danger"
          : grade.status === "partial"
          ? "chip-warning"
          : grade.status === "pending_ai"
          ? "chip-accent"
          : ""
      }`}
    >
      {grade.status === "pending_ai"
        ? `Check pending · /${grade.maxMarks}`
        : `${formatMark(grade.awarded)} / ${grade.maxMarks}`}
    </span>
  ) : null;

  return (
    <article
      id={`question-${question.id}`}
      style={{
        padding: pad,
        borderRadius: "var(--radius-md)",
        border: `1px solid ${attempt.flagged ? "var(--warning)" : "var(--border)"}`,
        background: "var(--surface)",
        display: "flex",
        flexDirection: "column",
        gap: readerPrefs?.density === "compact" ? "10px" : "14px",
        breakInside: "avoid",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <span className="mono" style={{ fontWeight: 700, fontSize: "0.88rem" }}>
            Q{question.number}
          </span>
          <span className="chip">{QUESTION_TYPE_MAP[question.type].shortLabel}</span>
          {question.chapterTag ? <span className="chip">{question.chapterTag}</span> : null}
          {question.difficulty ? (
            <span className="field-hint" style={{ textTransform: "capitalize" }}>
              {question.difficulty}
            </span>
          ) : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
          {statusChip}
          {showHints && question.hint ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-expanded={hintOpen}
              onClick={() => setHintOpen((v) => !v)}
              style={{ padding: "0 10px", minBlockSize: "32px", color: hintOpen ? "var(--accent)" : "var(--ink-3)" }}
            >
              <Lightbulb size={14} aria-hidden="true" />
              <span style={{ fontSize: "0.78rem" }}>Hint</span>
            </button>
          ) : null}
          {showScratchpad ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-expanded={scratchOpen}
              onClick={() => setScratchOpen((v) => !v)}
              style={{ padding: "0 10px", minBlockSize: "32px", color: scratchOpen ? "var(--accent)" : "var(--ink-3)" }}
            >
              <PenLine size={14} aria-hidden="true" />
              <span style={{ fontSize: "0.78rem" }}>Scratchpad</span>
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-pressed={Boolean(attempt.flagged)}
            aria-label={attempt.flagged ? "Unflag question" : "Flag question for review"}
            onClick={() => onChange({ ...attempt, flagged: !attempt.flagged })}
            style={{
              padding: "0 10px",
              minBlockSize: "32px",
              color: attempt.flagged ? "var(--warning)" : "var(--ink-3)",
            }}
          >
            <Flag size={14} aria-hidden="true" />
            <span style={{ fontSize: "0.78rem" }}>{attempt.flagged ? "Flagged" : "Flag"}</span>
          </button>
        </div>
      </div>

      {/* Prompt */}
      {question.type === "fill_blank" ? (
        renderFillBlankPrompt()
      ) : (
        <p className={fontClass} style={{ fontSize: "1.06rem", lineHeight: 1.56, color: "var(--ink)" }}>
          {maybeHydrate(question.prompt)}
        </p>
      )}

      {hintOpen && question.hint ? (
        <div
          style={{
            padding: "10px 13px",
            borderRadius: "var(--radius-sm)",
            background: "var(--accent-soft)",
            fontSize: "0.86rem",
            color: "var(--ink)",
          }}
        >
          <strong>Hint:</strong> {maybeHydrate(question.hint)}
        </div>
      ) : null}

      {question.diagramNote ? (
        <p className="field-hint" style={{ fontStyle: "italic" }}>
          Diagram cue: {maybeHydrate(question.diagramNote)}
        </p>
      ) : null}

      {/* Answer Controls */}
      {question.type === "mcq" && question.options ? (
        <fieldset style={{ border: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
          <legend className="visually-hidden">Options for question {question.number}</legend>
          {question.options.map((opt) => {
            const selected = attempt.selectedOption === opt;
            return (
              <label
                key={opt}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  padding: "11px 14px",
                  borderRadius: "var(--radius-sm)",
                  border: `1.5px solid ${selected ? "var(--accent)" : "var(--border)"}`,
                  background: selected ? "var(--accent-soft)" : "var(--bg)",
                  cursor: disabled ? "default" : "pointer",
                  fontSize: "0.94rem",
                }}
              >
                <input
                  type="radio"
                  name={`q-${question.id}`}
                  checked={selected}
                  disabled={disabled}
                  onChange={() => onChange({ ...attempt, selectedOption: opt })}
                  style={{ marginTop: "3px" }}
                />
                <span>{maybeHydrate(opt)}</span>
              </label>
            );
          })}
        </fieldset>
      ) : null}

      {question.type === "msq" && question.options ? (
        <fieldset style={{ border: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
          <legend className="visually-hidden">Select all that apply for question {question.number}</legend>
          <span className="field-hint">Select one or more options.</span>
          {question.options.map((opt) => {
            const chosen = attempt.selectedOptions ?? [];
            const checked = chosen.includes(opt);
            return (
              <label
                key={opt}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  padding: "11px 14px",
                  borderRadius: "var(--radius-sm)",
                  border: `1.5px solid ${checked ? "var(--accent)" : "var(--border)"}`,
                  background: checked ? "var(--accent-soft)" : "var(--bg)",
                  cursor: disabled ? "default" : "pointer",
                  fontSize: "0.94rem",
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => {
                    const next = checked
                      ? chosen.filter((item) => item !== opt)
                      : [...chosen, opt];
                    onChange({ ...attempt, selectedOptions: next });
                  }}
                  style={{ marginTop: "3px" }}
                />
                <span>{maybeHydrate(opt)}</span>
              </label>
            );
          })}
        </fieldset>
      ) : null}

      {question.type === "box_answer" ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
            padding: "12px 14px",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border)",
          }}
        >
          <label htmlFor={`box-${question.id}`} className="field-label">
            Answer in Box
          </label>
          <input
            id={`box-${question.id}`}
            type="text"
            className="mono"
            disabled={disabled}
            placeholder="Type exact answer…"
            value={attempt.textAnswer ?? ""}
            onChange={(e) => onChange({ ...attempt, textAnswer: e.target.value })}
            style={{ maxInlineSize: "240px", borderWidth: "2px", fontWeight: 600 }}
          />
        </div>
      ) : null}

      {question.type === "one_line" ? (
        <div className="field-group">
          <label htmlFor={`line-${question.id}`} className="field-label">
            One-line answer
          </label>
          <input
            id={`line-${question.id}`}
            type="text"
            disabled={disabled}
            placeholder="Keep it to one concise sentence or key phrase…"
            value={attempt.textAnswer ?? ""}
            onChange={(e) => onChange({ ...attempt, textAnswer: e.target.value })}
          />
        </div>
      ) : null}

      {question.type === "short" ? (
        <div className="field-group">
          <label htmlFor={`short-${question.id}`} className="field-label">
            Short answer
          </label>
          <textarea
            id={`short-${question.id}`}
            rows={3}
            disabled={disabled}
            placeholder="Write your clear explanation…"
            value={attempt.textAnswer ?? ""}
            onChange={(e) => onChange({ ...attempt, textAnswer: e.target.value })}
          />
        </div>
      ) : null}

      {question.type === "long" || question.type === "proof" ? (
        <div className="field-group">
          <label htmlFor={`long-${question.id}`} className="field-label">
            {question.type === "proof"
              ? "Typed Proof / Summary (optional if uploading photo)"
              : "Long Answer / Derivation"}
          </label>
          <textarea
            id={`long-${question.id}`}
            rows={question.type === "proof" ? 4 : 5}
            disabled={disabled}
            placeholder={
              question.type === "proof"
                ? "Outline key steps or attach a handwritten diagram photo below…"
                : "Present your complete derivation or structured answer…"
            }
            value={attempt.textAnswer ?? ""}
            onChange={(e) => onChange({ ...attempt, textAnswer: e.target.value })}
          />
        </div>
      ) : null}

      {/* Scratchpad */}
      {showScratchpad && scratchOpen ? (
        <div className="field-group">
          <label htmlFor={`scratch-${question.id}`} className="field-hint">
            Private rough work (not sent to checker)
          </label>
          <textarea
            id={`scratch-${question.id}`}
            rows={2}
            className="mono"
            style={{ fontSize: "0.82rem", background: "var(--bg-subtle)" }}
            placeholder="Jot quick calculations or elimination notes…"
            value={attempt.scratchpad ?? ""}
            onChange={(e) => onChange({ ...attempt, scratchpad: e.target.value })}
          />
        </div>
      ) : null}

      {/* Solution Photo Upload */}
      {allowUpload ? (
        <div
          style={{
            padding: "12px 14px",
            borderRadius: "var(--radius-sm)",
            border: "1px dashed var(--border-strong)",
            background: "var(--bg-subtle)",
            display: "flex",
            flexDirection: "column",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "0.84rem", fontWeight: 560 }}>
              <ImageIcon size={15} color="var(--accent)" aria-hidden="true" />
              <span>Optional Solution Photo / Diagram (for checking AI)</span>
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={(e) => {
                  void handleUploadImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: "none" }}
                onChange={(e) => {
                  void handleUploadImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={disabled || uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? "Saving…" : "Upload Photo"}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={disabled || uploading}
                onClick={() => cameraRef.current?.click()}
              >
                <Camera size={14} aria-hidden="true" /> Camera
              </button>
            </div>
          </div>

          {previewUrl ? (
            <div style={{ display: "flex", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt={`Uploaded solution for question ${question.number}`}
                style={{
                  maxInlineSize: "200px",
                  maxBlockSize: "150px",
                  borderRadius: "8px",
                  border: "1px solid var(--border)",
                  objectFit: "cover",
                }}
              />
              <div style={{ flex: "1 1 180px", display: "flex", flexDirection: "column", gap: "6px" }}>
                <span className="field-hint">{attempt.solutionImageName}</span>
                <input
                  type="text"
                  disabled={disabled}
                  placeholder="Optional note to help the checking AI read your sketch…"
                  value={attempt.solutionNotes ?? ""}
                  onChange={(e) => onChange({ ...attempt, solutionNotes: e.target.value })}
                  style={{ minBlockSize: "38px", fontSize: "0.85rem" }}
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={disabled}
                  onClick={async () => {
                    if (attempt.solutionImageId) await deleteBlob(attempt.solutionImageId);
                    onChange({
                      ...attempt,
                      solutionImageId: undefined,
                      solutionImageName: undefined,
                      solutionNotes: undefined,
                    });
                    setPreviewUrl("");
                    setUploadNote("");
                  }}
                  style={{ alignSelf: "flex-start", color: "var(--danger)" }}
                >
                  <Trash2 size={13} aria-hidden="true" /> Remove photo
                </button>
              </div>
            </div>
          ) : null}
          {uploadNote ? <span className="field-hint mono">{uploadNote}</span> : null}
        </div>
      ) : null}

      {/* Confidence Meter */}
      {showConfidence ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", paddingTop: "4px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <span className="field-hint" style={{ fontSize: "0.78rem" }}>Confidence:</span>
            {CONFIDENCE_OPTIONS.map((c) => {
              const active = attempt.confidence === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    onChange({
                      ...attempt,
                      confidence: active ? undefined : c.id,
                    })
                  }
                  className={`chip ${active ? "chip-accent" : ""}`}
                  style={{ cursor: "pointer", padding: "3px 10px", fontSize: "0.73rem" }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Rubric Self-Check Checklist for Proof / Short / Long */}
      {(showKey || grade) && criteria.length > 0 ? (
        <div
          style={{
            padding: "12px 14px",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border-strong)",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <span className="field-label" style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.84rem" }}>
            <CheckSquare size={14} color="var(--accent)" aria-hidden="true" />
            Step-by-Step Self-Check Rubric
          </span>
          {criteria.map((c) => {
            const checked = (attempt.checkedCriteriaIds ?? []).includes(c.id);
            return (
              <label
                key={c.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  fontSize: "0.85rem",
                  cursor: "pointer",
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      const prev = attempt.checkedCriteriaIds ?? [];
                      const next = checked
                        ? prev.filter((x) => x !== c.id)
                        : [...prev, c.id];
                      onChange({ ...attempt, checkedCriteriaIds: next });
                    }}
                  />
                  <span>{c.label}</span>
                </span>
                <span className="mono" style={{ fontSize: "0.78rem", color: "var(--ink-3)" }}>
                  +{c.points}
                </span>
              </label>
            );
          })}
        </div>
      ) : null}

      {/* Grade Feedback + Error Diagnosis Tags */}
      {grade?.feedback ? (
        <div
          style={{
            padding: "10px 13px",
            borderRadius: "var(--radius-sm)",
            background:
              grade.status === "correct" || grade.status === "checked_ai"
                ? "var(--success-soft)"
                : grade.status === "pending_ai"
                ? "var(--accent-soft)"
                : grade.status === "partial"
                ? "var(--warning-soft)"
                : "var(--bg-subtle)",
            fontSize: "0.86rem",
            color: "var(--ink)",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          <div>{maybeHydrate(grade.feedback)}</div>
          {grade.status === "incorrect" || grade.status === "partial" ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", alignItems: "center" }}>
              <span className="field-hint" style={{ fontSize: "0.74rem" }}>Tag reason:</span>
              {ERROR_TAGS.map((tag) => {
                const active = attempt.errorTag === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    className={`chip ${active ? "chip-danger" : ""}`}
                    style={{ cursor: "pointer", padding: "2px 8px", fontSize: "0.7rem" }}
                    onClick={() =>
                      onChange({ ...attempt, errorTag: active ? undefined : tag.id })
                    }
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      {showKey && (question.solutionSteps || question.rubric || question.correctAnswer) ? (
        <div
          style={{
            padding: "12px 14px",
            borderRadius: "var(--radius-sm)",
            background: "var(--bg-subtle)",
            border: "1px solid var(--border)",
            fontSize: "0.85rem",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
          }}
        >
          {question.correctAnswer ? (
            <div>
              <strong>Answer Key:</strong>{" "}
              <span className="mono">
                {Array.isArray(question.correctAnswer)
                  ? question.correctAnswer.join(", ")
                  : question.correctAnswer}
              </span>
            </div>
          ) : null}
          {question.rubric ? (
            <div>
              <strong>Rubric:</strong> {maybeHydrate(question.rubric)}
            </div>
          ) : null}
          {question.solutionSteps ? (
            <div>
              <strong>Solution:</strong> {maybeHydrate(question.solutionSteps)}
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
