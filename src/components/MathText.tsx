"use client";

import React, { useMemo } from "react";
import katex from "katex";

interface MathTextProps {
  text: string;
  className?: string;
  style?: React.CSSProperties;
}

type Segment =
  | { kind: "text"; value: string }
  | { kind: "math"; value: string; display: boolean };

/**
 * Splits prose containing LaTeX math (`$$...$$`, `\[...\]`, `$...$`, `\(...\)`)
 * while leaving escaped `\$` prices and unmatched `$` untouched.
 */
function tokenizeMath(input: string): Segment[] {
  const segments: Segment[] = [];
  const pattern =
    /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|(?<!\\)\$(?!\s)(?:\\.|[^$\\])+?(?<!\s)\$)/g;

  let last = 0;
  for (const match of input.matchAll(pattern)) {
    const idx = match.index ?? 0;
    if (idx > last) {
      segments.push({ kind: "text", value: input.slice(last, idx).replace(/\\\$/g, "$") });
    }
    const raw = match[0];
    if (raw.startsWith("$$") && raw.endsWith("$$")) {
      segments.push({ kind: "math", value: raw.slice(2, -2), display: true });
    } else if (raw.startsWith("\\[") && raw.endsWith("\\]")) {
      segments.push({ kind: "math", value: raw.slice(2, -2), display: true });
    } else if (raw.startsWith("\\(") && raw.endsWith("\\)")) {
      segments.push({ kind: "math", value: raw.slice(2, -2), display: false });
    } else {
      segments.push({ kind: "math", value: raw.slice(1, -1), display: false });
    }
    last = idx + raw.length;
  }

  if (last < input.length) {
    segments.push({ kind: "text", value: input.slice(last).replace(/\\\$/g, "$") });
  }
  return segments;
}

/**
 * Safely renders inline and display LaTeX math via KaTeX (`trust: false`).
 * Plain text stays as React text nodes (zero XSS risk).
 */
export function MathText({ text, className, style }: MathTextProps) {
  const rendered = useMemo(() => {
    if (!text) return null;
    if (!text.includes("$") && !text.includes("\\(") && !text.includes("\\[")) {
      return text;
    }
    return tokenizeMath(text).map((seg, i) => {
      if (seg.kind === "text") {
        return <React.Fragment key={i}>{seg.value}</React.Fragment>;
      }
      const html = katex.renderToString(seg.value.trim(), {
        displayMode: seg.display,
        throwOnError: false,
        trust: false,
        strict: "ignore",
      });
      if (seg.display) {
        return (
          <span
            key={i}
            style={{ display: "block" }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
        );
      }
      return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
    });
  }, [text]);

  return (
    <span className={className} style={style}>
      {rendered}
    </span>
  );
}
