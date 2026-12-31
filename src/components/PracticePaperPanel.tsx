"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  Printer,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  AppMode,
  AttachmentMeta,
  ExamBlueprint,
  PastPaperAnalysis,
  ProviderId,
} from "@/lib/types";
import { PROVIDERS } from "@/lib/providers";
import { SAMPLE_PAST_PAPER_ANALYSIS } from "@/lib/sampleData";
import {
  buildPastPaperAnalysisPrompt,
  parsePastPaperAnalysisReply,
} from "@/lib/promptBuilder";
import { analyzePastPaperWithApi } from "@/lib/aiClient";
import { savePaper } from "@/lib/storage";
import { formatMarkingSummary } from "@/lib/scoring";
import { FileDropzone } from "./FileDropzone";
import { ModalDialog } from "./ModalDialog";
import { MobileChatGuide } from "./MobileChatGuide";

interface PracticePaperPanelProps {
  mode: AppMode;
  provider: ProviderId;
  apiKey?: string;
  model?: string;
  firstName?: string;
  onGenerateSimilar: (blueprint: ExamBlueprint) => void;
}

export function PracticePaperPanel({
  mode,
  provider,
  apiKey,
  model,
  firstName,
  onGenerateSimilar,
}: PracticePaperPanelProps) {
  const router = useRouter();
  const [files, setFiles] = useState<AttachmentMeta[]>([]);
  const [userNotes, setUserNotes] = useState("");
  const [transcribeFull, setTranscribeFull] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [analysis, setAnalysis] = useState<PastPaperAnalysis | null>(null);
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [pasteError, setPasteError] = useState("");

  const promptText = useMemo(
    () =>
      buildPastPaperAnalysisPrompt({
        provider,
        mode,
        model: mode === "api" ? model : undefined,
        includeFullTranscription: transcribeFull,
        userNotes,
        localFirstName: firstName,
      }),
    [provider, mode, model, transcribeFull, userNotes, firstName]
  );

  const handleAnalyze = async () => {
    setError("");
    if (files.length === 0) {
      setError("Upload a past paper PDF or photo of its pages first.");
      return;
    }

    if (mode === "agent") {
      setChatModalOpen(true);
      return;
    }

    if (!apiKey || !model) {
      setError(
        `Add your ${PROVIDERS[provider].name} API key in Settings or switch to Mobile Chat mode.`
      );
      return;
    }

    setBusy(true);
    const res = await analyzePastPaperWithApi({
      attachments: files,
      includeFullTranscription: transcribeFull,
      userNotes,
      provider,
      apiKey,
      model,
      localFirstName: firstName,
    });
    setBusy(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }
    setAnalysis(res.analysis);
  };

  const handleConvertAndOpen = () => {
    if (!analysis) return;
    const paper = analysis.convertedPaper ?? {
      version: 1 as const,
      id: `paper_conv_${Date.now().toString(36)}`,
      examName: analysis.examName,
      topic: `${analysis.topic} (Structure Converted)`,
      durationMinutes: analysis.durationMinutes,
      greetingNote: "Welcome, <name>. Review the extracted blueprint or add questions in Studio.",
      generalInstructions: [analysis.inferredSyllabusSummary],
      difficultyLabel: analysis.difficultyPreset,
      origin: "past_paper_converted" as const,
      generatedBy: {
        mode,
        provider,
        ...(mode === "api" && model ? { model } : {}),
        generatedAt: Date.now(),
      },
      sections: analysis.sections.map((s, idx) => ({
        id: s.id || `cs_${idx}`,
        title: s.title,
        questionType: s.questionType,
        marking: s.marking,
        allowSolutionUpload: s.allowSolutionUpload,
        questions: [],
      })),
    };
    savePaper(paper);
    router.push(`/paper?id=${encodeURIComponent(paper.id)}`);
  };

  const handleBuildSimilar = () => {
    if (!analysis) return;
    const blueprint: ExamBlueprint = {
      id: `draft_sim_${Date.now().toString(36)}`,
      examName: `${analysis.examName} — Fresh Mock`,
      topic: analysis.topic,
      durationMinutes: analysis.durationMinutes,
      instructions:
        "Fresh original paper modeled on your uploaded past paper's syllabus, difficulty, and marking scheme.",
      chapters: analysis.chapters,
      syllabusNotes: analysis.inferredSyllabusSummary,
      difficultyPreset: analysis.difficultyPreset,
      difficultyMix: { ...analysis.difficultyMix },
      difficultyCustomPrompt: analysis.difficultyNotes,
      sections: analysis.sections,
      finalCustomPrompt:
        "Generate brand-new original questions matching the exact difficulty, weightage, and style of the analyzed past paper without repeating identical problems.",
      attachments: [],
      referenceAttachments: files,
      updatedAt: Date.now(),
    };
    onGenerateSimilar(blueprint);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      <section className="surface-card" style={{ padding: "clamp(20px, 3vw, 30px)", display: "flex", flexDirection: "column", gap: "18px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
          <div>
            <span className="eyebrow">Reverse-Engineer Mode</span>
            <h2 style={{ fontSize: "1.35rem", fontWeight: 670, marginTop: "4px" }}>
              Practice Your Past Paper
            </h2>
            <p className="field-hint" style={{ maxWidth: "60ch", marginTop: "4px" }}>
              Upload a previous exam PDF or clicked photos. Vellum predicts the syllabus chapters,
              topic weightage, difficulty mix, and marking logic—then converts it into a clean
              printable PDF / interactive booklet or builds a brand-new mock from the same blueprint.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setAnalysis(SAMPLE_PAST_PAPER_ANALYSIS)}
          >
            Preview Sample Analysis
          </button>
        </div>

        <FileDropzone
          attachments={files}
          onChange={setFiles}
          title="Drop your previous exam paper (PDF or page photos)"
          helper="Multi-page PDFs and camera photos are compressed and kept strictly in your browser's IndexedDB."
        />

        <div className="field-group">
          <label htmlFor="past-paper-notes" className="field-label">
            Optional Hints for the Analyzer
          </label>
          <input
            id="past-paper-notes"
            type="text"
            placeholder='e.g. "This is a 2024 university midterm; focus especially on Section C proofs."'
            value={userNotes}
            onChange={(e) => setUserNotes(e.target.value)}
          />
        </div>

        <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.88rem", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={transcribeFull}
            onChange={(e) => setTranscribeFull(e.target.checked)}
          />
          <span>Also transcribe every question so I can convert it straight into an interactive paper / PDF</span>
        </label>

        {error ? (
          <p role="alert" style={{ color: "var(--danger)", fontSize: "0.86rem" }}>
            {error}
          </p>
        ) : null}

        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
          <button
            type="button"
            className="btn btn-accent btn-lg"
            disabled={busy}
            onClick={() => void handleAnalyze()}
          >
            <Wand2 size={16} aria-hidden="true" />
            {busy
              ? "Predicting syllabus & rules…"
              : mode === "api"
              ? `Analyze with ${PROVIDERS[provider].shortName}`
              : `Prepare ${PROVIDERS[provider].shortName} Analysis Brief`}
          </button>
        </div>
      </section>

      {/* Predicted Blueprint Result */}
      {analysis ? (
        <section
          className="surface-card"
          style={{
            padding: "clamp(20px, 3vw, 30px)",
            background: "var(--paper)",
            display: "flex",
            flexDirection: "column",
            gap: "20px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", flexWrap: "wrap" }}>
            <div>
              <span className="chip chip-success" style={{ marginBottom: "8px" }}>
                <CheckCircle2 size={12} aria-hidden="true" /> Structure Predicted
              </span>
              <h3 className="paper-serif" style={{ fontSize: "1.6rem", fontWeight: 600 }}>
                {analysis.examName}
              </h3>
              <p className="field-hint" style={{ marginTop: "4px" }}>
                {analysis.topic} · {analysis.durationMinutes} min ·{" "}
                <span style={{ textTransform: "capitalize" }}>{analysis.difficultyPreset}</span>
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setAnalysis(null)}
            >
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
          </div>

          <p style={{ color: "var(--ink-2)", fontSize: "0.94rem", lineHeight: 1.56 }}>
            {analysis.inferredSyllabusSummary}
          </p>

          {/* Inferred Difficulty Mix */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
              gap: "10px",
            }}
          >
            {(
              [
                ["Easy", analysis.difficultyMix.easy],
                ["Medium", analysis.difficultyMix.medium],
                ["Hard", analysis.difficultyMix.hard],
                ["HOTS / Proof", analysis.difficultyMix.hots],
              ] as const
            ).map(([label, pct]) => (
              <div
                key={label}
                style={{
                  padding: "12px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                }}
              >
                <div className="field-hint">{label}</div>
                <div className="mono" style={{ fontWeight: 680, fontSize: "1.1rem" }}>
                  {pct}%
                </div>
              </div>
            ))}
          </div>

          {/* Predicted Syllabus Chapters */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <h4 className="field-label">Predicted Syllabus &amp; Reference Sources</h4>
            <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
              {analysis.chapters.map((ch) => (
                <li
                  key={ch.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                    padding: "10px 14px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>{ch.chapter}</div>
                    <div className="field-hint" style={{ fontSize: "0.8rem" }}>
                      {ch.referenceBook} {ch.whereToFind ? `· ${ch.whereToFind}` : ""}
                    </div>
                  </div>
                  {ch.weightage ? <span className="chip mono">{ch.weightage}%</span> : null}
                </li>
              ))}
            </ul>
          </div>

          {/* Predicted Sections & Marking Rules */}
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            <h4 className="field-label">Detected Sections &amp; Marking Rules</h4>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {analysis.sections.map((s) => (
                <div
                  key={s.id}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "var(--radius-sm)",
                    background: "var(--surface)",
                    border: "1px solid var(--border)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "8px",
                  }}
                >
                  <div style={{ fontWeight: 590, fontSize: "0.92rem" }}>{s.title}</div>
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    <span className="chip mono">{s.questionCount} Q</span>
                    <span className="chip chip-accent mono">{formatMarkingSummary(s.marking)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dual Actions */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "10px",
              paddingTop: "10px",
              borderTop: "1px solid var(--border)",
            }}
          >
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={handleConvertAndOpen}
            >
              {analysis.convertedPaper ? <Printer size={16} aria-hidden="true" /> : <FileText size={16} aria-hidden="true" />}
              {analysis.convertedPaper
                ? "Open Converted Paper & Print PDF"
                : "Open Paper Shell"}
            </button>
            <button
              type="button"
              className="btn btn-accent btn-lg"
              onClick={handleBuildSimilar}
            >
              <Sparkles size={16} aria-hidden="true" />
              Generate Fresh Paper from Same Syllabus
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </section>
      ) : null}

      <ModalDialog
        open={chatModalOpen}
        onClose={() => setChatModalOpen(false)}
        title={`Analyze Past Paper via ${PROVIDERS[provider].name}`}
        subtitle="Attach your uploaded past paper files in chat, paste the brief, and drop the returned JSON below."
        maxWidth={700}
      >
        <MobileChatGuide
          provider={provider}
          promptText={promptText}
          attachments={files}
          pasteLabel="Paste the analysis JSON reply here"
          ctaLabel="Load Predicted Structure"
          pasteError={pasteError}
          onPasteReply={(raw) => {
            const parsed = parsePastPaperAnalysisReply(raw, {
              mode: "agent",
              provider,
            });
            if (!parsed.ok) {
              setPasteError(parsed.error);
              return;
            }
            setPasteError("");
            setAnalysis(parsed.analysis);
            setChatModalOpen(false);
          }}
        />
      </ModalDialog>
    </div>
  );
}
