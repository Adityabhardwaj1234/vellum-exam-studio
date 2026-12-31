"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ProviderGlyph } from "@/components/ProviderGlyph";
import {
  AppMode,
  ModelInfo,
  ProviderId,
  UserProfile,
} from "@/lib/types";
import { PROVIDER_LIST, PROVIDERS } from "@/lib/providers";
import { loadProfile, saveProfile } from "@/lib/storage";
import { normalizeFirstName } from "@/lib/privacy";
import { fetchProviderModels } from "@/lib/aiClient";

export default function OnboardingPage() {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [firstName, setFirstName] = useState("");
  const [mode, setMode] = useState<AppMode>("agent");
  const [provider, setProvider] = useState<ProviderId>("claude");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [fetchBusy, setFetchBusy] = useState(false);
  const [fetchNote, setFetchNote] = useState("");
  const [checkedSteps, setCheckedSteps] = useState<string[]>([]);
  const [showRawPreview, setShowRawPreview] = useState(true);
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

  const persistAndFinish = () => {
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
    router.push("/studio");
  };

  const providerMeta = PROVIDERS[provider];
  const displayFirst = normalizeFirstName(firstName) || "Alex";
  const allStepsChecked = providerMeta.mobileSteps.every((s) =>
    checkedSteps.includes(s.id)
  );

  return (
    <>
      <SiteHeader />
      <main id="main-content" className="container" style={{ maxWidth: "780px", paddingBlock: "36px 80px" }}>
        {/* Step Progress Indicator */}
        <nav aria-label="Setup progress" style={{ marginBottom: "28px" }}>
          <ol
            style={{
              listStyle: "none",
              padding: 0,
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            {[
              { id: 1, label: "1. First Name" },
              { id: 2, label: "2. Provider & Mode" },
              { id: 3, label: "3. Ready" },
            ].map((item) => {
              const active = step === item.id;
              const done = step > item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-current={active ? "step" : undefined}
                    onClick={() => setStep(item.id as 1 | 2 | 3)}
                    className={`chip ${active ? "chip-accent" : done ? "chip-success" : ""}`}
                    style={{ cursor: "pointer", padding: "7px 14px" }}
                  >
                    {done ? <Check size={13} aria-hidden="true" /> : null}
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <AnimatePresence mode="wait">
          {step === 1 ? (
            <motion.section
              key="step-1"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 42px)", display: "flex", flexDirection: "column", gap: "22px" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <span className="eyebrow">Privacy-First Setup</span>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{ fontSize: "clamp(1.7rem, 3.6vw, 2.3rem)", fontWeight: 690, marginTop: "8px" }}
                >
                  What first name should Vellum call you?
                </h1>
                <p className="field-hint" style={{ marginTop: "8px", fontSize: "0.96rem" }}>
                  Enter only your first name. It stays strictly in your browser’s{" "}
                  <span className="mono">localStorage</span> and is <strong>never sent</strong> to
                  Claude, ChatGPT, or Gemini.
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
                  style={{ maxWidth: "320px", fontSize: "1.05rem" }}
                />
                <span className="field-hint">
                  If you enter a full name, Vellum trims it automatically to the first word only.
                </span>
              </div>

              {/* Live Privacy Proof Card */}
              <div
                style={{
                  padding: "16px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--bg-subtle)",
                  border: "1px solid var(--border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "10px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontWeight: 600, fontSize: "0.86rem", color: "var(--success)" }}>
                    <ShieldCheck size={16} aria-hidden="true" />
                    How local &lt;name&gt; substitution works
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowRawPreview((v) => !v)}
                  >
                    {showRawPreview ? "Preview Local Screen" : "Preview What AI Sends"}
                  </button>
                </div>
                <p className="mono" style={{ fontSize: "0.85rem", color: "var(--ink-2)" }}>
                  {showRawPreview
                    ? `AI returns → "Welcome, <name>. Let's begin Section A."`
                    : `Your screen shows → "Welcome, ${displayFirst}. Let's begin Section A."`}
                </p>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep(2)}>
                  Continue to Provider
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {step === 2 ? (
            <motion.section
              key="step-2"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 42px)", display: "flex", flexDirection: "column", gap: "22px" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <span className="eyebrow">Provider &amp; Workflow</span>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{ fontSize: "clamp(1.7rem, 3.6vw, 2.3rem)", fontWeight: 690, marginTop: "8px" }}
                >
                  How will you generate papers?
                </h1>
                <p className="field-hint" style={{ marginTop: "8px", fontSize: "0.95rem" }}>
                  First choose your AI provider, then pick either free mobile chat (guided
                  checklist) or direct API key mode (live model picker lives only here and in Settings).
                </p>
              </div>

              {/* Provider Selector */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: "10px",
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
                        padding: "16px",
                        borderRadius: "var(--radius-md)",
                        border: `1.5px solid ${selected ? "var(--accent)" : "var(--border)"}`,
                        background: selected ? "var(--accent-soft)" : "var(--surface)",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <ProviderGlyph provider={item.id} size={22} />
                        {selected ? <CheckCircle2 size={16} color="var(--accent)" aria-hidden="true" /> : null}
                      </div>
                      <div style={{ fontWeight: 640, fontSize: "1rem" }}>{item.name}</div>
                      <div className="field-hint" style={{ fontSize: "0.78rem" }}>
                        {item.company}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mode Switcher: Mobile Chat Agent vs API Key */}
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
                    Simple step-by-step instructions to paste into {providerMeta.name} — no API key, no model picker.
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
                    Fetch live {providerMeta.name} models right here and generate papers inside Vellum in one click.
                  </div>
                </button>
              </div>

              {/* Mode-specific Body */}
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
                  <div>
                    <h2 style={{ fontSize: "1.05rem", fontWeight: 640 }}>
                      Your {providerMeta.name} mobile chat checklist
                    </h2>
                    <p className="field-hint" style={{ marginTop: "3px" }}>
                      Read each step and tick it off as done so you know exactly how Vellum works without skimming code.
                    </p>
                  </div>
                  <ol style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: "8px" }}>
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
                              <div className="field-hint" style={{ fontSize: "0.8rem", marginTop: "2px" }}>
                                {s.detail}
                              </div>
                            </div>
                          </label>
                        </li>
                      );
                    })}
                  </ol>
                  <p className="field-hint" style={{ color: allStepsChecked ? "var(--success)" : "var(--ink-3)" }}>
                    {allStepsChecked
                      ? "All steps checked! You're ready to generate in Studio."
                      : `${checkedSteps.length} of ${providerMeta.mobileSteps.length} steps checked (optional to finish now).`}
                  </p>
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

                  {/* Model Picker — lives ONLY in API onboarding & Settings */}
                  <div className="field-group">
                    <label htmlFor="onboard-model-picker" className="field-label">
                      Select Model (only picked here &amp; in Settings)
                    </label>
                    <select
                      id="onboard-model-picker"
                      className="mono"
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                    >
                      <option value="">— Fetch models or choose default —</option>
                      {(models.length > 0 ? models : providerMeta.fallbackModels).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} ({m.id}){m.source === "live" ? " · live" : ""}
                        </option>
                      ))}
                    </select>
                    <span className="field-hint">
                      On the Studio and Paper pages, Vellum displays only which model generated the
                      exam — never a cluttering picker dropdown.
                    </span>
                  </div>
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(1)}>
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back
                </button>
                <button type="button" className="btn btn-primary btn-lg" onClick={() => setStep(3)}>
                  Review &amp; Finish
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}

          {step === 3 ? (
            <motion.section
              key="step-3"
              className="surface-card"
              style={{ padding: "clamp(24px, 4.5vw, 42px)", display: "flex", flexDirection: "column", gap: "22px" }}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <div>
                <span className="eyebrow">All Set</span>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{ fontSize: "clamp(1.7rem, 3.6vw, 2.3rem)", fontWeight: 690, marginTop: "8px" }}
                >
                  Ready for you, {displayFirst}.
                </h1>
                <p className="field-hint" style={{ marginTop: "8px", fontSize: "0.95rem" }}>
                  Everything below is saved locally in this browser for future sessions. You can
                  update it anytime in Settings.
                </p>
              </div>

              <dl
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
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
                  <dt className="field-hint">Mode</dt>
                  <dd style={{ fontWeight: 620, marginTop: "2px" }}>
                    {mode === "api" ? "Direct API Key (BYOK)" : "Mobile / Web Chat Guide"}
                  </dd>
                </div>
                <div>
                  <dt className="field-hint">Provider</dt>
                  <dd style={{ fontWeight: 620, marginTop: "2px", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                    <ProviderGlyph provider={provider} size={15} />
                    {providerMeta.name}
                  </dd>
                </div>
                {mode === "api" ? (
                  <div>
                    <dt className="field-hint">Selected Model</dt>
                    <dd className="mono" style={{ fontWeight: 620, marginTop: "2px", fontSize: "0.86rem" }}>
                      {selectedModel || providerMeta.fallbackModels[0].id}
                    </dd>
                  </div>
                ) : null}
              </dl>

              <div style={{ display: "flex", justifyContent: "space-between", gap: "10px", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setStep(2)}>
                  <ArrowLeft size={15} aria-hidden="true" />
                  Back
                </button>
                <button type="button" className="btn btn-accent btn-lg" onClick={persistAndFinish}>
                  Enter Paper Studio
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </div>
            </motion.section>
          ) : null}
        </AnimatePresence>
      </main>
    </>
  );
}
