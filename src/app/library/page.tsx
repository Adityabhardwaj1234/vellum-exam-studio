"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileJson,
  PenSquare,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { GeneratorBadge } from "@/components/GeneratorBadge";
import { ShareModal } from "@/components/ShareModal";
import { ExamBlueprint, ExamPaper } from "@/lib/types";
import {
  deleteDraft,
  deleteHumanDraft,
  deletePaper,
  loadDrafts,
  loadHumanDrafts,
  loadPapers,
  loadProfile,
  saveDraft,
  saveHumanDraft,
  savePaper,
} from "@/lib/storage";
import { parseGeneratedPaperReply } from "@/lib/promptBuilder";
import { SAMPLE_DEMO_PAPER } from "@/lib/sampleData";
import { getLanguageMeta, useAppLanguage } from "@/lib/i18n";

type LibraryFilter = "all" | "ai" | "human";

export default function LibraryPage() {
  const router = useRouter();
  const { t } = useAppLanguage();
  const importRef = useRef<HTMLInputElement>(null);
  const [papers, setPapers] = useState<ExamPaper[]>([]);
  const [drafts, setDrafts] = useState<ExamBlueprint[]>([]);
  const [humanDrafts, setHumanDrafts] = useState<ExamPaper[]>([]);
  const [filter, setFilter] = useState<LibraryFilter>("all");
  const [query, setQuery] = useState("");
  const [sharePaper, setSharePaper] = useState<ExamPaper | null>(null);
  const [firstName, setFirstName] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = () => {
    setPapers(loadPapers());
    setDrafts(loadDrafts());
    setHumanDrafts(loadHumanDrafts());
    setFirstName(loadProfile().firstName);
  };

  useEffect(() => {
    const t = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(t);
  }, []);

  const lower = query.trim().toLowerCase();
  const matches = (examName: string, topic: string) =>
    !lower ||
    examName.toLowerCase().includes(lower) ||
    topic.toLowerCase().includes(lower);

  const aiPapers = papers.filter(
    (p) => p.authorType !== "human" && matches(p.examName, p.topic)
  );
  const humanPapers = papers.filter(
    (p) => p.authorType === "human" && matches(p.examName, p.topic)
  );
  const filteredDrafts = drafts.filter((d) => matches(d.examName, d.topic));
  const filteredHumanDrafts = humanDrafts.filter((d) => matches(d.examName, d.topic));

  const totalAiCount = papers.filter((p) => p.authorType !== "human").length;
  const totalHumanCount = papers.filter((p) => p.authorType === "human").length;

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

  const renderPaperCard = (p: ExamPaper) => {
    const isHuman = p.authorType === "human";
    const qCount = p.sections.reduce((s, x) => s + x.questions.length, 0);
    const totalSecTime = p.sections.reduce((s, x) => s + (x.timeLimitMinutes ?? 0), 0);
    const langMeta = getLanguageMeta(p.language);
    return (
      <article
        key={p.id}
        className="surface-card"
        style={{ padding: "20px", display: "flex", flexDirection: "column", gap: "12px" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: "8px",
          }}
        >
          <div style={{ minWidth: 0 }}>
            <h3 style={{ fontSize: "1.08rem", fontWeight: 640 }}>{p.examName}</h3>
            <p className="field-hint" style={{ marginTop: "2px" }}>
              {p.topic}
            </p>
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
          {isHuman ? (
            <span className="chip chip-accent">
              <UserCheck size={12} aria-hidden="true" /> {t.library.humanCreated}
            </span>
          ) : (
            <GeneratorBadge generatedBy={p.generatedBy} />
          )}
          <span className="chip">{langMeta.nativeName}</span>
          <span className="chip mono">{qCount} Q</span>
          <span className="chip mono">
            {p.durationMinutes} min{totalSecTime > 0 ? " · timed" : ""}
          </span>
        </div>

        <div style={{ display: "flex", gap: "8px", marginTop: "auto", paddingTop: "6px" }}>
          <Link
            href={`/paper?id=${encodeURIComponent(p.id)}`}
            className="btn btn-primary btn-sm"
            style={{ flex: 1 }}
          >
            Open Paper
          </Link>
          {isHuman ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              aria-label={`Edit ${p.examName} in Human Builder`}
              onClick={() => {
                saveHumanDraft(p);
                router.push(`/create?draft=${encodeURIComponent(p.id)}`);
              }}
            >
              <PenSquare size={14} aria-hidden="true" />
            </button>
          ) : null}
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
  };

  return (
    <>
      <SiteHeader />
      <main
        id="main-content"
        className="container"
        style={{
          paddingBlock: "32px 80px",
          display: "flex",
          flexDirection: "column",
          gap: "28px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            gap: "16px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <span className="eyebrow">{t.library.eyebrow}</span>
            <h1
              style={{
                fontSize: "clamp(1.8rem, 3.6vw, 2.5rem)",
                fontWeight: 700,
                marginTop: "6px",
              }}
            >
              {t.library.title}
            </h1>
            <p className="field-hint" style={{ marginTop: "6px" }}>
              {t.library.subtitle}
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
              <Upload size={14} aria-hidden="true" /> {t.library.importJson}
            </button>
            <Link href="/create" className="btn btn-secondary btn-sm">
              <PenSquare size={14} aria-hidden="true" /> {t.library.buildPaper}
            </Link>
            <Link href="/studio" className="btn btn-primary btn-sm">
              <Plus size={14} aria-hidden="true" /> {t.library.newAiExam}
            </Link>
          </div>
        </div>

        {/* Search & Source Filter Tabs */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "14px",
            flexWrap: "wrap",
          }}
        >
          <search>
            <div style={{ position: "relative", width: "min(400px, 100%)" }}>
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
                placeholder={t.library.searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                style={{ inlineSize: "100%", paddingInlineStart: "40px" }}
              />
            </div>
          </search>

          <div
            role="tablist"
            aria-label="Filter papers by creator"
            style={{
              display: "inline-flex",
              padding: "4px",
              borderRadius: "var(--radius-pill)",
              background: "var(--bg-subtle)",
              border: "1px solid var(--border)",
              gap: "4px",
            }}
          >
            {(
              [
                { id: "all", label: `${t.library.all} (${papers.length})` },
                { id: "ai", label: `${t.library.aiGenerated} (${totalAiCount})` },
                { id: "human", label: `${t.library.humanCreated} (${totalHumanCount})` },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(tab.id)}
                  className="btn btn-sm"
                  style={{
                    background: active ? "var(--surface)" : "transparent",
                    color: active ? "var(--ink)" : "var(--ink-2)",
                    boxShadow: active ? "var(--shadow-xs)" : "none",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {notice ? (
          <p role="status" className="chip chip-accent" style={{ alignSelf: "flex-start" }}>
            {notice}
          </p>
        ) : null}

        {/* Section 1: AI-Generated Papers */}
        {filter === "all" || filter === "ai" ? (
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 650, display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <Sparkles size={18} color="var(--accent)" aria-hidden="true" />
                AI-Generated Papers ({aiPapers.length})
              </h2>
              <Link href="/paper?demo=1" className="btn btn-ghost btn-sm" style={{ color: "var(--accent)" }}>
                Open Sample AI Math Paper →
              </Link>
            </div>
            {aiPapers.length === 0 ? (
              <div className="surface-card" style={{ padding: "24px", textAlign: "center" }}>
                <FileJson
                  size={22}
                  color="var(--ink-3)"
                  style={{ marginInline: "auto", marginBottom: "8px" }}
                  aria-hidden="true"
                />
                <p className="field-hint">
                  No AI-generated papers saved yet. Compose one in{" "}
                  <Link href="/studio" style={{ color: "var(--accent)", fontWeight: 560 }}>
                    AI Studio
                  </Link>{" "}
                  or{" "}
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ padding: 0, minBlockSize: "auto", color: "var(--accent)", fontWeight: 560 }}
                    onClick={() => {
                      savePaper(SAMPLE_DEMO_PAPER);
                      refresh();
                      setNotice("Added Sample AI Math Paper to your library.");
                    }}
                  >
                    save the sample paper
                  </button>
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
                {aiPapers.map(renderPaperCard)}
              </div>
            )}
          </section>
        ) : null}

        {/* Section 2: Human-Created Papers */}
        {filter === "all" || filter === "human" ? (
          <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 650, display: "inline-flex", alignItems: "center", gap: "8px" }}>
                <UserCheck size={18} color="var(--success)" aria-hidden="true" />
                Human-Created Papers ({humanPapers.length})
              </h2>
              <Link href="/create" className="btn btn-ghost btn-sm" style={{ color: "var(--accent)" }}>
                Create in Human Builder →
              </Link>
            </div>
            {humanPapers.length === 0 ? (
              <div className="surface-card" style={{ padding: "24px", textAlign: "center" }}>
                <PenSquare
                  size={22}
                  color="var(--ink-3)"
                  style={{ marginInline: "auto", marginBottom: "8px" }}
                  aria-hidden="true"
                />
                <p className="field-hint">
                  No human-authored papers published yet. Build your own questions, LaTeX math,
                  Roman sub-parts, and solutions in the{" "}
                  <Link href="/create" style={{ color: "var(--accent)", fontWeight: 560 }}>
                    Human Kahoot Studio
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
                {humanPapers.map(renderPaperCard)}
              </div>
            )}
          </section>
        ) : null}

        {/* Drafts Section */}
        <section style={{ display: "flex", flexDirection: "column", gap: "18px", paddingTop: "8px", borderTop: "1px solid var(--border)" }}>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 650 }}>
            Saved Drafts ({filteredDrafts.length + filteredHumanDrafts.length})
          </h2>

          {filteredHumanDrafts.length > 0 && (filter === "all" || filter === "human") ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <span className="eyebrow">Human Builder Drafts</span>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
                  gap: "14px",
                }}
              >
                {filteredHumanDrafts.map((d) => {
                  const qCount = d.sections.reduce((s, x) => s + x.questions.length, 0);
                  return (
                    <article
                      key={d.id}
                      className="surface-card"
                      style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                        <div>
                          <h3 style={{ fontSize: "1.02rem", fontWeight: 620 }}>
                            {d.examName || "Untitled Human Paper"}
                          </h3>
                          <p className="field-hint">{d.topic}</p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-label={`Delete human draft ${d.examName}`}
                          onClick={() => {
                            deleteHumanDraft(d.id);
                            refresh();
                          }}
                          style={{ padding: 0, inlineSize: "32px", color: "var(--ink-3)" }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                      <span className="field-hint mono">
                        {d.sections.length} section{d.sections.length === 1 ? "" : "s"} · {qCount} Q
                      </span>
                      <Link
                        href={`/create?draft=${encodeURIComponent(d.id)}`}
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: "auto" }}
                      >
                        Resume in Human Builder
                      </Link>
                    </article>
                  );
                })}
              </div>
            </div>
          ) : null}

          {filter === "all" || filter === "ai" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <span className="eyebrow">AI Blueprint Drafts</span>
              {filteredDrafts.length === 0 ? (
                <p className="field-hint">
                  Blueprint drafts auto-save as you compose in AI Studio.
                </p>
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
                      style={{ padding: "18px", display: "flex", flexDirection: "column", gap: "10px" }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                        <div>
                          <h3 style={{ fontSize: "1.02rem", fontWeight: 620 }}>
                            {d.examName || "Untitled Draft"}
                          </h3>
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
                        {d.sections.length} section{d.sections.length === 1 ? "" : "s"} ·{" "}
                        {d.durationMinutes} min
                      </span>
                      <Link
                        href="/studio"
                        className="btn btn-secondary btn-sm"
                        onClick={() => saveDraft(d)}
                        style={{ marginTop: "auto" }}
                      >
                        Resume in AI Studio
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </div>
          ) : null}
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
