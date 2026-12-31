"use client";

import React, { useMemo, useState } from "react";
import { Check, CheckCircle2, ClipboardCopy, Download, Link2, ShieldCheck } from "lucide-react";
import { ExamPaper } from "@/lib/types";
import { buildShareUrl, encodePaperToToken } from "@/lib/compression";
import { ModalDialog } from "./ModalDialog";

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  paper: ExamPaper;
  localFirstName?: string;
}

export function ShareModal({ open, onClose, paper, localFirstName }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  const encoded = useMemo(
    () => (open ? encodePaperToToken(paper, localFirstName) : null),
    [open, paper, localFirstName]
  );

  const shareUrl = useMemo(() => {
    if (!encoded) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://your-vellum-app.vercel.app";
    return buildShareUrl(origin, encoded.token);
  }, [encoded]);

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback: input stays selectable
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(paper, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${paper.examName.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "vellum-paper"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Share Exam Paper"
      subtitle="Anyone with this link opens the formatted paper directly—no sign-in or server required."
      maxWidth={560}
    >
      {encoded ? (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
            <span className="chip chip-success">
              <CheckCircle2 size={13} aria-hidden="true" />
              {encoded.verified ? "Verified & ready to open" : "Please re-check link"}
            </span>
            <span className="chip">
              <ShieldCheck size={13} aria-hidden="true" />
              Personal name excluded
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="share-url-output" className="field-label">
              Shareable Link
            </label>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <input
                id="share-url-output"
                type="text"
                readOnly
                className="mono"
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                style={{ flex: "1 1 240px", fontSize: "0.8rem" }}
              />
              <button type="button" className="btn btn-accent" onClick={() => void handleCopy()}>
                {copied ? <Check size={15} /> : <ClipboardCopy size={15} />}
                {copied ? "Copied" : "Copy Link"}
              </button>
            </div>
            <p className="field-hint">
              Uploaded PDFs and handwritten solution photos stay privately on your device.
              {encoded.sizeTier === "large"
                ? " For very long exams, you can also share the JSON file below."
                : ""}
            </p>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "10px",
              flexWrap: "wrap",
              paddingTop: "12px",
              borderTop: "1px solid var(--border)",
            }}
          >
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleDownloadJson}>
              <Download size={14} aria-hidden="true" />
              Download JSON
            </button>
            <a
              href={shareUrl}
              className="btn btn-ghost btn-sm"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Link2 size={14} aria-hidden="true" />
              Open Link
            </a>
          </div>
        </div>
      ) : null}
    </ModalDialog>
  );
}
