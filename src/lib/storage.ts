import {
  ColorSchemePref,
  DEFAULT_READER_PREFS,
  ExamBlueprint,
  ExamPaper,
  PaperAttemptRecord,
  ReaderPrefs,
  UserProfile,
} from "./types";

const KEYS = {
  profile: "vellum:v1:profile",
  drafts: "vellum:v1:drafts",
  humanDrafts: "vellum:v1:human-drafts",
  activeDraftId: "vellum:v1:active-draft",
  papers: "vellum:v1:papers",
  attempts: "vellum:v1:attempts",
  colorScheme: "vellum:v1:color-scheme",
  readerPrefs: "vellum:v1:reader-prefs",
} as const;

const IDB_NAME = "vellum-blobs-v1";
const IDB_STORE = "blobs";

const DEFAULT_PROFILE: UserProfile = {
  firstName: "",
  uiLanguage: "en",
  defaultPaperLanguage: "en",
  onboardingComplete: false,
  mode: "agent",
  provider: "claude",
  apiKeys: {},
  selectedModels: {},
  fetchedModels: {},
  agentChecklistDone: {},
  updatedAt: 0,
};

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): boolean {
  if (!canUseStorage()) return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function loadProfile(): UserProfile {
  const stored = readJson<Partial<UserProfile>>(KEYS.profile, {});
  return {
    ...DEFAULT_PROFILE,
    ...stored,
    apiKeys: stored.apiKeys ?? {},
    selectedModels: stored.selectedModels ?? {},
    fetchedModels: stored.fetchedModels ?? {},
    agentChecklistDone: stored.agentChecklistDone ?? {},
  };
}

export function saveProfile(next: UserProfile): boolean {
  return writeJson(KEYS.profile, { ...next, updatedAt: Date.now() });
}

export function loadDrafts(): ExamBlueprint[] {
  return readJson<ExamBlueprint[]>(KEYS.drafts, []);
}

export function saveDraft(draft: ExamBlueprint): boolean {
  const all = loadDrafts();
  const next = [
    { ...draft, updatedAt: Date.now() },
    ...all.filter((d) => d.id !== draft.id),
  ];
  writeJson(KEYS.activeDraftId, draft.id);
  return writeJson(KEYS.drafts, next);
}

export function deleteDraft(id: string): void {
  const next = loadDrafts().filter((d) => d.id !== id);
  writeJson(KEYS.drafts, next);
  if (getActiveDraftId() === id) {
    if (canUseStorage()) window.localStorage.removeItem(KEYS.activeDraftId);
  }
}

export function loadHumanDrafts(): ExamPaper[] {
  return readJson<ExamPaper[]>(KEYS.humanDrafts, []);
}

export function saveHumanDraft(paper: ExamPaper): boolean {
  const all = loadHumanDrafts();
  const next = [
    { ...paper, authorType: "human" as const, origin: "human_authored" as const },
    ...all.filter((d) => d.id !== paper.id),
  ];
  return writeJson(KEYS.humanDrafts, next);
}

export function deleteHumanDraft(id: string): void {
  writeJson(
    KEYS.humanDrafts,
    loadHumanDrafts().filter((d) => d.id !== id)
  );
}

export function getActiveDraftId(): string | null {
  if (!canUseStorage()) return null;
  try {
    return window.localStorage.getItem(KEYS.activeDraftId);
  } catch {
    return null;
  }
}

export function loadPapers(): ExamPaper[] {
  return readJson<ExamPaper[]>(KEYS.papers, []);
}

export function getPaperById(id: string): ExamPaper | null {
  return loadPapers().find((p) => p.id === id) ?? null;
}

export function savePaper(paper: ExamPaper): boolean {
  const all = loadPapers();
  const next = [paper, ...all.filter((p) => p.id !== paper.id)];
  return writeJson(KEYS.papers, next);
}

export function deletePaper(id: string): void {
  writeJson(
    KEYS.papers,
    loadPapers().filter((p) => p.id !== id)
  );
  const attempts = readJson<Record<string, PaperAttemptRecord>>(KEYS.attempts, {});
  delete attempts[id];
  writeJson(KEYS.attempts, attempts);
}

export function loadAttempt(paperId: string): PaperAttemptRecord | null {
  const all = readJson<Record<string, PaperAttemptRecord>>(KEYS.attempts, {});
  return all[paperId] ?? null;
}

export function saveAttempt(record: PaperAttemptRecord): boolean {
  const all = readJson<Record<string, PaperAttemptRecord>>(KEYS.attempts, {});
  all[record.paperId] = record;
  return writeJson(KEYS.attempts, all);
}

export function loadColorSchemePref(): ColorSchemePref {
  if (!canUseStorage()) return "system";
  try {
    const v = window.localStorage.getItem(KEYS.colorScheme);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function saveColorSchemePref(pref: ColorSchemePref): void {
  if (!canUseStorage()) return;
  try {
    if (pref === "system") {
      window.localStorage.removeItem(KEYS.colorScheme);
    } else {
      window.localStorage.setItem(KEYS.colorScheme, pref);
    }
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute("content", pref === "system" ? "light dark" : pref);
    }
  } catch {
    // Ignore storage denial
  }
}

export function loadReaderPrefs(): ReaderPrefs {
  const stored = readJson<Partial<ReaderPrefs>>(KEYS.readerPrefs, {});
  return { ...DEFAULT_READER_PREFS, ...stored };
}

export function saveReaderPrefs(prefs: ReaderPrefs): void {
  writeJson(KEYS.readerPrefs, prefs);
}

export function getLocalStorageStats(): {
  totalBytes: number;
  profileBytes: number;
  draftsBytes: number;
  papersBytes: number;
  attemptsBytes: number;
} {
  if (!canUseStorage()) {
    return {
      totalBytes: 0,
      profileBytes: 0,
      draftsBytes: 0,
      papersBytes: 0,
      attemptsBytes: 0,
    };
  }
  const size = (key: string) => {
    try {
      const v = window.localStorage.getItem(key);
      return v ? new Blob([v]).size : 0;
    } catch {
      return 0;
    }
  };
  const profileBytes = size(KEYS.profile);
  const draftsBytes = size(KEYS.drafts) + size(KEYS.humanDrafts);
  const papersBytes = size(KEYS.papers);
  const attemptsBytes = size(KEYS.attempts);
  return {
    totalBytes: profileBytes + draftsBytes + papersBytes + attemptsBytes,
    profileBytes,
    draftsBytes,
    papersBytes,
    attemptsBytes,
  };
}

export function exportAllLocalData(): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: 1,
      profile: { ...loadProfile(), apiKeys: {} }, // Never dump raw API keys in casual exports
      drafts: loadDrafts(),
      humanDrafts: loadHumanDrafts(),
      papers: loadPapers(),
      attempts: readJson<Record<string, PaperAttemptRecord>>(KEYS.attempts, {}),
    },
    null,
    2
  );
}

export function importLocalData(rawJson: string): { ok: boolean; message: string } {
  try {
    const parsed = JSON.parse(rawJson) as {
      drafts?: ExamBlueprint[];
      humanDrafts?: ExamPaper[];
      papers?: ExamPaper[];
      attempts?: Record<string, PaperAttemptRecord>;
    };
    if (Array.isArray(parsed.drafts)) {
      const existing = loadDrafts();
      const map = new Map(existing.map((d) => [d.id, d]));
      for (const d of parsed.drafts) {
        if (d && typeof d.id === "string") map.set(d.id, d);
      }
      writeJson(KEYS.drafts, [...map.values()]);
    }
    if (Array.isArray(parsed.humanDrafts)) {
      const existing = loadHumanDrafts();
      const map = new Map(existing.map((d) => [d.id, d]));
      for (const d of parsed.humanDrafts) {
        if (d && typeof d.id === "string") map.set(d.id, d);
      }
      writeJson(KEYS.humanDrafts, [...map.values()]);
    }
    if (Array.isArray(parsed.papers)) {
      const existing = loadPapers();
      const map = new Map(existing.map((p) => [p.id, p]));
      for (const p of parsed.papers) {
        if (p && typeof p.id === "string") map.set(p.id, p);
      }
      writeJson(KEYS.papers, [...map.values()]);
    }
    if (parsed.attempts && typeof parsed.attempts === "object") {
      const existing = readJson<Record<string, PaperAttemptRecord>>(KEYS.attempts, {});
      writeJson(KEYS.attempts, { ...existing, ...parsed.attempts });
    }
    return { ok: true, message: "Backup merged into your local library." };
  } catch {
    return { ok: false, message: "Backup file could not be parsed as valid JSON." };
  }
}

export async function clearAllLocalData(): Promise<void> {
  if (canUseStorage()) {
    Object.values(KEYS).forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // Ignore
      }
    });
  }
  await clearAllBlobs();
}

// ---------- IndexedDB Blob Store for PDFs, Syllabus Photos, and Proof Images ----------

function openBlobDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

export async function saveBlob(id: string, blob: Blob): Promise<boolean> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}

export async function loadBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openBlobDb();
    const res = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return res;
  } catch {
    return null;
  }
}

export async function deleteBlob(id: string): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}

export async function getBlobStoreStats(): Promise<{ count: number; totalBytes: number }> {
  try {
    const db = await openBlobDb();
    const stats = await new Promise<{ count: number; totalBytes: number }>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as Blob[]) ?? [];
        const totalBytes = items.reduce((sum, b) => sum + (b?.size ?? 0), 0);
        resolve({ count: items.length, totalBytes });
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
    return stats;
  } catch {
    return { count: 0, totalBytes: 0 };
  }
}

export async function clearAllBlobs(): Promise<void> {
  try {
    const db = await openBlobDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
}
