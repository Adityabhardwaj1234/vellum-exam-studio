"use client";

import React, { useState } from "react";
import { Check, CheckCircle2, ClipboardCopy, ExternalLink, Eye, EyeOff } from "lucide-react";
import { AttachmentMeta, ProviderId } from "@/lib/types";
import { PROVIDERS } from "@/lib/providers";
import { ProviderGlyph } from "./ProviderGlyph";

interface MobileChatGuideProps {
  provider: ProviderId;
  promptText: string;
  attachments?: AttachmentMeta[];
  onPasteReply: (raw: string) => void;
  pasteError?: string;
  pasteLabel?: string;
  ctaLabel?: string;
}

export function MobileChatGuide({
  provider,
  promptText,
  attachments = [],
  onPasteReply,
  pasteError,
  pasteLabel = "Paste the AI's JSON reply here",
  ctaLabel = "Render Exam Paper",
}: MobileChatGuideProps) {
  const meta = PROVIDERS[provider];
  const [checkedSteps, setCheckedSteps] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [reply, setReply] = useState("");

  const toggle = (id: string) => {
    setCheckedSteps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      if (!checkedSteps.includes("copy")) toggle("copy");
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setShowRaw(true);
    }
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          padding: "14px 16px",
          borderRadius: "var(--radius-md)",
          background: "var(--bg-subtle)",
          border: "1px solid var(--border)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <ProviderGlyph provider={provider} size={20} />
          <div>
            <div style={{ fontWeight: 620, fontSize: "0.95rem" }}>
              {meta.name} Mobile / Web Chat Guide
            </div>
            <div className="field-hint">
              Tick each step as you go — zero code skimming required.
            </div>
          </div>
        </div>
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-accent btn-sm" onClick={() => void handleCopy()}>
            {copied ? <Check size={14} /> : <ClipboardCopy size={14} />}
            {copied ? "Copied Brief!" : "Copy Brief"}
          </button>
          <a
            href={meta.appUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
          >
            Open {meta.shortName}
            <ExternalLink size={13} aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Interactive Step Checklist */}
      <ol
        style={{
          listStyle: "none",
          padding: 0,
          display: "flex",
          flexDirection: "column",
          gap: "8px",
        }}
      >
        {meta.mobileSteps.map((step, i) => {
          const done = checkedSteps.includes(step.id);
          return (
            <li key={step.id}>
              <label
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "12px",
                  padding: "12px 14px",
                  borderRadius: "var(--radius-sm)",
                  border: `1px solid ${done ? "var(--success)" : "var(--border)"}`,
                  background: done ? "var(--success-soft)" : "var(--surface)",
                  cursor: "pointer",
                  transition: "background-color 180ms ease, border-color 180ms ease",
                }}
              >
                <input
                  type="checkbox"
                  checked={done}
                  onChange={() => toggle(step.id)}
                  style={{ marginTop: "3px" }}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 590, fontSize: "0.9rem", display: "flex", gap: "6px", alignItems: "center" }}>
                    <span className="mono" style={{ fontSize: "0.75rem", color: "var(--ink-3)" }}>
                      {i + 1}.
                    </span>
                    <span style={{ textDecoration: done ? "line-through" : "none" }}>
                      {step.title}
                    </span>
                    {done ? (
                      <CheckCircle2 size={14} color="var(--success)" aria-hidden="true" />
                    ) : null}
                  </div>
                  <p className="field-hint" style={{ marginTop: "3px" }}>
                    {step.detail}
                  </p>
                  {step.id === "attach" && attachments.length > 0 ? (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" }}>
                      {attachments.map((att) => (
                        <span key={att.id} className="chip chip-accent mono" style={{ fontSize: "0.72rem" }}>
                          Attach: {att.name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </label>
            </li>
          );
        })}
      </ol>

      {/* Optional Collapsed Preview of Brief */}
      <div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          aria-expanded={showRaw}
          onClick={() => setShowRaw((v) => !v)}
        >
          {showRaw ? <EyeOff size={14} /> : <Eye size={14} />}
          {showRaw ? "Hide brief text" : "Inspect generated brief (optional — already copied)"}
        </button>
        {showRaw ? (
          <pre
            className="mono"
            style={{
              marginTop: "8px",
              padding: "14px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border)",
              background: "var(--bg-subtle)",
              fontSize: "0.75rem",
              maxBlockSize: "200px",
              overflow: "auto",
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {promptText}
          </pre>
        ) : null}
      </div>

      {/* Paste-back Box */}
      <div className="field-group">
        <label htmlFor="agent-reply-paste" className="field-label">
          {pasteLabel}
        </label>
        <span className="field-hint">
          Paste the whole message — Vellum automatically extracts the JSON even with chat prose around it.
        </span>
        <textarea
          id="agent-reply-paste"
          rows={5}
          className="mono"
          style={{ fontSize: "0.82rem" }}
          placeholder='Paste the reply containing ```json { ... } ``` here'
          value={reply}
          onChange={(e) => setReply(e.target.value)}
        />
        {pasteError ? (
          <p role="alert" style={{ color: "var(--danger)", fontSize: "0.84rem" }}>
            {pasteError}
          </p>
        ) : null}
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!reply.trim()}
            onClick={() => onPasteReply(reply)}
          >
            {ctaLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
