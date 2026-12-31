import { NumberingStyle, TimeFormat } from "./types";

const ROMAN_PAIRS: Array<[number, string]> = [
  [1000, "M"],
  [900, "CM"],
  [500, "D"],
  [400, "CD"],
  [100, "C"],
  [90, "XC"],
  [50, "L"],
  [40, "XL"],
  [10, "X"],
  [9, "IX"],
  [5, "V"],
  [4, "IV"],
  [1, "I"],
];

export function toRoman(num: number, lowercase = true): string {
  let n = Math.max(1, Math.min(3999, Math.floor(num)));
  let out = "";
  for (const [val, sym] of ROMAN_PAIRS) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return lowercase ? out.toLowerCase() : out;
}

export function formatQuestionLabel(num: number, style: NumberingStyle = "arabic"): string {
  if (style === "roman_lower") return `(${toRoman(num, true)})`;
  if (style === "roman_upper") return `${toRoman(num, false)}`;
  if (style === "alpha") {
    const idx = Math.max(0, num - 1);
    return `${String.fromCharCode(97 + (idx % 26))}`;
  }
  return `Q${num}`;
}

export function formatTimer(totalSeconds: number, format: TimeFormat = "mm:ss"): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (format === "hh:mm:ss") {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  if (format === "compact") {
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${String(secs).padStart(2, "0")}s`;
    return `${secs}s`;
  }
  const totalMins = Math.floor(safe / 60);
  return `${String(totalMins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const LATEX_SNIPPETS: Array<{ label: string; insert: string; title: string }> = [
  { label: "a/b", insert: "\\frac{a}{b}", title: "Fraction" },
  { label: "x²", insert: "x^{2}", title: "Exponent" },
  { label: "√x", insert: "\\sqrt{x}", title: "Square root" },
  { label: "∫", insert: "\\int_{a}^{b} f(x)\\,dx", title: "Definite integral" },
  { label: "∑", insert: "\\sum_{i=1}^{n} a_i", title: "Summation" },
  { label: "lim", insert: "\\lim_{x \\to 0}", title: "Limit" },
  { label: "v⃗", insert: "\\vec{E}", title: "Vector" },
  { label: "∇", insert: "\\nabla \\cdot \\vec{E} = \\frac{\\rho}{\\varepsilon_0}", title: "Divergence" },
  { label: "π", insert: "\\pi", title: "Pi" },
  { label: "±", insert: "\\pm", title: "Plus-minus" },
  { label: "≤", insert: "\\le", title: "Less or equal" },
  { label: "∞", insert: "\\infty", title: "Infinity" },
];
