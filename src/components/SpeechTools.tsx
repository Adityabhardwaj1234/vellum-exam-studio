"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Mic, MicOff, Square, Volume2 } from "lucide-react";
import { AppLanguage, UserProfile } from "@/lib/types";
import { getUiStrings } from "@/lib/i18n";
import { speakText, stopSpeaking, transcribeAudioWithApi } from "@/lib/speech";

interface SpeechToolsProps {
  text: string;
  onTranscript?: (transcript: string) => void;
  language?: AppLanguage;
  uiLanguage?: AppLanguage;
  profile: UserProfile | null;
  compact?: boolean;
  readOnly?: boolean;
}

export function SpeechTools({
  text,
  onTranscript,
  language = "en",
  uiLanguage = "en",
  profile,
  compact = false,
  readOnly = false,
}: SpeechToolsProps) {
  const t = getUiStrings(uiLanguage);
  const [speaking, setSpeaking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      if (mediaRef.current && mediaRef.current.state !== "inactive") {
        mediaRef.current.stop();
      }
    };
  }, []);

  const hasTranscriptionKey = Boolean(
    profile?.apiKeys?.openai?.trim() || profile?.apiKeys?.gemini?.trim()
  );

  const handleToggleSpeak = async () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setNote("");
    setSpeaking(true);
    const res = await speakText({
      text,
      language,
      profile,
      onDone: () => setSpeaking(false),
    });
    if (res.error) {
      setNote(res.error);
      setSpeaking(false);
    } else if (res.usedApi) {
      setNote("Reading via your OpenAI API key");
    }
  };

  const handleToggleDictate = async () => {
    if (!onTranscript) return;
    setNote("");
    if (recording) {
      mediaRef.current?.stop();
      setRecording(false);
      return;
    }
    if (!hasTranscriptionKey) {
      setNote(
        `${t.common.apiKeyTranscriptionNote} (OpenAI or Gemini).`
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      mr.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" });
        setBusy(true);
        const res = await transcribeAudioWithApi({ blob, language, profile });
        setBusy(false);
        if (res.ok && res.text) {
          onTranscript(res.text);
          setNote(`Transcribed via ${res.providerLabel}`);
        } else if (!res.ok) {
          setNote(res.error);
        }
      };
      mediaRef.current = mr;
      mr.start();
      setRecording(true);
    } catch {
      setNote("Microphone permission denied or unavailable in this browser.");
    }
  };

  return (
    <div style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "6px" }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => void handleToggleSpeak()}
        aria-label={speaking ? t.common.stop : t.common.listen}
        style={{ minBlockSize: compact ? "28px" : "32px", padding: "0 9px", fontSize: "0.75rem" }}
      >
        {speaking ? <Square size={12} aria-hidden="true" /> : <Volume2 size={13} aria-hidden="true" />}
        <span>{speaking ? t.common.stop : t.common.listen}</span>
      </button>

      {!readOnly && onTranscript ? (
        <button
          type="button"
          className={`btn btn-sm ${recording ? "btn-danger" : "btn-ghost"}`}
          disabled={busy}
          onClick={() => void handleToggleDictate()}
          aria-label={recording ? t.common.stop : t.common.dictate}
          style={{ minBlockSize: compact ? "28px" : "32px", padding: "0 9px", fontSize: "0.75rem" }}
        >
          {recording ? <MicOff size={12} aria-hidden="true" /> : <Mic size={13} aria-hidden="true" />}
          <span>{busy ? t.common.transcribing : recording ? t.common.recording : t.common.dictate}</span>
        </button>
      ) : null}

      {!readOnly && onTranscript && !compact ? (
        <span className="field-hint" style={{ fontSize: "0.72rem" }}>
          {t.common.apiKeyTranscriptionNote}
          {!hasTranscriptionKey ? (
            <>
              {" · "}
              <Link href="/settings" style={{ color: "var(--accent)", fontWeight: 560 }}>
                {t.common.openSettings}
              </Link>
            </>
          ) : null}
        </span>
      ) : null}

      {note ? (
        <span role="status" className="field-hint" style={{ fontSize: "0.72rem", color: "var(--accent)" }}>
          {note}
        </span>
      ) : null}
    </div>
  );
}
