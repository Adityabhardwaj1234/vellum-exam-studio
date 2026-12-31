export const NAME_TOKEN = "<name>";

/**
 * Extracts only the first name token so full names / extra info are never stored or echoed.
 */
export function normalizeFirstName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";
  return cleaned.split(" ")[0].slice(0, 32);
}

/**
 * Replaces literal `<name>` placeholders with the user's locally stored first name.
 * Runs strictly client-side at render time.
 */
export function hydrateNameToken(
  text: string | undefined | null,
  firstName: string | undefined | null,
  fallback = "Candidate"
): string {
  if (!text) return "";
  const safeName = normalizeFirstName(firstName ?? "") || fallback;
  return text.replace(/<\s*name\s*>/gi, safeName);
}

/**
 * Scrubs any accidental occurrence of the user's first name from outgoing prompts or share URLs,
 * replacing whole-word matches with the `<name>` placeholder token.
 * Short 1-2 character names are skipped to avoid corrupting normal English words.
 */
export function scrubLocalName(text: string, firstName: string | undefined | null): string {
  const safeName = normalizeFirstName(firstName ?? "");
  if (!safeName || safeName.length < 3) return text;
  const escaped = safeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`\\b${escaped}\\b`, "gi");
  return text.replace(pattern, NAME_TOKEN);
}

/**
 * Checks whether an outgoing payload contains the user's local first name.
 */
export function containsLocalName(text: string, firstName: string | undefined | null): boolean {
  const safeName = normalizeFirstName(firstName ?? "");
  if (!safeName || safeName.length < 3) return false;
  const escaped = safeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`, "i").test(text);
}

/**
 * Deeply scrubs `<name>` across strings inside an exam paper object before sharing via URL.
 */
export function sanitizePaperForSharing<T>(value: T, firstName: string | undefined | null): T {
  if (typeof value === "string") {
    return scrubLocalName(value, firstName) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePaperForSharing(item, firstName)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "attachments") continue; // Never embed local binary file metadata in shared URLs
      out[k] = sanitizePaperForSharing(v, firstName);
    }
    return out as T;
  }
  return value;
}
