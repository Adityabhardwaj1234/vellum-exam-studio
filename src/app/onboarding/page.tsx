"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PenSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ProviderGlyph } from "@/components/ProviderGlyph";
import { MathText } from "@/components/MathText";
import {
  AppMode,
  ModelInfo,
  ProviderId,
  ReaderPrefs,
  TimeFormat,
  UserProfile,
} from "@/lib/types";
import { PROVIDER_LIST, PROVIDERS } from "@/lib/providers";
import {
  loadProfile,
  loadReaderPrefs,
  saveProfile,
  saveReaderPrefs,
} from "@/lib/storage";
import { normalizeFirstName } from "@/lib/privacy";
import { fetchProviderModels } from "@/lib/aiClient";

type StepId = 1 | 2 | 3 | 4;

const STEP_ITEMS: Array<{ id: StepId; label: string }> = [
  { id: 1, label: "First Name" },
  { id: 2, label: "Provider & Mode" },
  { id: 3, label: "Math & Feel" },
  { id: 4, label: "Launch Pad" },
];

const PROVIDER_TINT: Record<ProviderId, string> = {
  claude: "rgba(217, 119, 87, 0.12)",
  openai: "rgba(16, 163, 127, 0.11)",
  gemini: "rgba(66, 133, 244, 0.12)",
};

export default function OnboardingPage() {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<StepId>(1);
  const [firstName, setFirstName] = useState("");
  const [mode, setMode] = useState<AppMode>("agent");
  const [provider, setProvider] = useState<ProviderId>("claude");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [modelSearch, setModelSearch] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [fetchBusy, setFetchBusy] = useState(false);
  const [fetchNote, setFetchNote] = useState("");
  const [checkedSteps, setCheckedSteps] = useState<string[]>([]);
  const [showRawPreview, setShowRawPreview] = useState(false);
  const [fontFamily, setFontFamily] = useState<ReaderPrefs["fontFamily"]>("serif");
  const [timeFormat, setTimeFormat] = useState<TimeFormat>("mm:ss");
  const [securityEnabled, setSecurityEnabled] = useState(true);
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = loadProfile();
      setFirstName(p.firstName);
      setMode(p.mode);
      setProvider(p.provider);
      setApiKey(p.apiKeys[p.provider] ?? "");
      const existingModels = p.fetchedModels[p.provider] ?? [];
      setModels(existingModels);
      setSelectedModel(p.selectedModels[p.provider] ?? existingModels[0]?.id ?? "");
      setCheckedSteps(p.agentChecklistDone[p.provider] ?? []);
      const rp = loadReaderPrefs();
      setFontFamily(rp.fontFamily);
      setTimeFormat(rp.timeFormat);
      setSecurityEnabled(rp.securityEnabled);
      setProfileLoaded(true);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!profileLoaded) return;
    headingRef.current?.focus();
  }, [step, profileLoaded]);

  const switchProvider = (next: ProviderId) => {
    const p = loadProfile();
    setProvider(next);
    setApiKey(p.apiKeys[next] ?? "");
    const stored = p.fetchedModels[next] ?? [];
    setModels(stored);
    setModelSearch("");
    setSelectedModel(p.selectedModels[next] ?? stored[0]?.id ?? "");
    setCheckedSteps(p.agentChecklistDone[next] ?? []);
    setFetchNote("");
  };

  const handleFetchModels = async () => {
    setFetchBusy(true);
    setFetchNote("");
    const res = await fetchProviderModels(provider, apiKey);
    setFetchBusy(false);
    setModels(res.models);
    if (!res.models.some((m) => m.id === selectedModel)) {
      setSelectedModel(res.models[0]?.id ?? "");
    }
    setFetchNote(
      res.live
        ? `Fetched ${res.models.length} live models from ${PROVIDERS[provider].name}.`
        : res.warning ?? "Loaded curated fallback models."
    );
  };

  const toggleCheckStep = (id: string) => {
    setCheckedSteps((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const persistAndGo = (destination: "/studio" | "/create" | "/paper?demo=1") => {
    const prev = loadProfile();
    const cleanName = normalizeFirstName(firstName);
    const nextProfile: UserProfile = {
      ...prev,
      firstName: cleanName,
      onboardingComplete: true,
      mode,
      provider,
      apiKeys: {
        ...prev.apiKeys,
        ...(mode === "api" && apiKey.trim() ? { [provider]: apiKey.trim() } : {}),
      },
      fetchedModels: {
        ...prev.fetchedModels,
        ...(models.length > 0 ? { [provider]: models } : {}),
      },
      selectedModels: {
        ...prev.selectedModels,
        ...(mode === "api" && selectedModel ? { [provider]: selectedModel } : {}),
      },
      agentChecklistDone: {
        ...prev.agentChecklistDone,
        [provider]: checkedSteps,
      },
      updatedAt: Date.now(),
    };
    saveProfile(nextProfile);
    const prevPrefs = loadReaderPrefs();
    saveReaderPrefs({
      ...prevPrefs,
      fontFamily,
      timeFormat,
      securityEnabled,
    });
    router.push(destination);
  };

  const providerMeta = PROVIDERS[provider];
  const displayFirst = normalizeFirstName(firstName) || "Alex";
  const allStepsChecked = providerMeta.mobileSteps.every((s) =>
    checkedSteps.includes(s.id)
  );
  const checklistPct = Math.round(
    (checkedSteps.filter((id) => providerMeta.mobileSteps.some((s) => s.id === id)).length /
      Math.max(providerMeta.mobileSteps.length, 1)) *
      100
  );

  const availableModels = useMemo(() => {
    const list = models.length > 0 ? models : providerMeta.fallbackModels;
    const q = modelSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) => m.label.toLowerCase().includes(q) || m.id.toLowerCase().includes(q)
    );
  }, [models, providerMeta.fallbackModels, modelSearch]);

  const progressPct = ((step - 1) / (STEP_ITEMS.length - 1)) * 100;

  return (
    <>
      <SiteHeader />
      <main
        id="main-content"
        className="container"
        style={{ maxWidth: "820px", paddingBlock: "32px 84px" }}
      >
        {/* Animated Step Progress Rail */}
        <nav aria-label="Setup progress" style={{ marginBottom: "28px" }}>
          <div
            style={{
              height: "4px",
              borderRadius: "var(--radius-pill)",
              background: "var(--border)",
              overflow: "hidden",
              marginBottom: "14px",
            }}
          >
            <motion.div
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              style={{
                height: "100%",
                background: "var(--accent)",
                borderRadius: "var(--radius-pill)",
              }}
            />
          </div>
          <ol
            style={{
              listStyle: "none",
              padding: 0,
              display: "flex",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            {STEP_ITEMS.map((item) => {
              const active = step === item.id;
              const done = step > item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={active ? "step" : undefined}
                    onClick={() => setStep(item.id)}
                    className={`chip ${active ? "chip-accent" : done ? "chip-success" : ""}`}
                    style={{ cursor: "pointer", padding: "7px 14px" }}
                  >
                    {done ? <Check size={13} aria-hidden="true" /> : null}
                    {item.id}. {item.label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <AnimatePresence mode="wait">
          {/* STEP 1: First Name & Interactive Privacy Architecture */}
          {step === 1 ? (
            <motion.section
              key="step-1"
              className="surface-card"
              style={{
                padding: "clamp(24px, 4.5vw, 44px)",
                display: "flex",
                flexDirection: "column",
                gap: "24px",
              }}
              initial={{ opacity: 0, y: 14, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.99 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <span className="eyebrow">Step 1 · Zero-Leak Privacy</span>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{
                    fontSize: "clamp(1.8rem, 3.8vw, 2.5rem)",
                    fontWeight: 710,
                    marginTop: "8px",
                    letterSpacing: "-0.025em",
                  }}
                >
                  What first name should Vellum call you?
                </h1>
                <p
                  className="field-hint"
                  style={{ marginTop: "8px", fontSize: "0.98rem", maxWidth: "56ch" }}
                >
                  Type only your first name. It stays locked inside this browser’s{" "}
                  <span className="mono">localStorage</span> and is{" "}
                  <strong>never transmitted</strong> to Claude, ChatGPT, or Gemini.
                </p>
              </div>

              <div className="field-group">
                <label htmlFor="onboard-first-name" className="field-label">
                  First name only
                </label>
                <input
                  id="onboard-first-name"
                  type="text"
                  autoComplete="given-name"
                  placeholder="e.g. Priya"
                  value={firstName}
                  onChange={(e) => setFirstName(normalizeFirstName(e.target.value))}
                  style={{ maxWidth: "340px", fontSize: "1.1rem", padding: "12px 16px" }}
                />
                <span className="field-hint">
                  If you paste a full name, Vellum automatically trims it to the first word only.
                </span>
              </div>

              {/* Interactive Privacy Flow Diagram */}
              <div
                style={{
                  padding: "18px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--paper)",
                  border: "1px solid var(--border-strong)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                  }}
                >
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontWeight: 620,
                      fontSize: "0.86rem",
                      color: "var(--success)",
                    }}
                  >
                    <ShieldCheck size={16} aria-hidden="true" />
                    Live &lt;name&gt; Privacy Exchange
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowRawPreview((v) => !v)}
                  >
                    {showRawPreview ? "Show Your Screen" : "Inspect AI Payload"}
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: "10px",
                    alignItems: "center",
                  }}
                >
                  <div
                    style={{
                      padding: "12px",
                      borderRadius: "var(--radius-sm)",
                      background: "var(--bg-subtle)",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div className="eyebrow" style={{ fontSize: "0.68rem" }}>
                      AI Provider Sees
                    </div>
                    <div className="mono" style={{ fontSize: "0.82rem", marginTop: "4px" }}>
                      <span className="token-badge">&lt;name&gt;</span>
                    </div>
                  </div>
                  <div
                    style={{
                      padding: "12px",
                      borderRadius: "var(--radius-sm)",
                      background: showRawPreview ? "var(--bg-subtle)" : "var(--success-soft)",
                      border: `1px solid ${showRawPreview ? "var(--border)" : "var(--success)"}`,
                    }}
                  >
                    <div className="eyebrow" style={{ fontSize: "0.68rem" }}>
                      {showRawPreview ? "Raw Reply from AI" : "Hydrated on Your Device"}
                    </div>
                    <div className="mono" style={{ fontSize: "0.82rem", marginTop: "4px" }}>
                      {showRawPreview
                        ? `"Ready, <name>. Begin Section I."`
                        : `"Ready, ${displayFirst}. Begin Section I."`}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => setStep(2)}
                >
                  Continue to Provider
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {/* STEP 2: Provider Cards + Mobile Checklist OR API Key + Searchable Model Picker */}
          {step === 2 ? (
            <motion.section
              key="step-2"
              className="surface-card"
              style={{
                padding: "clamp(24px, 4.5vw, 44px)",
                display: "flex",
                flexDirection: "column",
                gap: "22px",
              }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <span className="eyebrow">Step 2 · Provider &amp; Workflow</span>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{
                    fontSize: "clamp(1.7rem, 3.6vw, 2.3rem)",
                    fontWeight: 700,
                    marginTop: "8px",
                  }}
                >
                  Choose your AI companion, {displayFirst}
                </h1>
                <p className="field-hint" style={{ marginTop: "6px", fontSize: "0.95rem" }}>
                  Pick Claude, ChatGPT, or Gemini — then choose free mobile chat checklists or a
                  direct API key. The model picker lives only here and in Settings.
                </p>
              </div>

              {/* Provider Selector with Brand Tints */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                  gap: "12px",
                }}
              >
                {PROVIDER_LIST.map((item) => {
                  const selected = provider === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchProvider(item.id)}
                      style={{
                        textAlign: "left",
                        padding: "18px",
                        borderRadius: "var(--radius-md)",
                        border: `1.5px solid ${selected ? "var(--accent)" : "var(--border)"}`,
                        background: selected ? PROVIDER_TINT[item.id] : "var(--surface)",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        transition: "transform 0.15s ease, border-color 0.15s ease",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                        }}
                      >
                        <ProviderGlyph provider={item.id} size={24} />
                        {selected ? (
                          <CheckCircle2 size={17} color="var(--accent)" aria-hidden="true" />
                        ) : null}
                      </div>
                      <div style={{ fontWeight: 660, fontSize: "1.02rem" }}>{item.name}</div>
                      <div className="field-hint" style={{ fontSize: "0.78rem" }}>
                        {item.company}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mode Switcher */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setMode("agent")}
                  style={{
                    textAlign: "left",
                    padding: "16px",
                    borderRadius: "var(--radius-md)",
                    border: `1.5px solid ${mode === "agent" ? "var(--ink)" : "var(--border)"}`,
                    background: mode === "agent" ? "var(--bg-subtle)" : "var(--surface)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <Smartphone size={18} aria-hidden="true" />
                  <div style={{ fontWeight: 640 }}>Mobile / Web Chat (Free)</div>
                  <div className="field-hint" style={{ fontSize: "0.82rem" }}>
                    Guided copy-paste checklist for {providerMeta.name} — no API key, no model
                    picker.
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setMode("api")}
                  style={{
                    textAlign: "left",
                    padding: "16px",
                    borderRadius: "var(--radius-md)",
                    border: `1.5px solid ${mode === "api" ? "var(--ink)" : "var(--border)"}`,
                    background: mode === "api" ? "var(--bg-subtle)" : "var(--surface)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                  }}
                >
                  <KeyRound size={18} aria-hidden="true" />
                  <div style={{ fontWeight: 640 }}>Direct API Key (BYOK)</div>
                  <div className="field-hint" style={{ fontSize: "0.82rem" }}>
                    Fetch live {providerMeta.name} models right here and generate or check in one
                    click.
                  </div>
                </button>
              </div>

              {/* Mode Body */}
              {mode === "agent" ? (
                <div
                  style={{
                    padding: "18px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border)",
                    background: "var(--bg-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "10px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <h2 style={{ fontSize: "1.05rem", fontWeight: 640 }}>
                        {providerMeta.name} Mobile Chat Checklist
                      </h2>
                      <p className="field-hint" style={{ marginTop: "2px" }}>
                        Tick off each step so you know the workflow without skimming any code.
                      </p>
                    </div>
                    <span className="chip mono">{checklistPct}% done</span>
                  </div>
                  <div
                    style={{
                      height: "5px",
                      borderRadius: "var(--radius-pill)",
                      background: "var(--border)",
                      overflow: "hidden",
                    }}
                  >
                    <motion.div
                      animate={{ width: `${checklistPct}%` }}
                      style={{
                        height: "100%",
                        background: allStepsChecked ? "var(--success)" : "var(--accent)",
                      }}
                    />
                  </div>
                  <ol
                    style={{
                      listStyle: "none",
                      padding: 0,
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    {providerMeta.mobileSteps.map((s, idx) => {
                      const done = checkedSteps.includes(s.id);
                      return (
                        <li key={s.id}>
                          <label
                            style={{
                              display: "flex",
                              gap: "10px",
                              alignItems: "flex-start",
                              padding: "10px 12px",
                              borderRadius: "var(--radius-sm)",
                              border: `1px solid ${done ? "var(--success)" : "var(--border)"}`,
                              background: done ? "var(--success-soft)" : "var(--surface)",
                              cursor: "pointer",
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={done}
                              onChange={() => toggleCheckStep(s.id)}
                              style={{ marginTop: "3px" }}
                            />
                            <div>
                              <div style={{ fontWeight: 590, fontSize: "0.9rem" }}>
                                {idx + 1}. {s.title}
                              </div>
                              <div
                                className="field-hint"
                                style={{ fontSize: "0.8rem", marginTop: "2px" }}
                              >
                                {s.detail}
                              </div>
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : (
                <div
                  style={{
                    padding: "18px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border)",
                    background: "var(--bg-subtle)",
                    display: "flex",
                    flexDirection: "column",
                    gap: "14px",
                  }}
                >
                  <div className="field-group">
                    <label htmlFor="onboard-api-key" className="field-label">
                      {providerMeta.name} API Key
                    </label>
                    <span className="field-hint">{providerMeta.corsNote}</span>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <div style={{ position: "relative", flex: "1 1 240px", display: "flex" }}>
                        <input
                          id="onboard-api-key"
                          type={showKey ? "text" : "password"}
                          autoComplete="off"
                          spellCheck={false}
                          className="mono"
                          placeholder={providerMeta.keyPlaceholder}
                          value={apiKey}
                          onChange={(e) => setApiKey(e.target.value)}
                          style={{ inlineSize: "100%", paddingRight: "46px" }}
                        />
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label={showKey ? "Hide API key" : "Show API key"}
                          aria-pressed={showKey}
                          onClick={() => setShowKey((v) => !v)}
                          style={{
                            position: "absolute",
                            insetInlineEnd: "4px",
                            insetBlockStart: "50%",
                            transform: "translateY(-50%)",
                            padding: 0,
                            inlineSize: "34px",
                            minBlockSize: "34px",
                          }}
                        >
                          {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      <button
                        type="button"
                        className="btn btn-accent"
                        disabled={fetchBusy}
                        onClick={() => void handleFetchModels()}
                      >
                        <RefreshCw size={14} aria-hidden="true" />
                        {fetchBusy ? "Fetching…" : "Fetch Models"}
                      </button>
                    </div>
                  </div>

                  {fetchNote ? (
                    <p role="status" className="field-hint" style={{ color: "var(--ink)" }}>
                      {fetchNote}
                    </p>
                  ) : null}

                  <div className="field-group">
                    <label htmlFor="onboard-model-search" className="field-label">
                      Filter fetched models
                    </label>
                    <div style={{ position: "relative" }}>
                      <Search
                        size={14}
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          insetInlineStart: "12px",
                          insetBlockStart: "50%",
                          transform: "translateY(-50%)",
                          color: "var(--ink-3)",
                        }}
                      />
                      <input
                        id="onboard-model-search"
                        type="search"
                        placeholder="Search model name or ID…"
                        value={modelSearch}
                        onChange={(e) => setModelSearch(e.target.value)}
                        style={{ inlineSize: "100%", paddingInlineStart: "34px" }}
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <label htmlFor="onboard-model-picker" className="field-label">
                      Select Model (picker lives only here &amp; in Settings)
                    </label>
                    <select
                      id="onboard-model-picker"
                      className="mono"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                    >
                      <option value="">— Fetch models or choose default —</option>
                      {availableModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} ({m.id}){m.source === "live" ? " · live" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => setStep(3)}
                >
                  Personalize Math &amp; Feel
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {/* STEP 3: Live KaTeX Math Preview + Typography + Timer Format + Exam Shield */}
          {step === 3 ? (
            <motion.section
              key="step-3"
              className="surface-card"
              style={{
                padding: "clamp(24px, 4.5vw, 44px)",
                display: "flex",
                flexDirection: "column",
                gap: "22px",
              }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <span className="eyebrow">Step 3 · Paper Aesthetics &amp; Integrity</span>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{
                    fontSize: "clamp(1.7rem, 3.6vw, 2.3rem)",
                    fontWeight: 700,
                    marginTop: "8px",
                  }}
                >
                  Tune your reading room
                </h1>
                <p className="field-hint" style={{ marginTop: "6px", fontSize: "0.95rem" }}>
                  Vellum renders crisp offline LaTeX equations, dual section timers, and optional
                  exam-focus protection out of the box.
                </p>
              </div>

              {/* Live KaTeX Sample Sheet */}
              <div
                style={{
                  padding: "22px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--paper)",
                  border: "1px solid var(--border-strong)",
                  fontFamily:
                    fontFamily === "serif"
                      ? "var(--font-serif)"
                      : fontFamily === "mono"
                      ? "var(--font-mono)"
                      : "var(--font-sans)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "10px",
                    marginBottom: "10px",
                    flexWrap: "wrap",
                  }}
                >
                  <span className="eyebrow">Live Paper Preview</span>
                  <span className="chip mono">
                    <Clock size={12} aria-hidden="true" />{" "}
                    {timeFormat === "hh:mm:ss"
                      ? "01:15:00"
                      : timeFormat === "compact"
                      ? "1h 15m"
                      : "75:00"}
                  </span>
                </div>
                <p style={{ fontSize: "1.02rem", lineHeight: 1.65 }}>
                  <strong>(i)</strong> Evaluate the Gaussian integral and relate it to the normal
                  distribution normalization constant:
                </p>
                <div style={{ marginTop: "8px" }}>
                  <MathText text="$$\int_{-\infty}^{\infty} e^{-x^{2}}\,dx = \sqrt{\pi} \quad\Longrightarrow\quad \frac{1}{\sqrt{2\pi}}\int_{-\infty}^{\infty} e^{-\frac{x^2}{2}}\,dx = 1$$" />
                </div>
              </div>

              {/* Preferences Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                }}
              >
                <div className="field-group">
                  <span className="field-label">Default Paper Font</span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {(
                      [
                        { id: "serif", label: "Serif" },
                        { id: "sans", label: "Sans" },
                        { id: "mono", label: "Mono" },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className={`btn btn-sm ${fontFamily === f.id ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => setFontFamily(f.id)}
                        style={{ flex: 1 }}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="field-group">
                  <span className="field-label">Default Timer Format</span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {(
                      [
                        { id: "mm:ss", label: "MM:SS" },
                        { id: "hh:mm:ss", label: "HH:MM:SS" },
                        { id: "compact", label: "1h 15m" },
                      ] as const
                    ).map((tf) => (
                      <button
                        key={tf.id}
                        type="button"
                        className={`btn btn-sm mono ${timeFormat === tf.id ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => setTimeFormat(tf.id)}
                        style={{ flex: 1 }}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label
                style={{
                  display: "flex",
                  gap: "12px",
                  alignItems: "flex-start",
                  padding: "14px 16px",
                  borderRadius: "var(--radius-md)",
                  border: `1px solid ${securityEnabled ? "var(--accent)" : "var(--border)"}`,
                  background: securityEnabled ? "var(--accent-soft)" : "var(--bg-subtle)",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={securityEnabled}
                  onChange={(e) => setSecurityEnabled(e.target.checked)}
                  style={{ marginTop: "4px" }}
                />
                <div>
                  <div style={{ fontWeight: 620, display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <Lock size={14} aria-hidden="true" /> Enable Exam Focus Shield by default
                  </div>
                  <p className="field-hint" style={{ fontSize: "0.82rem", marginTop: "2px" }}>
                    Disables text selection &amp; copy on prompts, blurs on tab switch or screenshot
                    chords, and displays a subtle session watermark (answers remain editable).
                  </p>
                </div>
              </label>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => setStep(4)}
                >
                  Open Launch Pad
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {/* STEP 4: 3-Door Launch Pad */}
          {step === 4 ? (
            <motion.section
              key="step-4"
              className="surface-card"
              style={{
                padding: "clamp(24px, 4.5vw, 44px)",
                display: "flex",
                flexDirection: "column",
                gap: "24px",
              }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <span className="eyebrow">All Set</span>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{
                    fontSize: "clamp(1.8rem, 3.8vw, 2.5rem)",
                    fontWeight: 710,
                    marginTop: "8px",
                  }}
                >
                  Welcome to Vellum, {displayFirst}.
                </h1>
                <p className="field-hint" style={{ marginTop: "6px", fontSize: "0.96rem" }}>
                  Everything is saved locally on this device. Choose where you’d like to begin:
                </p>
              </div>

              <dl
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "12px",
                  padding: "16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                }}
              >
                <div>
                  <dt className="field-hint">Local Name</dt>
                  <dd style={{ fontWeight: 620, marginTop: "2px" }}>
                    {displayFirst}{" "}
                    <span className="token-badge" style={{ fontSize: "0.72rem" }}>
                      &lt;name&gt;
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="field-hint">Provider</dt>
                  <dd
                    style={{
                      fontWeight: 620,
                      marginTop: "2px",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                  >
                    <ProviderGlyph provider={provider} size={15} />
                    {providerMeta.name}
                  </dd>
                </div>
                <div>
                  <dt className="field-hint">Workflow</dt>
                  <dd style={{ fontWeight: 620, marginTop: "2px" }}>
                    {mode === "api" ? "BYOK API" : "Mobile Chat"}
                  </dd>
                </div>
                <div>
                  <dt className="field-hint">Timer &amp; Shield</dt>
                  <dd className="mono" style={{ fontWeight: 620, marginTop: "2px", fontSize: "0.86rem" }}>
                    {timeFormat} · {securityEnabled ? "On" : "Off"}
                  </dd>
                </div>
              </dl>

              {/* 3 Entry Doors */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "12px",
                }}
              >
                <button
                  type="button"
                  onClick={() => persistAndGo("/studio")}
                  className="surface-card"
                  style={{
                    textAlign: "left",
                    padding: "20px",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                    borderColor: "var(--accent)",
                    background: "var(--accent-soft)",
                  }}
                >
                  <Sparkles size={20} color="var(--accent)" aria-hidden="true" />
                  <div style={{ fontWeight: 670, fontSize: "1.02rem" }}>AI Paper Studio</div>
                  <p className="field-hint" style={{ fontSize: "0.82rem" }}>
                    Generate custom exams from syllabus PDFs, past papers, or formula marking rules.
                  </p>
                  <span style={{ fontWeight: 600, fontSize: "0.84rem", color: "var(--accent)", marginTop: "auto" }}>
                    Open AI Studio →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => persistAndGo("/create")}
                  className="surface-card"
                  style={{
                    textAlign: "left",
                    padding: "20px",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <PenSquare size={20} color="var(--ink)" aria-hidden="true" />
                  <div style={{ fontWeight: 670, fontSize: "1.02rem" }}>Human Paper Builder</div>
                  <p className="field-hint" style={{ fontSize: "0.82rem" }}>
                    Kahoot-style card editor with live LaTeX preview, Roman sub-parts &amp; your own solutions.
                  </p>
                  <span style={{ fontWeight: 600, fontSize: "0.84rem", color: "var(--ink)", marginTop: "auto" }}>
                    Build Manually →
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => persistAndGo("/paper?demo=1")}
                  className="surface-card"
                  style={{
                    textAlign: "left",
                    padding: "20px",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "10px",
                  }}
                >
                  <BookOpen size={20} color="var(--success)" aria-hidden="true" />
                  <div style={{ fontWeight: 670, fontSize: "1.02rem" }}>Sample Math Paper</div>
                  <p className="field-hint" style={{ fontSize: "0.82rem" }}>
                    Try KaTeX equations, Roman sub-parts, dual timers, anti-select shield &amp; hybrid grading.
                  </p>
                  <span style={{ fontWeight: 600, fontSize: "0.84rem", color: "var(--success)", marginTop: "auto" }}>
                    Explore Demo →
                  </span>
                </button>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(3)}>
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back
                </button>
              </div>
            </motion.section>
          ) : null}
        </AnimatePresence>
      </main>
    </>
  );
}
