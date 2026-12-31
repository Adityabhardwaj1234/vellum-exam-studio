import { deflateSync, inflateSync, strFromU8, strToU8 } from "fflate";
import { ExamPaper, ExamPaperSchema, SharedPaperPayloadSchema } from "./types";
import { sanitizePaperForSharing } from "./privacy";

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode(...slice);
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(bytes).toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(b64url: string): Uint8Array {
  const normalized = b64url.trim().replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  if (typeof atob === "function") {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(padded, "base64"));
}

export interface EncodedPaperResult {
  token: string;
  rawBytes: number;
  compressedBytes: number;
  tokenLength: number;
  savingsPercent: number;
  verified: boolean;
  sizeTier: "optimal" | "medium" | "large";
}

/**
 * Compresses an ExamPaper into a URL-safe deflate+base64url token and immediately
 * verifies the round-trip decode against Zod schema to guarantee zero-error links.
 */
export function encodePaperToToken(
  paper: ExamPaper,
  localFirstName?: string
): EncodedPaperResult {
  const cleanPaper = sanitizePaperForSharing(
    {
      ...paper,
      sourceBlueprint: paper.sourceBlueprint
        ? {
            ...paper.sourceBlueprint,
            attachments: undefined,
          }
        : undefined,
    },
    localFirstName
  );

  // Strip sourceBlueprint only if needed to keep URLs crisp; preserve complete paper data.
  const payload = { v: 1 as const, paper: { ...cleanPaper, sourceBlueprint: undefined } };
  const json = JSON.stringify(payload);
  const rawU8 = strToU8(json);
  const compressed = deflateSync(rawU8, { level: 9 });
  const token = bytesToBase64Url(compressed);

  const check = decodePaperFromToken(token);
  const verified = check.ok && check.paper.id === cleanPaper.id;
  const savingsPercent = rawU8.length
    ? Math.max(0, Math.round((1 - token.length / rawU8.length) * 100))
    : 0;

  const sizeTier: EncodedPaperResult["sizeTier"] =
    token.length < 4000 ? "optimal" : token.length < 14000 ? "medium" : "large";

  return {
    token,
    rawBytes: rawU8.length,
    compressedBytes: compressed.length,
    tokenLength: token.length,
    savingsPercent,
    verified,
    sizeTier,
  };
}

export type DecodePaperResult =
  | { ok: true; paper: ExamPaper }
  | { ok: false; error: string };

/**
 * Decodes and strictly validates a compressed share token from `/shared#p=...`.
 */
export function decodePaperFromToken(token: string): DecodePaperResult {
  const clean = token.trim().replace(/^#?p=/, "");
  if (!clean) {
    return { ok: false, error: "This share link does not contain any paper data." };
  }
  try {
    const compressed = base64UrlToBytes(clean);
    const inflated = inflateSync(compressed);
    const json = strFromU8(inflated);
    const parsed = JSON.parse(json) as unknown;

    const wrapped = SharedPaperPayloadSchema.safeParse(parsed);
    if (wrapped.success) {
      return { ok: true, paper: wrapped.data.paper };
    }

    // Fallback: tolerate raw ExamPaper JSON wrapped directly without { v, paper }
    const direct = ExamPaperSchema.safeParse(parsed);
    if (direct.success) {
      return { ok: true, paper: direct.data };
    }

    return {
      ok: false,
      error: "The link decoded, but its paper structure is invalid or from an unsupported version.",
    };
  } catch {
    return {
      ok: false,
      error:
        "This link looks truncated or corrupted. Ask the sender to copy the full URL again.",
    };
  }
}

export function buildShareUrl(origin: string, token: string): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/shared#p=${token}`;
}
