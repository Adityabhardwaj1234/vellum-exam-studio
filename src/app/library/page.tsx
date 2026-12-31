"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  FileJson,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { GeneratorBadge } from "@/components/GeneratorBadge";
import { ShareModal } from "@/components/ShareModal";
import { ExamBlueprint, ExamPaper } from "@/lib/types";
import {
  deleteDraft,
  deletePaper,
  loadDrafts,
  loadPapers,
  loadProfile,
  saveDraft,
  savePaper,
} from "@/lib/storage";
import { parseGeneratedPaperReply } from "@/lib/promptBuilder";

export default function LibraryPage() {
  const importRef = useRef<HTMLInputElement>(null);
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [drafts, setDrafts] = useState<ExamBlueprint[]>([]);
  const [query, setQuery] = useState("");
  const [sharePaper, setSharePaper] = useState<ExamPaper | null>(null);
  const [firstName, setFirstName] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = () => {
    setPapers(loadPapers());
    setDrafts(loadDrafts());
    setFirstName(loadProfile().firstName);
  };

  useEffect(() => {
    const t = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(t);
  }, []);

  const lower = query.trim().toLowerCase();
  const filteredPapers = papers.filter(
    (p) =>
      !lower ||
      p.examName.toLowerCase().includes(lower) ||
      p.topic.toLowerCase().includes(lower)
  );
  const filteredDrafts = drafts.filter(
    (d) =>
      !lower ||
      d.examName.toLowerCase().includes(lower) ||
      d.topic.toLowerCase().includes(lower)
  );

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const res = parseGeneratedPaperReply(text, {
      mode: "agent",
      provider: loadProfile().provider,
    });
    if (res.ok) {
      savePaper(res.paper);
      refresh();
      setNotice(`Imported "${res.paper.examName}".`);
    } else {
      setNotice(res.error);
    }
  };

  return (
    <>
      <SiteHeader />
      <main id="main-content" className="container" style={{ paddingBlock: "32px 80px", display: "flex", flexDirection: "column", gap: "28px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: "16px", flexWrap: "wrap" }}>
          <div>
            <span className="eyebrow">Local Library</span>
            <h1 style={{ fontSize: "clamp(1.8rem, 3.6vw, 2.5rem)", fontWeight: 700, marginTop: "6px" }}>
              Papers &amp; Blueprints
            </h1>
            <p className="field-hint" style={{ marginTop: "6px" }}>
              Stored privately in your browser’s localStorage.
            </p>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <input
              ref={importRef}
              type="file"
              accept="application/json"
              style={{ display: "none" }}
              onChange={(e) => {
                void handleImportJson(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => importRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" /> Import Paper JSON
            </button>
            <Link href="/studio" className="btn btn-primary btn-sm">
              <Plus size={14} aria-hidden="true" /> New Exam
            </Link>
          </div>
        </div>

        <search>
          <div style={{ position: "relative", maxWidth: "420px" }}>
            <Search
              size={16}
              aria-hidden="true"
              style={{
                position: "absolute",
                insetInlineStart: "14px",
                insetBlockStart: "50%",
                transform: "translateY(-50%)",
                color: "var(--ink-3)",
              }}
            />
            <input
              type="search"
              aria-label="Search papers and drafts"
              placeholder="Search exams or topics…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ inlineSize: "100%", paddingInlineStart: "40px" }}
            />
          </div>
        </search>

        {notice ? (
          <p role="status" className="chip chip-accent" style={{ alignSelf: "flex-start" }}>
            {notice}
          </p>
        ) : null}

        {/* Generated Papers */}
        <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 650 }}>
            Generated &amp; Saved Papers ({filteredPapers.length})
          </h2>
          {filteredPapers.length === 0 ? (
            <div className="surface-card" style={{ padding: "28px", textAlign: "center" }}>
              <FileJson size={24} color="var(--ink-3)" style={{ marginInline: "auto", marginBottom: "8px" }} aria-hidden="true" />
              <p className="field-hint">
                No papers saved yet. Create one in Studio or{" "}
                <Link href="/paper?demo=1" style={{ color: "var(--accent)", fontWeight: 560 }}>
                  open the live sample paper
                </Link>
                .
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                gap: "14px",
              }}
            >
              {filteredPapers.map((p) => {
                const qCount = p.sections.reduce((s, x) => s + x.questions.length, 0);
                return (
                  <article
                    key={p.id}
                    className="surface-card"
                    style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                      <div style={{ minWidth: 0 }}>
                        <h3 style={{ fontSize: "1.08rem", fontWeight: 640 }}>{p.examName}</h3>
                        <p className="field-hint" style={{ marginTop: "2px" }}>{p.topic}</p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label={`Delete ${p.examName}`}
                        onClick={() => {
                          deletePaper(p.id);
                          refresh();
                        }}
                        style={{ padding: 0, inlineSize: "32px", color: "var(--ink-3)" }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                      <GeneratorBadge generatedBy={p.generatedBy} />
                      <span className="chip mono">{qCount} Q</span>
                    </div>
                    <div style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "6px" }}>
                      <Link href={`/paper?id=${encodeURIComponent(p.id)}`} className="btn btn-primary btn-sm" style={{ flex: 1 }}>
                        Open Paper
                      </Link>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        aria-label={`Share ${p.examName}`}
                        onClick={() => setSharePaper(p)}
                      >
                        <Share2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Draft Blueprints */}
        <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 650 }}>
            Generation Drafts ({filteredDrafts.length})
          </h2>
          {filteredDrafts.length === 0 ? (
            <p className="field-hint">Drafts auto-save as you compose in Studio.</p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                gap: "14px",
              }}
            >
              {filteredDrafts.map((d) => (
                <article
                  key={d.id}
                  className="surface-card"
                  style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "10px" }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                    <div>
                      <h3 style={{ fontSize: "1.02rem", fontWeight: 620 }}>{d.examName || "Untitled Draft"}</h3>
                      <p className="field-hint">{d.topic}</p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Delete draft ${d.examName}`}
                      onClick={() => {
                        deleteDraft(d.id);
                        refresh();
                      }}
                      style={{ padding: 0, inlineSize: "32px", color: "var(--ink-3)" }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <span className="field-hint mono">
                    {d.sections.length} section{d.sections.length === 1 ? "" : "s"} · {d.durationMinutes} min
                  </span>
                  <Link
                    href="/studio"
                    className="btn btn-secondary btn-sm"
                    onClick={() => saveDraft(d)}
                    style={{ marginTop: "auto" }}
                  >
                    Resume in Studio
                  </Link>
                </article>
              ))}
            </div>
          )}
        </section>

        {sharePaper ? (
          <ShareModal
            open={Boolean(sharePaper)}
            onClose={() => setSharePaper(null)}
            paper={sharePaper}
            localFirstName={firstName}
          />
        ) : null}
      </main>
    </>
  );
}
