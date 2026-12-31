"use client";

import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Calculator,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import {
  AppMode,
  NumberingStyle,
  PartialMode,
  ProviderId,
  QuestionType,
  RubricCriterion,
  SectionBlueprint,
} from "@/lib/types";
import { MARKING_PRESETS, PROVIDERS, QUESTION_TYPES, QUESTION_TYPE_MAP } from "@/lib/providers";
import { BLUEPRINT_TEMPLATES } from "@/lib/sampleData";
import { applyLocalSectionCommand } from "@/lib/sectionParser";
import { mutateSectionsWithApi } from "@/lib/aiClient";
import { formatMark, formatMarkingSummary } from "@/lib/scoring";
import {
  FORMULA_EXAMPLES,
  FORMULA_VARIABLES_HELP,
  evaluateMarkingFormula,
} from "@/lib/formulaEngine";

function makeSectionId(): string {
  return `sec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

interface SectionBuilderProps {
  sections: SectionBlueprint[];
  onChange: (next: SectionBlueprint[]) => void;
  mode: AppMode;
  provider: ProviderId;
  apiKey?: string;
  model?: string;
  firstName?: string;
}

export function SectionBuilder({
  sections,
  onChange,
  mode,
  provider,
  apiKey,
  model,
  firstName,
}: SectionBuilderProps) {
  const [command, setCommand] = useState("");
  const [cmdStatus, setCmdStatus] = useState<{ text: string; tone: "ok" | "warn" } | null>(null);
  const [history, setHistory] = useState<SectionBlueprint[][]>([]);
  const [aiBusy, setAiBusy] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(sections[0]?.id ?? null);
  const [advancedOpenId, setAdvancedOpenId] = useState<string | null>(null);
  const [simCorrect, setSimCorrect] = useState(3);
  const [simWrong, setSimWrong] = useState(2);
  const [simSkipped, setSimSkipped] = useState(0);

  const commit = (next: SectionBlueprint[]) => {
    setHistory((h) => [sections, ...h.slice(0, 7)]);
    onChange(next);
  };

  const handleRunCommand = async (useAi: boolean) => {
    const trimmed = command.trim();
    if (!trimmed) return;

    if (useAi && mode === "api" && apiKey && model) {
      setAiBusy(true);
      setCmdStatus(null);
      const res = await mutateSectionsWithApi({
        instruction: trimmed,
        sections,
        provider,
        apiKey,
        model,
        localFirstName: firstName,
      });
      setAiBusy(false);
      if (res.ok) {
        commit(res.sections);
        setCmdStatus({ text: res.summary, tone: "ok" });
        setCommand("");
      } else {
        setCmdStatus({ text: `${res.error} — try running locally instead.`, tone: "warn" });
      }
      return;
    }

    const parsed = applyLocalSectionCommand(trimmed, sections);
    if (parsed.applied) {
      commit(parsed.sections);
      setCmdStatus({ text: parsed.summary, tone: "ok" });
      setCommand("");
    } else {
      setCmdStatus({ text: parsed.summary, tone: "warn" });
    }
  };

  const addSection = (type: QuestionType = "mcq") => {
    const meta = QUESTION_TYPE_MAP[type];
    const id = makeSectionId();
    const nextLetter = String.fromCharCode(65 + sections.length);
    const created: SectionBlueprint = {
      id,
      title: `Section ${nextLetter} — ${meta.label}`,
      questionType: type,
      questionCount: type === "proof" || type === "long" ? 1 : 3,
      marking: {
        correct: type === "proof" || type === "long" ? 5 : 2,
        incorrect: 0,
        skipped: 0,
        partialMode: type === "proof" ? "rubric" : "none",
      },
      allowSolutionUpload: meta.defaultSolutionUpload,
      includeRubric: true,
    };
    commit([...sections, created]);
    setExpandedId(id);
  };

  const updateSection = (id: string, patch: Partial<SectionBlueprint>) => {
    onChange(sections.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    commit(copy);
  };

  const duplicateSection = (sec: SectionBlueprint) => {
    const id = makeSectionId();
    commit([...sections, { ...sec, id, title: `${sec.title} (Copy)` }]);
    setExpandedId(id);
  };

  const simulateScore = (sec: SectionBlueprint) => {
    const mk = sec.marking;
    const total = simCorrect + simWrong + simSkipped;
    const grace = mk.freeWrongAllowance ?? 0;
    if (mk.customFormula?.trim()) {
      const res = evaluateMarkingFormula(mk.customFormula, {
        correct: simCorrect,
        incorrect: simWrong,
        skipped: simSkipped,
        partial: 0,
        attempted: simCorrect + simWrong,
        total,
        max_possible: total * mk.correct,
        wrong_after_grace: Math.max(0, simWrong - grace),
      });
      if (!res.ok) return { error: res.error, value: 0 };
      let val = res.value;
      if (mk.attemptBonus && simSkipped === 0 && total > 0) val += mk.attemptBonus;
      if (mk.sectionFloor !== undefined) val = Math.max(mk.sectionFloor, val);
      if (mk.sectionCap !== undefined) val = Math.min(mk.sectionCap, val);
      return { value: Math.round((val + Number.EPSILON) * 100) / 100 };
    }

    const effectiveWrong = mk.incorrect < 0 ? Math.max(0, simWrong - grace) : simWrong;
    let val =
      simCorrect * mk.correct + effectiveWrong * mk.incorrect + simSkipped * mk.skipped;
    if (mk.attemptBonus && simSkipped === 0 && total > 0) val += mk.attemptBonus;
    if (mk.sectionFloor !== undefined) val = Math.max(mk.sectionFloor, val);
    if (mk.sectionCap !== undefined) val = Math.min(mk.sectionCap, val);
    return { value: Math.round((val + Number.EPSILON) * 100) / 100 };
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      {/* Template Quick Presets */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", alignItems: "center" }}>
        <span className="eyebrow" style={{ marginRight: "4px" }}>
          Presets
        </span>
        {BLUEPRINT_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const cloned = tpl.sections.map((s, i) => ({
                ...s,
                id: `${makeSectionId()}_${i}`,
              }));
              commit(cloned);
              setExpandedId(cloned[0]?.id ?? null);
              setCmdStatus({ text: `Applied "${tpl.label}" preset.`, tone: "ok" });
            }}
            title={tpl.description}
          >
            {tpl.label}
          </button>
        ))}
      </div>

      {/* Dynamic Natural-Language Section Command Bar */}
      <div
        style={{
          padding: "14px",
          borderRadius: "var(--radius-md)",
          background: "var(--bg-subtle)",
          border: "1px solid var(--border-strong)",
          display: "flex",
          flexDirection: "column",
          gap: "10px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <label htmlFor="nl-section-cmd" className="field-label" style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
            <Wand2 size={15} color="var(--accent)" aria-hidden="true" />
            Ask to add, edit, or delete sections &amp; marking rules
          </label>
          {history.length > 0 ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                onChange(history[0]);
                setHistory((h) => h.slice(1));
                setCmdStatus({ text: "Undid last section change.", tone: "ok" });
              }}
            >
              <Undo2 size={13} aria-hidden="true" />
              Undo
            </button>
          ) : null}
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            id="nl-section-cmd"
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder='e.g. "Add a Proof section with 2 questions, +5 correct, allow photo upload"'
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void handleRunCommand(mode === "api");
              }
            }}
            style={{ flex: "1 1 260px", minInlineSize: 0 }}
          />
          <button
            type="button"
            className="btn btn-secondary"
            disabled={aiBusy || !command.trim()}
            onClick={() => void handleRunCommand(false)}
          >
            Apply Instant
          </button>
          {mode === "api" && apiKey && model ? (
            <button
              type="button"
              className="btn btn-accent"
              disabled={aiBusy || !command.trim()}
              onClick={() => void handleRunCommand(true)}
            >
              <Sparkles size={14} aria-hidden="true" />
              {aiBusy ? "Updating…" : `Ask ${PROVIDERS[provider].shortName}`}
            </button>
          ) : null}
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
          {[
            "Add a Proof section with 2 questions +5 correct allow photo upload",
            "Set +4 correct -1 wrong on Section A",
            "Add 3 fill in the blank questions +2 correct 0 wrong",
            "Delete Section C",
          ].map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="chip"
              style={{ cursor: "pointer", fontSize: "0.73rem" }}
              onClick={() => setCommand(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>
        {cmdStatus ? (
          <p
            role="status"
            style={{
              fontSize: "0.82rem",
              color: cmdStatus.tone === "ok" ? "var(--success)" : "var(--warning)",
              fontWeight: 520,
            }}
          >
            {cmdStatus.text}
          </p>
        ) : null}
      </div>

      {/* Section Cards */}
      <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
        {sections.map((sec, idx) => {
          const isOpen = expandedId === sec.id;
          const isAdv = advancedOpenId === sec.id;
          const qMeta = QUESTION_TYPE_MAP[sec.questionType];
          const sim = isAdv ? simulateScore(sec) : null;
          const criteria = sec.marking.rubricCriteria ?? [];

          return (
            <div
              key={sec.id}
              style={{
                borderRadius: "var(--radius-md)",
                border: `1px solid ${isOpen ? "var(--border-strong)" : "var(--border)"}`,
                background: "var(--surface)",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  padding: "14px 16px",
                  flexWrap: "wrap",
                  cursor: "pointer",
                }}
                onClick={() => setExpandedId(isOpen ? null : sec.id)}
              >
                <div style={{ minWidth: 0, flex: "1 1 200px" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 620, fontSize: "0.96rem" }}>{sec.title}</span>
                    <span className="chip">{qMeta.shortLabel}</span>
                    <span className="chip mono">{sec.questionCount} Q</span>
                    <span className={`chip mono ${sec.marking.customFormula ? "chip-accent" : sec.marking.incorrect < 0 ? "chip-danger" : ""}`}>
                      {formatMarkingSummary(sec.marking)}
                    </span>
                    {sec.timeLimitMinutes ? (
                      <span className="chip mono">
                        <Clock size={12} aria-hidden="true" /> {sec.timeLimitMinutes}m
                      </span>
                    ) : null}
                    {sec.allowSolutionUpload ? (
                      <span className="chip chip-accent">
                        <ImageIcon size={12} aria-hidden="true" /> Photo Upload
                      </span>
                    ) : null}
                  </div>
                </div>
                <div
                  style={{ display: "flex", alignItems: "center", gap: "4px" }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={idx === 0}
                    aria-label="Move section up"
                    onClick={() => moveSection(idx, -1)}
                    style={{ padding: 0, inlineSize: "32px" }}
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={idx === sections.length - 1}
                    aria-label="Move section down"
                    onClick={() => moveSection(idx, 1)}
                    style={{ padding: 0, inlineSize: "32px" }}
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label="Duplicate section"
                    onClick={() => duplicateSection(sec)}
                    style={{ padding: 0, inlineSize: "32px" }}
                  >
                    <Copy size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Delete ${sec.title}`}
                    onClick={() => commit(sections.filter((s) => s.id !== sec.id))}
                    style={{ padding: 0, inlineSize: "32px", color: "var(--danger)" }}
                  >
                    <Trash2 size={14} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-expanded={isOpen}
                    aria-label={isOpen ? "Collapse section" : "Expand section"}
                    onClick={() => setExpandedId(isOpen ? null : sec.id)}
                    style={{ padding: 0, inlineSize: "32px" }}
                  >
                    {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>
              </div>

              {isOpen ? (
                <div
                  style={{
                    padding: "16px",
                    borderTop: "1px solid var(--border)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                    background: "var(--bg)",
                  }}
                >
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    <div className="field-group" style={{ gridColumn: "span 2" }}>
                      <label htmlFor={`sec-title-${sec.id}`} className="field-label">
                        Section Title
                      </label>
                      <input
                        id={`sec-title-${sec.id}`}
                        type="text"
                        value={sec.title}
                        onChange={(e) => updateSection(sec.id, { title: e.target.value })}
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor={`sec-count-${sec.id}`} className="field-label">
                        Questions
                      </label>
                      <input
                        id={`sec-count-${sec.id}`}
                        type="number"
                        min={1}
                        max={60}
                        value={sec.questionCount}
                        onChange={(e) =>
                          updateSection(sec.id, {
                            questionCount: Math.max(1, Math.min(60, Number(e.target.value) || 1)),
                          })
                        }
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor={`sec-time-${sec.id}`} className="field-label">
                        Section Limit (min)
                      </label>
                      <input
                        id={`sec-time-${sec.id}`}
                        type="number"
                        min={1}
                        max={360}
                        placeholder="Optional"
                        value={sec.timeLimitMinutes ?? ""}
                        onChange={(e) =>
                          updateSection(sec.id, {
                            timeLimitMinutes: e.target.value
                              ? Math.max(1, Math.min(360, Number(e.target.value) || 1))
                              : undefined,
                          })
                        }
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor={`sec-num-${sec.id}`} className="field-label">
                        Numbering Style
                      </label>
                      <select
                        id={`sec-num-${sec.id}`}
                        value={sec.numberingStyle ?? "arabic"}
                        onChange={(e) =>
                          updateSection(sec.id, {
                            numberingStyle: e.target.value as NumberingStyle,
                          })
                        }
                      >
                        <option value="arabic">Q1, Q2, Q3…</option>
                        <option value="roman_upper">I, II, III…</option>
                        <option value="roman_lower">(i), (ii), (iii)…</option>
                        <option value="alpha">a, b, c…</option>
                      </select>
                    </div>
                  </div>
                  {sec.timeLimitMinutes ? (
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.84rem", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={Boolean(sec.enforceSectionTimer)}
                        onChange={(e) =>
                          updateSection(sec.id, { enforceSectionTimer: e.target.checked })
                        }
                      />
                      <span>Highlight section deadline strictly when its timer reaches zero</span>
                    </label>
                  ) : null}

                  {/* Question Type Selector */}
                  <div className="field-group">
                    <span className="field-label">Question Type</span>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(148px, 1fr))",
                        gap: "8px",
                      }}
                    >
                      {QUESTION_TYPES.map((qt) => {
                        const selected = sec.questionType === qt.id;
                        return (
                          <button
                            key={qt.id}
                            type="button"
                            onClick={() =>
                              updateSection(sec.id, {
                                questionType: qt.id,
                                allowSolutionUpload:
                                  qt.defaultSolutionUpload || sec.allowSolutionUpload,
                              })
                            }
                            style={{
                              textAlign: "left",
                              padding: "10px 11px",
                              borderRadius: "var(--radius-sm)",
                              border: `1.5px solid ${selected ? "var(--accent)" : "var(--border)"}`,
                              background: selected ? "var(--accent-soft)" : "var(--surface)",
                              cursor: "pointer",
                            }}
                          >
                            <div style={{ fontWeight: 600, fontSize: "0.84rem" }}>{qt.label}</div>
                            <div className="field-hint" style={{ fontSize: "0.73rem", marginTop: "2px" }}>
                              {qt.autoGradable ? "Auto-graded" : "Rubric / AI"}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Full Custom Marking Scheme Studio */}
                  <div
                    style={{
                      padding: "14px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <span className="field-label">Marking Logic (Any Positive, Negative, or Formula)</span>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                        {MARKING_PRESETS.map((mp) => (
                          <button
                            key={mp.label}
                            type="button"
                            className="chip"
                            style={{ cursor: "pointer", fontSize: "0.72rem" }}
                            onClick={() =>
                              updateSection(sec.id, {
                                marking: {
                                  ...sec.marking,
                                  correct: mp.correct,
                                  incorrect: mp.incorrect,
                                  skipped: mp.skipped,
                                  customFormula: "",
                                },
                              })
                            }
                          >
                            {mp.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fit, minmax(115px, 1fr))",
                        gap: "10px",
                      }}
                    >
                      <div className="field-group">
                        <label htmlFor={`mk-ok-${sec.id}`} className="field-label">Correct</label>
                        <input
                          id={`mk-ok-${sec.id}`}
                          type="number"
                          step="0.1"
                          className="mono"
                          value={sec.marking.correct}
                          onChange={(e) =>
                            updateSection(sec.id, {
                              marking: { ...sec.marking, correct: Number(e.target.value) || 0 },
                            })
                          }
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor={`mk-no-${sec.id}`} className="field-label">Incorrect</label>
                        <input
                          id={`mk-no-${sec.id}`}
                          type="number"
                          step="0.1"
                          className="mono"
                          value={sec.marking.incorrect}
                          onChange={(e) =>
                            updateSection(sec.id, {
                              marking: { ...sec.marking, incorrect: Number(e.target.value) || 0 },
                            })
                          }
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor={`mk-sk-${sec.id}`} className="field-label">Skipped</label>
                        <input
                          id={`mk-sk-${sec.id}`}
                          type="number"
                          step="0.1"
                          className="mono"
                          value={sec.marking.skipped}
                          onChange={(e) =>
                            updateSection(sec.id, {
                              marking: { ...sec.marking, skipped: Number(e.target.value) || 0 },
                            })
                          }
                        />
                      </div>
                      <div className="field-group">
                        <label htmlFor={`mk-pm-${sec.id}`} className="field-label">Partial Mode</label>
                        <select
                          id={`mk-pm-${sec.id}`}
                          value={sec.marking.partialMode ?? "none"}
                          onChange={(e) =>
                            updateSection(sec.id, {
                              marking: {
                                ...sec.marking,
                                partialMode: e.target.value as PartialMode,
                              },
                            })
                          }
                        >
                          <option value="none">None</option>
                          <option value="proportional">Proportional</option>
                          <option value="per_item">Per Right Item</option>
                          <option value="rubric">Rubric Steps</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-expanded={isAdv}
                      onClick={() => setAdvancedOpenId(isAdv ? null : sec.id)}
                      style={{ alignSelf: "flex-start" }}
                    >
                      <Calculator size={14} aria-hidden="true" />
                      {isAdv ? "Hide Advanced Rules & Formula Engine" : "Open Advanced Formula, Grace Misses & Rubric Builder"}
                    </button>

                    {isAdv ? (
                      <div
                        style={{
                          padding: "14px",
                          borderRadius: "var(--radius-sm)",
                          background: "var(--bg-subtle)",
                          border: "1px solid var(--border-strong)",
                          display: "flex",
                          flexDirection: "column",
                          gap: "14px",
                        }}
                      >
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(125px, 1fr))", gap: "10px" }}>
                          <div className="field-group">
                            <label htmlFor={`mk-grace-${sec.id}`} className="field-label">Grace Misses</label>
                            <input
                              id={`mk-grace-${sec.id}`}
                              type="number"
                              min={0}
                              max={20}
                              className="mono"
                              value={sec.marking.freeWrongAllowance ?? 0}
                              onChange={(e) =>
                                updateSection(sec.id, {
                                  marking: { ...sec.marking, freeWrongAllowance: Math.max(0, Number(e.target.value) || 0) },
                                })
                              }
                            />
                          </div>
                          <div className="field-group">
                            <label htmlFor={`mk-floor-${sec.id}`} className="field-label">Min Floor</label>
                            <input
                              id={`mk-floor-${sec.id}`}
                              type="number"
                              step="0.5"
                              placeholder="None"
                              className="mono"
                              value={sec.marking.sectionFloor ?? ""}
                              onChange={(e) =>
                                updateSection(sec.id, {
                                  marking: {
                                    ...sec.marking,
                                    sectionFloor: e.target.value === "" ? undefined : Number(e.target.value),
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="field-group">
                            <label htmlFor={`mk-cap-${sec.id}`} className="field-label">Max Cap</label>
                            <input
                              id={`mk-cap-${sec.id}`}
                              type="number"
                              step="0.5"
                              placeholder="None"
                              className="mono"
                              value={sec.marking.sectionCap ?? ""}
                              onChange={(e) =>
                                updateSection(sec.id, {
                                  marking: {
                                    ...sec.marking,
                                    sectionCap: e.target.value === "" ? undefined : Number(e.target.value),
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="field-group">
                            <label htmlFor={`mk-bonus-${sec.id}`} className="field-label">All-Attempt Bonus</label>
                            <input
                              id={`mk-bonus-${sec.id}`}
                              type="number"
                              step="0.5"
                              className="mono"
                              value={sec.marking.attemptBonus ?? 0}
                              onChange={(e) =>
                                updateSection(sec.id, {
                                  marking: { ...sec.marking, attemptBonus: Number(e.target.value) || 0 },
                                })
                              }
                            />
                          </div>
                        </div>

                        {/* Custom Expression Formula */}
                        <div className="field-group">
                          <label htmlFor={`mk-formula-${sec.id}`} className="field-label">
                            Custom Section Formula (Overrides linear sum when filled)
                          </label>
                          <input
                            id={`mk-formula-${sec.id}`}
                            type="text"
                            className="mono"
                            placeholder="e.g. correct * 4 - floor(incorrect / 3) * 2"
                            value={sec.marking.customFormula ?? ""}
                            onChange={(e) =>
                              updateSection(sec.id, {
                                marking: { ...sec.marking, customFormula: e.target.value },
                              })
                            }
                          />
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "4px" }}>
                            {FORMULA_VARIABLES_HELP.map((tok) => (
                              <button
                                key={tok}
                                type="button"
                                className="chip mono"
                                style={{ fontSize: "0.7rem", cursor: "pointer", padding: "3px 8px" }}
                                onClick={() =>
                                  updateSection(sec.id, {
                                    marking: {
                                      ...sec.marking,
                                      customFormula: `${sec.marking.customFormula ? `${sec.marking.customFormula} ` : ""}${tok}`,
                                    },
                                  })
                                }
                              >
                                {tok}
                              </button>
                            ))}
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "5px", marginTop: "4px" }}>
                            {FORMULA_EXAMPLES.map((ex) => (
                              <button
                                key={ex.label}
                                type="button"
                                className="chip chip-accent"
                                style={{ fontSize: "0.7rem", cursor: "pointer" }}
                                title={ex.description}
                                onClick={() =>
                                  updateSection(sec.id, {
                                    marking: { ...sec.marking, customFormula: ex.formula, label: ex.label },
                                  })
                                }
                              >
                                {ex.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Live Rule Simulator */}
                        <div
                          style={{
                            padding: "10px 12px",
                            borderRadius: "var(--radius-sm)",
                            background: "var(--surface)",
                            border: "1px solid var(--border)",
                            display: "flex",
                            flexWrap: "wrap",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "10px",
                            fontSize: "0.82rem",
                          }}
                        >
                          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                            <span className="eyebrow">Test rule</span>
                            <label className="mono" style={{ display: "inline-flex", gap: "4px", alignItems: "center" }}>
                              C
                              <input
                                type="number"
                                min={0}
                                max={30}
                                value={simCorrect}
                                onChange={(e) => setSimCorrect(Math.max(0, Number(e.target.value) || 0))}
                                style={{ inlineSize: "52px", minBlockSize: "30px", padding: "2px 6px" }}
                              />
                            </label>
                            <label className="mono" style={{ display: "inline-flex", gap: "4px", alignItems: "center" }}>
                              W
                              <input
                                type="number"
                                min={0}
                                max={30}
                                value={simWrong}
                                onChange={(e) => setSimWrong(Math.max(0, Number(e.target.value) || 0))}
                                style={{ inlineSize: "52px", minBlockSize: "30px", padding: "2px 6px" }}
                              />
                            </label>
                            <label className="mono" style={{ display: "inline-flex", gap: "4px", alignItems: "center" }}>
                              S
                              <input
                                type="number"
                                min={0}
                                max={30}
                                value={simSkipped}
                                onChange={(e) => setSimSkipped(Math.max(0, Number(e.target.value) || 0))}
                                style={{ inlineSize: "52px", minBlockSize: "30px", padding: "2px 6px" }}
                              />
                            </label>
                          </div>
                          {sim?.error ? (
                            <span style={{ color: "var(--danger)" }}>{sim.error}</span>
                          ) : (
                            <span className="chip chip-success mono" style={{ fontWeight: 700 }}>
                              Result: {formatMark(sim?.value ?? 0)} pts
                            </span>
                          )}
                        </div>

                        {/* Rubric Criteria Weights */}
                        <div className="field-group">
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span className="field-label">Rubric Step Criteria (for self-check &amp; AI grading)</span>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                const next: RubricCriterion[] = [
                                  ...criteria,
                                  { id: makeSectionId(), label: "", points: 1 },
                                ];
                                updateSection(sec.id, {
                                  marking: { ...sec.marking, rubricCriteria: next, partialMode: "rubric" },
                                });
                              }}
                            >
                              <Plus size={12} aria-hidden="true" /> Criterion
                            </button>
                          </div>
                          {criteria.map((c) => (
                            <div key={c.id} style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                              <input
                                type="text"
                                placeholder="e.g. Clear diagram setup"
                                value={c.label}
                                onChange={(e) =>
                                  updateSection(sec.id, {
                                    marking: {
                                      ...sec.marking,
                                      rubricCriteria: criteria.map((x) =>
                                        x.id === c.id ? { ...x, label: e.target.value } : x
                                      ),
                                    },
                                  })
                                }
                                style={{ flex: 1, minBlockSize: "36px" }}
                              />
                              <input
                                type="number"
                                step="0.5"
                                className="mono"
                                value={c.points}
                                onChange={(e) =>
                                  updateSection(sec.id, {
                                    marking: {
                                      ...sec.marking,
                                      rubricCriteria: criteria.map((x) =>
                                        x.id === c.id ? { ...x, points: Number(e.target.value) || 0 } : x
                                      ),
                                    },
                                  })
                                }
                                style={{ inlineSize: "74px", minBlockSize: "36px" }}
                              />
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                aria-label="Remove criterion"
                                onClick={() =>
                                  updateSection(sec.id, {
                                    marking: {
                                      ...sec.marking,
                                      rubricCriteria: criteria.filter((x) => x.id !== c.id),
                                    },
                                  })
                                }
                                style={{ padding: 0, inlineSize: "30px", color: "var(--danger)" }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    <div className="field-group">
                      <label htmlFor={`mk-rule-${sec.id}`} className="field-label">
                        Plain-Language Rule Note (passed to AI checker &amp; printed on paper)
                      </label>
                      <input
                        id={`mk-rule-${sec.id}`}
                        type="text"
                        placeholder='e.g. "+1 per right option if no wrong pick, deduct half for missing units"'
                        value={sec.marking.partialRule ?? ""}
                        onChange={(e) =>
                          updateSection(sec.id, {
                            marking: { ...sec.marking, partialRule: e.target.value },
                          })
                        }
                      />
                    </div>
                  </div>

                  {/* Toggles & Section Custom Prompt */}
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "18px" }}>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.875rem", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={sec.allowSolutionUpload}
                        onChange={(e) =>
                          updateSection(sec.id, { allowSolutionUpload: e.target.checked })
                        }
                      />
                      <span>Allow optional solution / diagram photo upload</span>
                    </label>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "0.875rem", cursor: "pointer" }}>
                      <input
                        type="checkbox"
                        checked={sec.includeRubric}
                        onChange={(e) =>
                          updateSection(sec.id, { includeRubric: e.target.checked })
                        }
                      />
                      <span>Include step-by-step rubric &amp; solution</span>
                    </label>
                  </div>

                  <div className="field-group">
                    <label htmlFor={`sec-prompt-${sec.id}`} className="field-label">
                      Section Custom Prompt (Optional)
                    </label>
                    <textarea
                      id={`sec-prompt-${sec.id}`}
                      rows={2}
                      placeholder="Special framing, notation, or trick constraints for this section…"
                      value={sec.customPrompt ?? ""}
                      onChange={(e) =>
                        updateSection(sec.id, { customPrompt: e.target.value })
                      }
                    />
                  </div>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Add Section Buttons */}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
        <button type="button" className="btn btn-secondary" onClick={() => addSection("mcq")}>
          <Plus size={15} aria-hidden="true" /> Add MCQ
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => addSection("box_answer")}>
          <Plus size={15} aria-hidden="true" /> Add Box Answer
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => addSection("fill_blank")}>
          <Plus size={15} aria-hidden="true" /> Add Fill in Box
        </button>
        <button type="button" className="btn btn-secondary" onClick={() => addSection("proof")}>
          <Plus size={15} aria-hidden="true" /> Add Proof
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => addSection("long")}>
          <Plus size={15} aria-hidden="true" /> Long / Short
        </button>
      </div>
    </div>
  );
}
