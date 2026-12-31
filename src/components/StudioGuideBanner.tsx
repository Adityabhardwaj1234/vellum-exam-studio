"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronDown, ChevronUp, Sparkles, ArrowRight } from "lucide-react";

interface StudioGuideBannerProps {
  title: string;
  description: string;
  steps: [string, string, string];
  switchHref: string;
  switchLabel: string;
  showGuideLabel: string;
  hideGuideLabel: string;
  onLoadExample?: () => void;
  loadExampleLabel?: string;
}

export function StudioGuideBanner({
  title,
  description,
  steps,
  switchHref,
  switchLabel,
  showGuideLabel,
  hideGuideLabel,
  onLoadExample,
  loadExampleLabel,
}: StudioGuideBannerProps) {
  const [open, setOpen] = useState(true);

  return (
    <section
      className="surface-card"
      style={{
        padding: open ? "16px 20px" : "10px 18px",
        marginBottom: "18px",
        background: "var(--accent-soft)",
        borderColor: "var(--border-strong)",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px", fontWeight: 650, fontSize: "0.94rem" }}>
          <BookOpen size={16} color="var(--accent)" aria-hidden="true" />
          <span>{title}</span>
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
          {onLoadExample && loadExampleLabel ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLoadExample}>
              <Sparkles size={13} aria-hidden="true" /> {loadExampleLabel}
            </button>
          ) : null}
          <Link href={switchHref} className="btn btn-ghost btn-sm" style={{ color: "var(--accent)" }}>
            {switchLabel} <ArrowRight size={13} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <ChevronUp size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            {open ? hideGuideLabel : showGuideLabel}
          </button>
        </div>
      </div>

      {open ? (
        <div style={{ marginTop: "10px", display: "flex", flexDirection: "column", gap: "10px" }}>
          <p className="field-hint" style={{ color: "var(--ink-2)", fontSize: "0.86rem", maxWidth: "82ch" }}>
            {description}
          </p>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              gap: "8px",
            }}
          >
            {steps.map((s) => (
              <div
                key={s}
                style={{
                  padding: "9px 12px",
                  borderRadius: "var(--radius-sm)",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  fontSize: "0.82rem",
                  color: "var(--ink)",
                  fontWeight: 520,
                }}
              >
                {s}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
