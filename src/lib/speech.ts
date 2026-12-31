import { AppLanguage, UserProfile } from "./types";
import { getLanguageMeta } from "./i18n";

let activeAudio: HTMLAudioElement | null = null;

export function stopSpeaking(): void {
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function stripLatexForSpeech(text: string): string {
  return text
    .replace(/\$\$([\s\S]+?)\$\$/g, " $1 ")
    .replace(/\$([^$]+)\$/g, " $1 ")
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 over $2")
    .replace(/\\vec\{([^}]+)\}/g, "vector $1")
    .replace(/\\sqrt\{([^}]+)\}/g, "square root of $1")
    .replace(/\\[a-zA-Z]+/g, " ")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Text-to-Speech: uses OpenAI TTS API when the user has an OpenAI API key saved,
 * otherwise uses instant client-side browser speechSynthesis tuned to `language`.
 */
export async function speakText(params: {
  text: string;
  language?: AppLanguage;
  profile?: UserProfile | null;
  onDone?: () => void;
}): Promise<{ usedApi: boolean; error?: string }> {
  stopSpeaking();
  const clean = stripLatexForSpeech(params.text);
  if (!clean) {
    params.onDone?.();
    return { usedApi: false, error: "Nothing to read aloud yet." };
  }

  const openaiKey = params.profile?.apiKeys?.openai?.trim();
  if (openaiKey) {
    try {
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini-tts",
          voice: "alloy",
          input: clean.slice(0, 1200),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      activeAudio = audio;
      audio.onended = () => {
        URL.revokeObjectURL(url);
        activeAudio = null;
        params.onDone?.();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        activeAudio = null;
        params.onDone?.();
      };
      await audio.play();
      return { usedApi: true };
    } catch {
      // Fallback smoothly to browser TTS if OpenAI TTS call fails or CORS blocks it
    }
  }

  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const meta = getLanguageMeta(params.language);
    const utt = new SpeechSynthesisUtterance(clean.slice(0, 1200));
    utt.lang = meta.speechTag;
    utt.rate = 0.98;
    utt.onend = () => params.onDone?.();
    utt.onerror = () => params.onDone?.();
    window.speechSynthesis.speak(utt);
    return { usedApi: false };
  }

  params.onDone?.();
  return { usedApi: false, error: "Text-to-speech is not supported in this browser." };
}

function blobToRawBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result ?? "");
      resolve(res.includes(",") ? res.split(",")[1] : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Failed reading audio"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Transcribes recorded audio directly using the user's saved OpenAI (Whisper) or
 * Google Gemini API key. Never touches any Vellum backend server.
 */
export async function transcribeAudioWithApi(params: {
  blob: Blob;
  language?: AppLanguage;
  profile: UserProfile | null;
}): Promise<{ ok: true; text: string; providerLabel: string } | { ok: false; error: string }> {
  const openaiKey = params.profile?.apiKeys?.openai?.trim();
  const geminiKey = params.profile?.apiKeys?.gemini?.trim();
  const langMeta = getLanguageMeta(params.language);

  if (openaiKey) {
    try {
      const form = new FormData();
      form.append("file", params.blob, "dictation.webm");
      form.append("model", "whisper-1");
      form.append("language", langMeta.code);
      const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
        method: "POST",
        headers: { Authorization: `Bearer ${openaiKey}` },
        body: form,
      });
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        return { ok: false, error: `OpenAI transcription error (${res.status}): ${msg.slice(0, 140)}` };
      }
      const data = (await res.json()) as { text?: string };
      return { ok: true, text: (data.text ?? "").trim(), providerLabel: "OpenAI Whisper API" };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "OpenAI transcription failed." };
    }
  }

  if (geminiKey) {
    try {
      const base64 = await blobToRawBase64(params.blob);
      const model = params.profile?.selectedModels?.gemini || "gemini-2.5-flash";
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Transcribe this audio verbatim in ${langMeta.name} (${langMeta.nativeName}). Return ONLY the transcribed text, no quotes or commentary.`,
                  },
                  {
                    inlineData: {
                      mimeType: params.blob.type || "audio/webm",
                      data: base64,
                    },
                  },
                ],
              },
            ],
          }),
        }
      );
      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        return { ok: false, error: `Gemini transcription error (${res.status}): ${msg.slice(0, 140)}` };
      }
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = (data.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join(" ")
        .trim();
      return { ok: true, text, providerLabel: "Gemini API" };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : "Gemini transcription failed." };
    }
  }

  return {
    ok: false,
    error:
      "Voice transcription uses your own API key (OpenAI Whisper or Gemini). Add an OpenAI or Gemini API key in Settings — Claude has no direct audio-transcription endpoint.",
  };
}
