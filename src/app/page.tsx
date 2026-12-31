"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  FileSearch,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
  Smartphone,
  Sliders,
  Sparkles,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroPaper3D } from "@/components/HeroPaper3D";
import { BlurFade, SpotlightCard } from "@/components/MotionPrimitives";
import { ProviderGlyph } from "@/components/ProviderGlyph";
import { loadDrafts, loadPapers, loadProfile } from "@/lib/storage";
import { formatMark } from "@/lib/scoring";
import { evaluateMarkingFormula } from "@/lib/formulaEngine";
import styles from "./page.module.css";

const PLAYGROUND_FORMULAS = [
  {
    id: "grace",
    label: "1 Grace Miss",
    formula: "correct * 2 - max(0, incorrect - 1) * 0.5",
  },
  {
    id: "comp",
    label: "Competitive (+4 / −1)",
    formula: "correct * 4 - incorrect * 1",
  },
  {
    id: "cluster",
    label: "Cluster Penalty",
    formula: "correct * 3 - floor(incorrect / 2) * 1",
  },
  {
    id: "floor",
    label: "Floored at Zero",
    formula: "max(0, correct * 2 - incorrect * 1.5)",
  },
] as const;

export default function HomePage() {
  const [firstName, setFirstName] = useState("");
  const [draftCount, setDraftCount] = useState(0);
  const [paperCount, setPaperCount] = useState(0);
  const [formulaIdx, setFormulaIdx] = useState(0);
  const [correctN, setCorrectN] = useState(6);
  const [wrongN, setWrongN] = useState(3);
  const [customFormula, setCustomFormula] = useState<string>(PLAYGROUND_FORMULAS[0].formula);
  const [privacyRaw, setPrivacyRaw] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      const p = loadProfile();
      setFirstName(p.firstName);
      setDraftCount(loadDrafts().length);
      setPaperCount(loadPapers().length);
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const evalRes = evaluateMarkingFormula(customFormula, {
    correct: correctN,
    incorrect: wrongN,
    skipped: 0,
    partial: 0,
    attempted: correctN + wrongN,
    total: correctN + wrongN,
    max_possible: (correctN + wrongN) * 4,
  });

  return (
    <>
      <SiteHeader />
      <main id="main-content">
        <section className={styles.hero}>
          <div className={styles.heroAmbient} aria-hidden="true" />
          <div className={`container ${styles.heroGrid}`}>
            <div className={styles.heroCopy}>
              {firstName ? (
                <p className="eyebrow" style={{ color: "var(--accent)" }}>
                  Welcome back, {firstName}
                </p>
              ) : (
                <p className="eyebrow">Personal AI Exam Studio</p>
              )}

              <h1 className={styles.heroTitle}>
                Exam papers tailored to how you actually study.
              </h1>

              <p className={styles.heroSubtitle}>
                Build custom papers from your syllabus or upload a past exam to predict its topics,
                difficulty, and rules automatically. Design your own marking formulas, check proofs
                step-by-step with photos, and keep everything private on your device.
              </p>

              <div className={styles.heroActions}>
                <Link
                  href={firstName ? "/studio" : "/onboarding"}
                  className="btn btn-primary btn-lg"
                >
                  <span>{firstName ? "Open Paper Studio" : "Begin Setup"}</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link href="/paper?demo=1" className="btn btn-secondary btn-lg">
                  Explore Sample Paper
                </Link>
              </div>

              <div className={styles.heroMetaRow}>
                <span className={styles.heroMetaItem}>
                  <ShieldCheck size={15} color="var(--success)" aria-hidden="true" />
                  100% local &amp; serverless
                </span>
                <span className={styles.heroMetaItem}>
                  <Smartphone size={15} aria-hidden="true" />
                  Mobile chat or BYOK API
                </span>
                {draftCount > 0 || paperCount > 0 ? (
                  <Link
                    href="/library"
                    className={styles.heroMetaItem}
                    style={{ color: "var(--accent)", fontWeight: 560 }}
                  >
                    {draftCount} draft{draftCount === 1 ? "" : "s"} · {paperCount} paper
                    {paperCount === 1 ? "" : "s"} saved →
                  </Link>
                ) : null}
              </div>
            </div>

            <HeroPaper3D localName={firstName || undefined} />
          </div>
        </section>

        <section style={{ paddingBlock: "22px", borderBlock: "1px solid var(--border)", background: "var(--bg-subtle)" }}>
          <div className="container" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "16px" }}>
            <span className="eyebrow">Built for mobile chat &amp; direct API</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "24px", alignItems: "center" }}>
              {(
                [
                  { id: "claude", name: "Claude" },
                  { id: "openai", name: "ChatGPT" },
                  { id: "gemini", name: "Gemini" },
                ] as const
              ).map((prov) => (
                <span key={prov.id} style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: 580, fontSize: "0.95rem", color: "var(--ink-2)" }}>
                  <ProviderGlyph provider={prov.id} size={18} />
                  {prov.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Live Custom Formula Engine Playground */}
        <section className={styles.section}>
          <div className="container">
            <BlurFade>
              <div className={styles.sectionHead}>
                <span className="eyebrow">Full Custom Marking Engine</span>
                <h2 className={styles.sectionTitle}>Write any scoring rule you can imagine.</h2>
                <p className={styles.sectionDesc}>
                  Go far beyond fixed marks. Configure positive or negative penalties, grace misses,
                  floors, caps, completion bonuses, rubric criteria, or write your own live formula.
                </p>
              </div>
            </BlurFade>

            <BlurFade delay={0.08}>
              <div className={`surface-card ${styles.playground}`}>
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                    {PLAYGROUND_FORMULAS.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`btn btn-sm ${idx === formulaIdx ? "btn-primary" : "btn-secondary"}`}
                        onClick={() => {
                          setFormulaIdx(idx);
                          setCustomFormula(item.formula);
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>

                  <div className="field-group">
                    <label htmlFor="pg-formula" className="field-label">
                      Edit formula directly
                    </label>
                    <input
                      id="pg-formula"
                      type="text"
                      className="mono"
                      value={customFormula}
                      onChange={(e) => setCustomFormula(e.target.value)}
                      style={{ fontSize: "0.86rem" }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
                        <label htmlFor="pg-correct">Correct</label>
                        <span className="mono" style={{ fontWeight: 620 }}>{correctN}</span>
                      </div>
                      <input id="pg-correct" type="range" min={0} max={10} value={correctN} onChange={(e) => setCorrectN(Number(e.target.value))} />
                    </div>
                    <div className="field-group">
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem" }}>
                        <label htmlFor="pg-wrong">Incorrect</label>
                        <span className="mono" style={{ fontWeight: 620 }}>{wrongN}</span>
                      </div>
                      <input id="pg-wrong" type="range" min={0} max={10} value={wrongN} onChange={(e) => setWrongN(Number(e.target.value))} />
                    </div>
                  </div>
                </div>

                <div style={{ padding: "24px", borderRadius: "var(--radius-lg)", background: "var(--paper)", border: "1px solid var(--border-strong)", display: "flex", flexDirection: "column", gap: "10px" }}>
                  <span className="eyebrow">Live Score Output</span>
                  {evalRes.ok ? (
                    <div className="mono" style={{ fontSize: "clamp(2.2rem, 5vw, 3.2rem)", fontWeight: 700, letterSpacing: "-0.04em" }}>
                      {formatMark(evalRes.value)}{" "}
                      <span style={{ fontSize: "0.38em", color: "var(--ink-3)" }}>pts</span>
                    </div>
                  ) : (
                    <p style={{ color: "var(--danger)", fontSize: "0.9rem" }}>{evalRes.error}</p>
                  )}
                  <p className="field-hint mono" style={{ fontSize: "0.78rem" }}>
                    Variables: correct, incorrect, skipped, partial, attempted, total
                  </p>
                </div>
              </div>
            </BlurFade>
          </div>
        </section>

        {/* Feature Bento Grid */}
        <section className={styles.section} style={{ paddingTop: 0 }}>
          <div className="container">
            <BlurFade>
              <div className={styles.sectionHead}>
                <span className="eyebrow">Everything you need for solo prep</span>
                <h2 className={styles.sectionTitle}>Built around real study sessions, zero noise.</h2>
              </div>
            </BlurFade>

            <div className={styles.bento}>
              <SpotlightCard className={styles.span7}>
                <div className={styles.cardInner}>
                  <FileSearch size={20} color="var(--accent)" strokeWidth={1.7} aria-hidden="true" />
                  <h3 className={styles.cardTitle}>Practice Your Past Paper</h3>
                  <p className={styles.cardBody}>
                    Upload a previous exam PDF or clicked photos. Vellum predicts the syllabus,
                    topic weightage, difficulty mix, and marking scheme—then converts it into a
                    printable PDF booklet or generates a brand-new mock from the same blueprint.
                  </p>
                  <div style={{ marginTop: "auto" }}>
                    <Link href="/studio" className="btn btn-secondary btn-sm">
                      Open Practice Mode <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </SpotlightCard>

              <SpotlightCard className={styles.span5}>
                <div className={styles.cardInner}>
                  <Sliders size={20} color="var(--accent)" strokeWidth={1.7} aria-hidden="true" />
                  <h3 className={styles.cardTitle}>Your Own Reading Space</h3>
                  <p className={styles.cardBody}>
                    Customize typography, paper surface, density, Focus Mode (one question at a
                    time), hints, rough-work scratchpads, and confidence calibration.
                  </p>
                </div>
              </SpotlightCard>

              <SpotlightCard className={styles.span4}>
                <div className={styles.cardInner}>
                  <Lock size={20} color="var(--accent)" strokeWidth={1.7} aria-hidden="true" />
                  <h3 className={styles.cardTitle}>Private &lt;name&gt; Tokens</h3>
                  <p className={styles.cardBody}>
                    Your first name stays strictly in localStorage. AI emits{" "}
                    <span className="token-badge">&lt;name&gt;</span> and Vellum replaces it on
                    your screen.
                  </p>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ alignSelf: "flex-start", paddingLeft: 0, color: "var(--accent)" }}
                    onClick={() => setPrivacyRaw((v) => !v)}
                  >
                    {privacyRaw ? `Preview: "${firstName || "Priya"}"` : "Preview raw: \"<name>\""}
                  </button>
                </div>
              </SpotlightCard>

              <SpotlightCard className={styles.span4}>
                <div className={styles.cardInner}>
                  <ImageIcon size={20} color="var(--accent)" strokeWidth={1.7} aria-hidden="true" />
                  <h3 className={styles.cardTitle}>Rubric &amp; Photo Checking</h3>
                  <p className={styles.cardBody}>
                    Check proofs criterion-by-criterion yourself or upload handwritten diagram
                    photos for AI feedback—then retry only the questions you missed.
                  </p>
                </div>
              </SpotlightCard>

              <SpotlightCard className={styles.span4}>
                <div className={styles.cardInner}>
                  <Sparkles size={20} color="var(--accent)" strokeWidth={1.7} aria-hidden="true" />
                  <h3 className={styles.cardTitle}>Clean Shareable Links</h3>
                  <p className={styles.cardBody}>
                    Share formatted exams with a single link—no backend database, no sign-in walls,
                    and your personal name automatically stripped.
                  </p>
                </div>
              </SpotlightCard>
            </div>
          </div>
        </section>

        <section className={styles.section} style={{ paddingTop: 0 }}>
          <div className="container">
            <BlurFade>
              <div className={styles.ctaBanner}>
                <span className="eyebrow">Ready when you are</span>
                <h2 className="paper-serif" style={{ fontSize: "clamp(1.9rem, 4vw, 3rem)", fontWeight: 600 }}>
                  Precision exams, entirely yours.
                </h2>
                <p style={{ color: "var(--ink-2)", maxWidth: "48ch" }}>
                  No accounts, no backend database, no fluff. Build your exact rules and master
                  every section.
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "12px", justifyContent: "center" }}>
                  <Link href="/onboarding" className="btn btn-primary btn-lg">
                    Set Up Vellum
                  </Link>
                  <Link href="/studio" className="btn btn-secondary btn-lg">
                    Open Studio
                  </Link>
                </div>
              </div>
            </BlurFade>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`container ${styles.footerInner}`}>
          <span>Vellum · Personal AI Exam Studio</span>
          <div style={{ display: "flex", gap: "20px", flexWrap: "wrap" }}>
            <Link href="/studio">Studio</Link>
            <Link href="/library">Library</Link>
            <Link href="/settings">Settings</Link>
            <Link href="/onboarding">Setup</Link>
          </div>
        </div>
      </footer>
    </>
  );
}
