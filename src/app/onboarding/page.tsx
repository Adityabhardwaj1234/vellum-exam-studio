"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FolderOpen,
  Globe,
  KeyRound,
  Lock,
  PenSquare,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ProviderGlyph } from "@/components/ProviderGlyph";
import { MathText } from "@/components/MathText";
import {
  AppLanguage,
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
import {
  LANGUAGES,
  broadcastLanguageChange,
  getUiStrings,
  resolveLanguage,
} from "@/lib/i18n";

type StepId = 1 | 2 | 3 | 4 | 5;

const PROVIDER_TINT: Record<ProviderId, string> = {
  claude: "rgba(217, 119, 87, 0.12)",
  openai: "rgba(16, 163, 127, 0.11)",
  gemini: "rgba(66, 133, 244, 0.12)",
};

export default function OnboardingPage() {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<StepId>(1);
  const [langIdx, setLangIdx] = useState(0);
  const [uiLanguage, setUiLanguage] = useState<AppLanguage>("en");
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

  const t = getUiStrings(uiLanguage);

  // Smooth glowing swipe cycling across languages on Step 1
  useEffect(() => {
    if (step !== 1) return;
    const id = window.setInterval(() => {
      setLangIdx((i) => (i + 1) % LANGUAGES.length);
    }, 2400);
    return () => window.clearInterval(id);
  }, [step]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = loadProfile();
      const chosen = resolveLanguage(p.uiLanguage);
      setUiLanguage(chosen);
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

  const selectLanguage = (code: AppLanguage) => {
    setUiLanguage(code);
    const prev = loadProfile();
    saveProfile({ ...prev, uiLanguage: code, defaultPaperLanguage: code });
    broadcastLanguageChange(code);
  };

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
      uiLanguage,
      defaultPaperLanguage: prev.defaultPaperLanguage ?? uiLanguage,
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
    broadcastLanguageChange(uiLanguage);
    const prevPrefs = loadReaderPrefs();
    saveReaderPrefs({ ...prevPrefs, fontFamily, timeFormat, securityEnabled });
    router.push(destination);
  };

  const stepItems: Array<{ id: StepId; label: string }> = [
    { id: 1, label: t.onboarding.stepLang },
    { id: 2, label: t.onboarding.stepName },
    { id: 3, label: t.onboarding.stepProvider },
    { id: 4, label: t.onboarding.stepFeel },
    { id: 5, label: t.onboarding.stepTour },
  ];

  const activeSwipeLang = LANGUAGES[langIdx];
  const providerMeta = PROVIDERS[provider];
  const displayFirst = normalizeFirstName(firstName) || "Alex";
  const allStepsChecked = providerMeta.mobileSteps.every((s) => checkedSteps.includes(s.id));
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

  const progressPct = ((step - 1) / (stepItems.length - 1)) * 100;

  return (
    <>
      <SiteHeader />
      <main id="main-content" className="container" style={{ maxWidth: "860px", paddingBlock: "28px 88px" }}>
        {/* Progress Rail */}
        <nav aria-label="Setup progress" style={{ marginBottom: "24px" }}>
          <div style={{ height: "4px", borderRadius: "var(--radius-pill)", background: "var(--border)", overflow: "hidden", marginBottom: "14px" }}>
            <motion.div
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              style={{ height: "100%", background: "var(--accent)", borderRadius: "var(--radius-pill)" }}
            />
          </div>
          <ol style={{ listStyle: "none", padding: 0, display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {stepItems.map((item) => {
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
          {/* STEP 1: Primary Language with Colorful Glowing Animated Swipe + Pointer */}
          {step === 1 ? (
            <motion.section
              key="step-lang"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 44px)", display: "flex", flexDirection: "column", gap: "22px" }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <div className="lang-glow-aura" style={{ textAlign: "center", overflow: "hidden" }}>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
                  <Globe size={15} color="var(--accent)" aria-hidden="true" />
                  <span className="eyebrow">Vellum · Multilingual Studio</span>
                </div>

                <div style={{ minHeight: "88px", display: "grid", placeItems: "center" }}>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeSwipeLang.code}
                      initial={{ opacity: 0, x: 42, filter: "blur(6px)" }}
                      animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                      exit={{ opacity: 0, x: -42, filter: "blur(6px)" }}
                      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                      dir={activeSwipeLang.dir}
                    >
                      <h1
                        ref={headingRef}
                        tabIndex={-1}
                        className="glow-lang-text"
                        style={{
                          fontSize: "clamp(2.1rem, 5.2vw, 3.2rem)",
                          fontWeight: 800,
                          letterSpacing: "-0.03em",
                          lineHeight: 1.15,
                        }}
                      >
                        {activeSwipeLang.greeting} · {activeSwipeLang.nativeName}
                      </h1>
                      <p style={{ marginTop: "6px", fontWeight: 560, color: "var(--ink-2)", fontSize: "0.98rem" }}>
                        {activeSwipeLang.promptPhrase}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              <p className="field-hint" style={{ textAlign: "center", fontSize: "0.92rem", maxWidth: "60ch", marginInline: "auto" }}>
                {t.onboarding.langSub}
              </p>

              {/* Animated Bouncing Pointer Prompt */}
              <div style={{ display: "flex", justifyContent: "center" }}>
                <div className="lang-pointer-bounce chip chip-accent" style={{ fontSize: "0.84rem", padding: "7px 16px" }}>
                  <ArrowDown size={15} aria-hidden="true" />
                  <span>{t.onboarding.pointerText}</span>
                  <ArrowDown size={15} aria-hidden="true" />
                </div>
              </div>

              {/* Interactive Language Cards */}
              <div
                role="radiogroup"
                aria-label="Primary app language"
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "10px",
                }}
              >
                {LANGUAGES.map((item) => {
                  const selected = uiLanguage === item.code;
                  return (
                    <button
                      key={item.code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => selectLanguage(item.code)}
                      dir={item.dir}
                      style={{
                        textAlign: "left",
                        padding: "14px 16px",
                        borderRadius: "var(--radius-md)",
                        border: `1.5px solid ${selected ? item.accent : "var(--border)"}`,
                        background: selected ? `${item.accent}18` : "var(--surface)",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                        boxShadow: selected ? `0 0 0 3px ${item.accent}22` : "none",
                        transition: "transform 0.15s ease, border-color 0.15s ease",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                        <span style={{ fontWeight: 700, fontSize: "1.02rem" }}>{item.nativeName}</span>
                        {selected ? <CheckCircle2 size={16} color={item.accent} aria-hidden="true" /> : null}
                      </div>
                      <span className="field-hint" style={{ fontSize: "0.76rem" }}>
                        {item.name} · {item.greeting}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep(2)}>
                  {t.onboarding.continueToName}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {/* STEP 2: First Name & Privacy Exchange */}
          {step === 2 ? (
            <motion.section
              key="step-name"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 44px)", display: "flex", flexDirection: "column", gap: "22px" }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <div>
                <span className="eyebrow">Step 2 · Zero-Leak Privacy</span>
                <h1 ref={headingRef} tabIndex={-1} style={{ fontSize: "clamp(1.75rem, 3.6vw, 2.35rem)", fontWeight: 710, marginTop: "8px" }}>
                  {t.onboarding.nameTitle}
                </h1>
                <p className="field-hint" style={{ marginTop: "8px", fontSize: "0.95rem" }}>
                  {t.onboarding.nameSub}
                </p>
              </div>

              <div className="field-group">
                <label htmlFor="onboard-first-name" className="field-label">{t.onboarding.stepName}</label>
                <input
                  id="onboard-first-name"
                  type="text"
                  autoComplete="given-name"
                  placeholder="e.g. Priya"
                  value={firstName}
                  onChange={(e) => setFirstName(normalizeFirstName(e.target.value))}
                  style={{ maxWidth: "340px", fontSize: "1.1rem", padding: "12px 16px" }}
                />
              </div>

              <div style={{ padding: "16px", borderRadius: "var(--radius-md)", background: "var(--paper)", border: "1px solid var(--border-strong)", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 620, fontSize: "0.86rem", color: "var(--success)" }}>
                    <ShieldCheck size={16} aria-hidden="true" /> Live &lt;name&gt; Privacy Exchange
                  </span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowRawPreview((v) => !v)}>
                    {showRawPreview ? "Show Your Screen" : "Inspect AI Payload"}
                  </button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "10px" }}>
                  <div style={{ padding: "12px", borderRadius: "var(--radius-sm)", background: "var(--bg-subtle)", border: "1px solid var(--border)" }}>
                    <div className="eyebrow" style={{ fontSize: "0.68rem" }}>AI Sees</div>
                    <div className="mono" style={{ fontSize: "0.82rem", marginTop: "4px" }}><span className="token-badge">&lt;name&gt;</span></div>
                  </div>
                  <div style={{ padding: "12px", borderRadius: "var(--radius-sm)", background: showRawPreview ? "var(--bg-subtle)" : "var(--success-soft)", border: `1px solid ${showRawPreview ? "var(--border)" : "var(--success)"}` }}>
                    <div className="eyebrow" style={{ fontSize: "0.68rem" }}>{showRawPreview ? "Raw Reply" : "Your Screen"}</div>
                    <div className="mono" style={{ fontSize: "0.82rem", marginTop: "4px" }}>
                      {showRawPreview ? `"Ready, <name>."` : `"Ready, ${displayFirst}."`}
                    </div>
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>
                  <ArrowLeft size={15} aria-hidden="true" /> {t.common.back}
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep(3)}>
                  {t.common.next} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {/* STEP 3: Provider & Mode */}
          {step === 3 ? (
            <motion.section
              key="step-provider"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 44px)", display: "flex", flexDirection: "column", gap: "20px" }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <div>
                <span className="eyebrow">Step 3 · AI Provider &amp; API Key</span>
                <h1 ref={headingRef} tabIndex={-1} style={{ fontSize: "clamp(1.7rem, 3.6vw, 2.25rem)", fontWeight: 700, marginTop: "8px" }}>
                  {t.onboarding.providerTitle}, {displayFirst}
                </h1>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))", gap: "12px" }}>
                {PROVIDER_LIST.map((item) => {
                  const selected = provider === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => switchProvider(item.id)}
                      style={{
                        textAlign: "left",
                        padding: "16px",
                        borderRadius: "var(--radius-md)",
                        border: `1.5px solid ${selected ? "var(--accent)" : "var(--border)"}`,
                        background: selected ? PROVIDER_TINT[item.id] : "var(--surface)",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <ProviderGlyph provider={item.id} size={22} />
                        {selected ? <CheckCircle2 size={16} color="var(--accent)" aria-hidden="true" /> : null}
                      </div>
                      <div style={{ fontWeight: 660 }}>{item.name}</div>
                      <div className="field-hint" style={{ fontSize: "0.76rem" }}>{item.company}</div>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
                <button
                  type="button"
                  onClick={() => setMode("agent")}
                  style={{
                    textAlign: "left",
                    padding: "14px",
                    borderRadius: "var(--radius-md)",
                    border: `1.5px solid ${mode === "agent" ? "var(--ink)" : "var(--border)"}`,
                    background: mode === "agent" ? "var(--bg-subtle)" : "var(--surface)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px",
                  }}
                >
                  <Smartphone size={17} aria-hidden="true" />
                  <div style={{ fontWeight: 640 }}>Mobile / Web Chat (Free)</div>
                  <div className="field-hint" style={{ fontSize: "0.8rem" }}>Zero API key required.</div>
                </button>
                <button
                  type="button"
                  onClick={() => setMode("api")}
                  style={{
                    textAlign: "left",
                    padding: "14px",
                    borderRadius: "var(--radius-md)",
                    border: `1.5px solid ${mode === "api" ? "var(--ink)" : "var(--border)"}`,
                    background: mode === "api" ? "var(--bg-subtle)" : "var(--surface)",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px",
                  }}
                >
                  <KeyRound size={17} aria-hidden="true" />
                  <div style={{ fontWeight: 640 }}>Direct API Key (BYOK)</div>
                  <div className="field-hint" style={{ fontSize: "0.8rem" }}>Live model picker &amp; voice transcription.</div>
                </button>
              </div>

              {mode === "agent" ? (
                <div style={{ padding: "16px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "var(--bg-subtle)", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <strong style={{ fontSize: "0.94rem" }}>{providerMeta.name} Checklist</strong>
                    <span className="chip mono">{checklistPct}%</span>
                  </div>
                  <div style={{ height: "4px", borderRadius: "var(--radius-pill)", background: "var(--border)", overflow: "hidden" }}>
                    <motion.div animate={{ width: `${checklistPct}%` }} style={{ height: "100%", background: allStepsChecked ? "var(--success)" : "var(--accent)" }} />
                  </div>
                  {providerMeta.mobileSteps.map((s, idx) => {
                    const done = checkedSteps.includes(s.id);
                    return (
                      <label key={s.id} style={{ display: "flex", gap: "10px", alignItems: "flex-start", padding: "9px 12px", borderRadius: "var(--radius-sm)", border: `1px solid ${done ? "var(--success)" : "var(--border)"}`, background: done ? "var(--success-soft)" : "var(--surface)", cursor: "pointer" }}>
                        <input type="checkbox" checked={done} onChange={() => toggleCheckStep(s.id)} style={{ marginTop: "3px" }} />
                        <span style={{ fontSize: "0.86rem" }}><strong>{idx + 1}. {s.title}</strong> — <span className="field-hint">{s.detail}</span></span>
                      </label>
                    );
                  })}
                </div>
              ) : (
                <div style={{ padding: "16px", borderRadius: "var(--radius-md)", border: "1px solid var(--border)", background: "var(--bg-subtle)", display: "flex", flexDirection: "column", gap: "12px" }}>
                  <div className="field-group">
                    <label htmlFor="onboard-api-key" className="field-label">{providerMeta.name} API Key</label>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <div style={{ position: "relative", flex: "1 1 220px", display: "flex" }}>
                        <input id="onboard-api-key" type={showKey ? "text" : "password"} autoComplete="off" spellCheck={false} className="mono" placeholder={providerMeta.keyPlaceholder} value={apiKey} onChange={(e) => setApiKey(e.target.value)} style={{ inlineSize: "100%", paddingRight: "44px" }} />
                        <button type="button" className="btn btn-ghost btn-sm" aria-label={showKey ? "Hide API key" : "Show API key"} onClick={() => setShowKey((v) => !v)} style={{ position: "absolute", insetInlineEnd: "4px", insetBlockStart: "50%", transform: "translateY(-50%)", padding: 0, inlineSize: "34px", minBlockSize: "34px" }}>
                          {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      <button type="button" className="btn btn-accent" disabled={fetchBusy} onClick={() => void handleFetchModels()}>
                        <RefreshCw size={14} aria-hidden="true" /> {fetchBusy ? "Fetching…" : "Fetch Models"}
                      </button>
                    </div>
                  </div>
                  {fetchNote ? <p role="status" className="field-hint">{fetchNote}</p> : null}
                  <div className="field-group">
                    <label htmlFor="onboard-model-search" className="field-label">Filter models</label>
                    <div style={{ position: "relative" }}>
                      <Search size={14} aria-hidden="true" style={{ position: "absolute", insetInlineStart: "12px", insetBlockStart: "50%", transform: "translateY(-50%)", color: "var(--ink-3)" }} />
                      <input id="onboard-model-search" type="search" placeholder="Search…" value={modelSearch} onChange={(e) => setModelSearch(e.target.value)} style={{ inlineSize: "100%", paddingInlineStart: "34px" }} />
                    </div>
                  </div>
                  <select id="onboard-model-picker" className="mono" value={selectedModel} onChange={(e) => setSelectedModel(e.target.value)}>
                    <option value="">— Select model —</option>
                    {availableModels.map((m) => (
                      <option key={m.id} value={m.id}>{m.label} ({m.id})</option>
                    ))}
                  </select>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
                  <ArrowLeft size={15} aria-hidden="true" /> {t.common.back}
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep(4)}>
                  {t.common.next} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {/* STEP 4: Math, Timer & Shield */}
          {step === 4 ? (
            <motion.section
              key="step-feel"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 44px)", display: "flex", flexDirection: "column", gap: "20px" }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <div>
                <span className="eyebrow">Step 4 · Paper Feel</span>
                <h1 ref={headingRef} tabIndex={-1} style={{ fontSize: "clamp(1.7rem, 3.6vw, 2.25rem)", fontWeight: 700, marginTop: "8px" }}>
                  {t.onboarding.feelTitle}
                </h1>
              </div>

              <div style={{ padding: "20px", borderRadius: "var(--radius-md)", background: "var(--paper)", border: "1px solid var(--border-strong)", fontFamily: fontFamily === "serif" ? "var(--font-serif)" : fontFamily === "mono" ? "var(--font-mono)" : "var(--font-sans)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                  <span className="eyebrow">KaTeX Live Math</span>
                  <span className="chip mono">
                    <Clock size={12} aria-hidden="true" /> {timeFormat === "hh:mm:ss" ? "01:15:00" : timeFormat === "compact" ? "1h 15m" : "75:00"}
                  </span>
                </div>
                <MathText text="$$\int_{-\infty}^{\infty} e^{-x^{2}}\,dx = \sqrt{\pi}$$" />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
                <div className="field-group">
                  <span className="field-label">Font</span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {(["serif", "sans", "mono"] as const).map((f) => (
                      <button key={f} type="button" className={`btn btn-sm ${fontFamily === f ? "btn-primary" : "btn-secondary"}`} onClick={() => setFontFamily(f)} style={{ flex: 1, textTransform: "capitalize" }}>{f}</button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <span className="field-label">Timer Format</span>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {([["mm:ss", "MM:SS"], ["hh:mm:ss", "HH:MM:SS"], ["compact", "1h 15m"]] as [TimeFormat, string][]).map(([id, label]) => (
                      <button key={id} type="button" className={`btn btn-sm mono ${timeFormat === id ? "btn-primary" : "btn-secondary"}`} onClick={() => setTimeFormat(id)} style={{ flex: 1 }}>{label}</button>
                    ))}
                  </div>
                </div>
              </div>

              <label style={{ display: "flex", gap: "10px", alignItems: "center", padding: "12px 14px", borderRadius: "var(--radius-md)", border: `1px solid ${securityEnabled ? "var(--accent)" : "var(--border)"}`, background: securityEnabled ? "var(--accent-soft)" : "var(--bg-subtle)", cursor: "pointer" }}>
                <input type="checkbox" checked={securityEnabled} onChange={(e) => setSecurityEnabled(e.target.checked)} />
                <span style={{ fontWeight: 600, fontSize: "0.9rem", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <Lock size={14} aria-hidden="true" /> Enable Focus Shield (anti-select, copy lock, blur shield)
                </span>
              </label>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(3)}>
                  <ArrowLeft size={15} aria-hidden="true" /> {t.common.back}
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep(5)}>
                  {t.common.next} <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {/* STEP 5: App Navigation Tour + How to Create in Both Studios + Launch Pad */}
          {step === 5 ? (
            <motion.section
              key="step-tour"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 44px)", display: "flex", flexDirection: "column", gap: "22px" }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <div>
                <span className="eyebrow">Step 5 · Quick Tour &amp; Launch</span>
                <h1 ref={headingRef} tabIndex={-1} style={{ fontSize: "clamp(1.75rem, 3.6vw, 2.35rem)", fontWeight: 710, marginTop: "8px" }}>
                  {t.onboarding.tourTitle}
                </h1>
                <p className="field-hint" style={{ marginTop: "6px", fontSize: "0.95rem" }}>
                  {t.onboarding.tourSub}
                </p>
              </div>

              {/* Navigation Map */}
              <div style={{ padding: "16px", borderRadius: "var(--radius-md)", background: "var(--bg-subtle)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: "10px" }}>
                <span className="eyebrow">{t.onboarding.navTitle}</span>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(155px, 1fr))", gap: "10px" }}>
                  {[
                    { icon: Sparkles, label: t.nav.aiStudio, desc: "Generate from syllabus, PDFs, or past papers." },
                    { icon: PenSquare, label: t.nav.buildPaper, desc: "Write cards & LaTeX yourself with live preview." },
                    { icon: FolderOpen, label: t.nav.library, desc: "Saved AI vs. Human papers & drafts." },
                    { icon: Settings, label: t.nav.settings, desc: "App language, API keys, models & backups." },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.label} style={{ padding: "12px", borderRadius: "var(--radius-sm)", background: "var(--surface)", border: "1px solid var(--border)" }}>
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 640, fontSize: "0.88rem" }}>
                          <Icon size={14} color="var(--accent)" aria-hidden="true" /> {item.label}
                        </div>
                        <p className="field-hint" style={{ fontSize: "0.75rem", marginTop: "4px" }}>{item.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Side-by-side Guide: AI vs Human Studios */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "12px" }}>
                <div style={{ padding: "16px", borderRadius: "var(--radius-md)", border: "1px solid var(--accent)", background: "var(--accent-soft)", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ fontWeight: 700, fontSize: "1rem", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <Sparkles size={16} color="var(--accent)" aria-hidden="true" /> {t.studios.aiGuideTitle}
                  </div>
                  <p className="field-hint" style={{ fontSize: "0.8rem", color: "var(--ink-2)" }}>{t.studios.aiGuideWhat}</p>
                  <ul style={{ margin: 0, paddingInlineStart: "18px", fontSize: "0.78rem", color: "var(--ink-2)", display: "flex", flexDirection: "column", gap: "3px" }}>
                    {t.studios.aiGuideSteps.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => persistAndGo("/studio")} style={{ marginTop: "auto" }}>
                    {t.onboarding.aiCardTitle} →
                  </button>
                </div>

                <div style={{ padding: "16px", borderRadius: "var(--radius-md)", border: "1px solid var(--border-strong)", background: "var(--surface)", display: "flex", flexDirection: "column", gap: "8px" }}>
                  <div style={{ fontWeight: 700, fontSize: "1rem", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <PenSquare size={16} aria-hidden="true" /> {t.studios.humanGuideTitle}
                  </div>
                  <p className="field-hint" style={{ fontSize: "0.8rem", color: "var(--ink-2)" }}>{t.studios.humanGuideWhat}</p>
                  <ul style={{ margin: 0, paddingInlineStart: "18px", fontSize: "0.78rem", color: "var(--ink-2)", display: "flex", flexDirection: "column", gap: "3px" }}>
                    {t.studios.humanGuideSteps.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => persistAndGo("/create")} style={{ marginTop: "auto" }}>
                    {t.onboarding.humanCardTitle} →
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(4)}>
                  <ArrowLeft size={15} aria-hidden="true" /> {t.common.back}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => persistAndGo("/paper?demo=1")}>
                  <BookOpen size={15} aria-hidden="true" /> {t.onboarding.sampleCardTitle} →
                </button>
              </div>
            </motion.section>
          ) : null}
        </AnimatePresence>
      </main>
    </>
  );
}
