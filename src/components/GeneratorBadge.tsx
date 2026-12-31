"use client";

import React from "react";
import { GeneratedBy } from "@/lib/types";
import { PROVIDERS } from "@/lib/providers";
import { ProviderGlyph } from "./ProviderGlyph";
import { Smartphone } from "lucide-react";

interface GeneratorBadgeProps {
  generatedBy: Pick<GeneratedBy, "mode" | "provider" | "model">;
  prefix?: string;
}

/**
 * Read-only attribution badge shown on the generation page and on every generated paper.
 * Intentionally never renders a model picker — model selection lives strictly in API onboarding & Settings.
 */
export function GeneratorBadge({ generatedBy, prefix }: GeneratorBadgeProps) {
  const meta = PROVIDERS[generatedBy.provider];
  const label =
    generatedBy.mode === "api"
      ? `${prefix ? `${prefix} ` : ""}${meta.shortName} · ${generatedBy.model || "No model selected"}`
      : `${prefix ? `${prefix} ` : ""}${meta.shortName} Mobile Chat`;

  return (
    <span
      className="chip"
      style={{
        padding: "6px 12px",
        gap: "7px",
        background: "var(--surface)",
        borderColor: "var(--border-strong)",
      }}
    >
      {generatedBy.mode === "agent" ? (
        <Smartphone size={14} strokeWidth={1.7} aria-hidden="true" />
      ) : (
        <ProviderGlyph provider={generatedBy.provider} size={14} />
      )}
      <span className={generatedBy.mode === "api" ? "mono" : undefined} style={{ fontSize: "0.78rem" }}>
        {label}
      </span>
    </span>
  );
}
