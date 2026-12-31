"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Monitor,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { ProviderGlyph } from "@/components/ProviderGlyph";
import { ModalDialog } from "@/components/ModalDialog";
import {
  AppLanguage,
  AppMode,
  ColorSchemePref,
  ModelInfo,
  ProviderId,
  UserProfile,
} from "@/lib/types";
import { PROVIDER_LIST, PROVIDERS } from "@/lib/providers";
import {
  clearAllLocalData,
  exportAllLocalData,
  getBlobStoreStats,
  getLocalStorageStats,
  importLocalData,
  loadColorSchemePref,
  loadProfile,
  saveColorSchemePref,
  saveProfile,
} from "@/lib/storage";
import { normalizeFirstName } from "@/lib/privacy";
import { fetchProviderModels } from "@/lib/aiClient";
import { formatBytes } from "@/lib/media";
import {
  LANGUAGES,
  broadcastLanguageChange,
  resolveLanguage,
  useAppLanguage,
} from "@/lib/i18n";

export default function SettingsPage() {
  const { t } = useAppLanguage();
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [firstName, setFirstName] = useState("");
  const [uiLanguage, setUiLanguage] = useState<AppLanguage>("en");
  const [defaultPaperLanguage, setDefaultPaperLanguage] = useState<AppLanguage>("en");
  const [mode, setMode] = useState<AppMode>("agent");
  const [provider, setProvider] = useState<ProviderId>("claude");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [scheme, setScheme] = useState<ColorSchemePref>("system");
  const [fetchBusy, setFetchBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [clearOpen, setClearOpen] = useState(false);
  const [stats, setStats] = useState({ lsBytes: 0, idbBytes: 0, idbCount: 0 });

  const loadStats = async () => {
    const ls = getLocalStorageStats();
    const idb = await getBlobStoreStats();
    setStats({ lsBytes: ls.totalBytes, idbBytes: idb.totalBytes, idbCount: idb.count });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const p = loadProfile();
      setProfile(p);
      setFirstName(p.firstName);
      setUiLanguage(resolveLanguage(p.uiLanguage));
      setDefaultPaperLanguage(resolveLanguage(p.defaultPaperLanguage ?? p.uiLanguage));
      setMode(p.mode);
      setProvider(p.provider);
      setApiKey(p.apiKeys[p.provider] ?? "");
      const m = p.fetchedModels[p.provider] ?? [];
      setModels(m);
      setSelectedModel(p.selectedModels[p.provider] ?? m[0]?.id ?? "");
      setScheme(loadColorSchemePref());
      void loadStats();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const switchProvider = (next: ProviderId) => {
    const p = loadProfile();
    setProvider(next);
    setApiKey(p.apiKeys[next] ?? "");
    const m = p.fetchedModels[next] ?? [];
    setModels(m);
    setSelectedModel(p.selectedModels[next] ?? m[0]?.id ?? "");
    setStatus("");
  };

  const handleUiLangChange = (next: AppLanguage) => {
    setUiLanguage(next);
    const base = profile ?? loadProfile();
    const updated: UserProfile = { ...base, uiLanguage: next, updatedAt: Date.now() };
    saveProfile(updated);
    setProfile(updated);
    broadcastLanguageChange(next);
  };

  const handleFetchModels = async () => {
    setFetchBusy(true);
    setStatus("");
    const res = await fetchProviderModels(provider, apiKey);
    setFetchBusy(false);
    setModels(res.models);
    if (!res.models.some((m) => m.id === selectedModel)) {
      setSelectedModel(res.models[0]?.id ?? "");
    }
    setStatus(
      res.live
        ? `Fetched ${res.models.length} live models from ${PROVIDERS[provider].name}.`
        : res.warning ?? "Loaded curated fallback models."
    );
  };

  const handleSave = () => {
    const base = profile ?? loadProfile();
    const next: UserProfile = {
      ...base,
      firstName: normalizeFirstName(firstName),
      uiLanguage,
      defaultPaperLanguage,
      mode,
      provider,
      onboardingComplete: true,
      apiKeys: {
        ...base.apiKeys,
        [provider]: apiKey.trim(),
      },
      fetchedModels: {
        ...base.fetchedModels,
        ...(models.length > 0 ? { [provider]: models } : {}),
      },
      selectedModels: {
        ...base.selectedModels,
        ...(selectedModel ? { [provider]: selectedModel } : {}),
      },
      updatedAt: Date.now(),
    };
    saveProfile(next);
    setProfile(next);
    broadcastLanguageChange(uiLanguage);
    setStatus("Settings saved to localStorage.");
    void loadStats();
  };

  const handleSchemeChange = (next: ColorSchemePref) => {
    setScheme(next);
    saveColorSchemePref(next);
  };

  const handleExport = () => {
    const blob = new Blob([exportAllLocalData()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vellum-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const providerMeta = PROVIDERS[provider];

  return (
    <>
      <SiteHeader />
      <main id="main-content" className="container" style={{ maxWidth: "820px", paddingBlock: "32px 84px", display: "flex", flexDirection: "column", gap: "20px" }}>
        <div>
          <span className="eyebrow">{t.settings.eyebrow}</span>
          <h1 style={{ fontSize: "clamp(1.8rem, 3.6vw, 2.5rem)", fontWeight: 700, marginTop: "6px" }}>
            {t.settings.title}
          </h1>
        </div>

        {/* App Language & Default Paper Language */}
        <section className="surface-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <h2 style={{ fontSize: "1.12rem", fontWeight: 640 }}>{t.settings.appLanguageTitle}</h2>
          <p className="field-hint">{t.settings.appLanguageSub}</p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
            <div className="field-group">
              <label htmlFor="settings-ui-lang" className="field-label">
                {t.settings.appLanguageTitle}
              </label>
              <select
                id="settings-ui-lang"
                value={uiLanguage}
                onChange={(e) => handleUiLangChange(e.target.value as AppLanguage)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>
            <div className="field-group">
              <label htmlFor="settings-paper-lang" className="field-label">
                Default Paper Language
              </label>
              <select
                id="settings-paper-lang"
                value={defaultPaperLanguage}
                onChange={(e) => setDefaultPaperLanguage(e.target.value as AppLanguage)}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} ({l.name})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Voice Transcription & Read-Aloud */}
        <section className="surface-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "8px" }}>
          <h2 style={{ fontSize: "1.12rem", fontWeight: 640 }}>{t.settings.speechTitle}</h2>
          <p className="field-hint">{t.settings.speechSub}</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "4px" }}>
            <span className={`chip ${profile?.apiKeys?.openai?.trim() ? "chip-success" : ""}`}>
              OpenAI Whisper / TTS: {profile?.apiKeys?.openai?.trim() ? "Key saved" : "No key"}
            </span>
            <span className={`chip ${profile?.apiKeys?.gemini?.trim() ? "chip-success" : ""}`}>
              Gemini Audio Transcription: {profile?.apiKeys?.gemini?.trim() ? "Key saved" : "No key"}
            </span>
            <span className="chip chip-accent">Browser TTS always available</span>
          </div>
        </section>

        {/* Profile */}
        <section className="surface-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <h2 style={{ fontSize: "1.12rem", fontWeight: 640 }}>{t.settings.localNameTitle}</h2>
          <p className="field-hint">
            Never leaves this device. Used only to substitute <span className="token-badge">&lt;name&gt;</span> when displaying papers.
          </p>
          <div className="field-group" style={{ maxWidth: "300px" }}>
            <label htmlFor="settings-name" className="field-label">
              First Name
            </label>
            <input
              id="settings-name"
              type="text"
              autoComplete="given-name"
              value={firstName}
              onChange={(e) => setFirstName(normalizeFirstName(e.target.value))}
            />
          </div>
        </section>

        {/* Provider, API Key & Model Picker */}
        <section className="surface-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "16px" }}>
          <h2 style={{ fontSize: "1.12rem", fontWeight: 640 }}>AI Provider &amp; Model Picker</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {(
              [
                { id: "agent", label: "Mobile / Web Chat (No Key)" },
                { id: "api", label: "Direct API Key (BYOK)" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                className={`btn btn-sm ${mode === m.id ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "10px" }}>
            {PROVIDER_LIST.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => switchProvider(item.id)}
                style={{
                  padding: "12px 14px",
                  borderRadius: "var(--radius-sm)",
                  border: `1.5px solid ${provider === item.id ? "var(--accent)" : "var(--border)"}`,
                  background: provider === item.id ? "var(--accent-soft)" : "var(--surface)",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  fontWeight: 590,
                }}
              >
                <ProviderGlyph provider={item.id} size={18} />
                <span>{item.name}</span>
              </button>
            ))}
          </div>

          {mode === "api" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div className="field-group">
                <label htmlFor="settings-api-key" className="field-label">
                  {providerMeta.name} API Key
                </label>
                <span className="field-hint">{providerMeta.corsNote}</span>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  <div style={{ position: "relative", flex: "1 1 240px", display: "flex" }}>
                    <input
                      id="settings-api-key"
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
                    className="btn btn-secondary"
                    disabled={fetchBusy}
                    onClick={() => void handleFetchModels()}
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    {fetchBusy ? "Fetching…" : "Refresh Models"}
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="settings-model-select" className="field-label">
                  Default Model for {providerMeta.name}
                </label>
                <select
                  id="settings-model-select"
                  className="mono"
                  value={selectedModel}
                  onChange={(e) => setSelectedModel(e.target.value)}
                >
                  {(models.length > 0 ? models : providerMeta.fallbackModels).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} ({m.id}){m.source === "live" ? " · live" : ""}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : null}

          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-accent" onClick={handleSave}>
              <Check size={15} aria-hidden="true" />
              Save Settings
            </button>
            {status ? (
              <span role="status" className="field-hint" style={{ color: "var(--success)" }}>
                {status}
              </span>
            ) : null}
          </div>
        </section>

        {/* Appearance Tri-State */}
        <section className="surface-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "12px" }}>
          <h2 style={{ fontSize: "1.12rem", fontWeight: 640 }}>Appearance</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            {(
              [
                { id: "system", label: "System", icon: Monitor },
                { id: "light", label: "Light", icon: Sun },
                { id: "dark", label: "Dark", icon: Moon },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = scheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => handleSchemeChange(opt.id)}
                >
                  <Icon size={14} aria-hidden="true" />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Storage Inspector & Backup */}
        <section className="surface-card" style={{ padding: "24px", display: "flex", flexDirection: "column", gap: "14px" }}>
          <h2 style={{ fontSize: "1.12rem", fontWeight: 640 }}>Local Storage &amp; Backups</h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
            <span className="chip mono">localStorage: {formatBytes(stats.lsBytes)}</span>
            <span className="chip mono">
              IndexedDB files: {stats.idbCount} ({formatBytes(stats.idbBytes)})
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleExport}>
              <Download size={14} aria-hidden="true" /> Export Backup (no API keys)
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const res = importLocalData(await file.text());
                setStatus(res.message);
                void loadStats();
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => backupInputRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" /> Restore Backup
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setClearOpen(true)}
            >
              <Trash2 size={14} aria-hidden="true" /> Clear Local Data
            </button>
          </div>
        </section>

        <ModalDialog
          open={clearOpen}
          onClose={() => setClearOpen(false)}
          title="Clear all local Vellum data?"
          subtitle="This deletes your stored first name, API keys, drafts, generated papers, and uploaded files from this browser."
        >
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
            <button
              type="button"
              className="btn btn-secondary"
              autoFocus
              onClick={() => setClearOpen(false)}
            >
              Keep Data
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                await clearAllLocalData();
                setFirstName("");
                setApiKey("");
                setModels([]);
                setSelectedModel("");
                setClearOpen(false);
                setStatus("All local data cleared.");
                void loadStats();
              }}
            >
              Delete Everything
            </button>
          </div>
        </ModalDialog>
      </main>
    </>
  );
}
