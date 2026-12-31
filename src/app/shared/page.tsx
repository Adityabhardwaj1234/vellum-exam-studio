"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { PaperWorkspace } from "@/components/PaperWorkspace";
import { decodePaperFromToken } from "@/lib/compression";
import { ExamPaper } from "@/lib/types";

export default function SharedPaperPage() {
  const [paper, setPaper] = useState<ExamPaper | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const decodeFromHash = () => {
      const hash = window.location.hash || "";
      const match = hash.match(/#p=([^&]+)/);
      if (!match) {
        setError("No compressed exam payload found in this link.");
        setLoading(false);
        return;
      }
      const res = decodePaperFromToken(match[1]);
      if (res.ok) {
        setPaper(res.paper);
        setError("");
      } else {
        setPaper(null);
        setError(res.error);
      }
      setLoading(false);
    };

    decodeFromHash();
    window.addEventListener("hashchange", decodeFromHash);
    return () => window.removeEventListener("hashchange", decodeFromHash);
  }, []);

  return (
    <>
      <SiteHeader />
      <main id="main-content">
        {loading ? (
          <div className="container" style={{ paddingBlock: "72px", textAlign: "center" }}>
            <p className="field-hint">Decompressing shared exam paper…</p>
          </div>
        ) : paper ? (
          <PaperWorkspace initialPaper={paper} isSharedPreview />
        ) : (
          <div
            className="container"
            style={{
              maxWidth: "560px",
              paddingBlock: "72px",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <AlertTriangle size={28} color="var(--warning)" aria-hidden="true" />
            <h1 style={{ fontSize: "1.65rem" }}>Could not open shared exam</h1>
            <p className="field-hint">{error}</p>
            <div style={{ display: "flex", gap: "10px", marginTop: "6px", flexWrap: "wrap", justifyContent: "center" }}>
              <Link href="/paper?demo=1" className="btn btn-primary">
                Try Sample Paper
              </Link>
              <Link href="/studio" className="btn btn-secondary">
                Open Studio
              </Link>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
