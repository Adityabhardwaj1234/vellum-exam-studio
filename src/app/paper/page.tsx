"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { SiteHeader } from "@/components/SiteHeader";
import { PaperWorkspace } from "@/components/PaperWorkspace";
import { ExamPaper } from "@/lib/types";
import { getPaperById, loadPapers, savePaper } from "@/lib/storage";
import { SAMPLE_DEMO_PAPER } from "@/lib/sampleData";

function PaperPageInner() {
  const params = useSearchParams();
  const id = params.get("id");
  const demo = params.get("demo");
  const [paper, setPaper] = useState<ExamPaper | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (demo === "1") {
        savePaper(SAMPLE_DEMO_PAPER);
        setPaper(SAMPLE_DEMO_PAPER);
        setLoaded(true);
        return;
      }
      if (id) {
        const found = getPaperById(id);
        setPaper(found ?? (id === SAMPLE_DEMO_PAPER.id ? SAMPLE_DEMO_PAPER : null));
        setLoaded(true);
        return;
      }
      const recent = loadPapers()[0] ?? SAMPLE_DEMO_PAPER;
      setPaper(recent);
      setLoaded(true);
    }, 0);
    return () => window.clearTimeout(t);
  }, [id, demo]);

  if (!loaded) {
    return (
      <div className="container" style={{ paddingBlock: "64px", textAlign: "center" }}>
        <p className="field-hint">Loading paper…</p>
      </div>
    );
  }

  if (!paper) {
    return (
      <div className="container" style={{ maxWidth: "600px", paddingBlock: "72px", textAlign: "center", display: "flex", flexDirection: "column", gap: "16px", alignItems: "center" }}>
        <h1 style={{ fontSize: "1.7rem" }}>Paper not found locally</h1>
        <p className="field-hint">
          Papers are stored in this browser’s localStorage. Open the Library or try the live sample paper.
        </p>
        <div style={{ display: "flex", gap: "10px" }}>
          <Link href="/library" className="btn btn-secondary">
            Open Library
          </Link>
          <Link href="/paper?demo=1" className="btn btn-primary">
            Open Sample Paper
          </Link>
        </div>
      </div>
    );
  }

  return <PaperWorkspace initialPaper={paper} />;
}

export default function PaperPage() {
  return (
    <>
      <SiteHeader />
      <main id="main-content">
        <Suspense
          fallback={
            <div className="container" style={{ paddingBlock: "64px", textAlign: "center" }}>
              <p className="field-hint">Preparing exam workspace…</p>
            </div>
          }
        >
          <PaperPageInner />
        </Suspense>
      </main>
    </>
  );
}
