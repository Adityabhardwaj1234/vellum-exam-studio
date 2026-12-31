"use client";

import React, { useRef, useState } from "react";
import { Camera, FileText, Image as ImageIcon, Trash2, UploadCloud } from "lucide-react";
import { AttachmentMeta } from "@/lib/types";
import {
  ImageQualityPreset,
  compressImageFile,
  estimatePdfPages,
  formatBytes,
} from "@/lib/media";
import { deleteBlob, saveBlob } from "@/lib/storage";

interface FileDropzoneProps {
  attachments: AttachmentMeta[];
  onChange: (next: AttachmentMeta[]) => void;
  title?: string;
  helper?: string;
}

export function FileDropzone({
  attachments,
  onChange,
  title = "Upload Syllabus PDF or Clicked Photos",
  helper = "Images are compressed locally before saving to IndexedDB. Large PDFs stay off localStorage so your browser never runs out of space.",
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preset, setPreset] = useState<ImageQualityPreset>("balanced");
  const [error, setError] = useState<string>("");

  const processFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError("");
    setBusy(true);
    try {
      const added: AttachmentMeta[] = [];
      for (const file of Array.from(fileList)) {
        const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
        const isImg = file.type.startsWith("image/");
        if (!isPdf && !isImg) {
          setError(`Skipped "${file.name}" — please upload PDF or image files.`);
          continue;
        }
        if (file.size > 30 * 1024 * 1024) {
          setError(`"${file.name}" is over 30 MB. Please compress the PDF slightly first.`);
          continue;
        }

        const id = `blob_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

        if (isImg) {
          const result = await compressImageFile(file, preset);
          const stored = await saveBlob(id, result.blob);
          if (!stored) {
            setError("Browser storage refused this image. Try removing older attachments.");
            continue;
          }
          added.push({
            id,
            name: file.name,
            mimeType: result.mimeType,
            sizeOriginal: result.sizeOriginal,
            sizeStored: result.sizeStored,
            kind: "image",
            width: result.width,
            height: result.height,
            addedAt: Date.now(),
          });
        } else {
          const pages = await estimatePdfPages(file);
          const stored = await saveBlob(id, file);
          if (!stored) {
            setError("Browser storage refused this PDF.");
            continue;
          }
          added.push({
            id,
            name: file.name,
            mimeType: "application/pdf",
            sizeOriginal: file.size,
            sizeStored: file.size,
            kind: "pdf",
            pageCount: pages,
            addedAt: Date.now(),
          });
        }
      }

      if (added.length > 0) {
        onChange([...attachments, ...added]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process file.");
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (id: string) => {
    await deleteBlob(id);
    onChange(attachments.filter((a) => a.id !== id));
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
      <div
        role="button"
        tabIndex={0}
        aria-label={title}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void processFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        style={{
          border: `1.5px dashed ${dragging ? "var(--accent)" : "var(--border-strong)"}`,
          background: dragging ? "var(--accent-soft)" : "var(--bg-subtle)",
          borderRadius: "var(--radius-md)",
          padding: "22px 18px",
          textAlign: "center",
          cursor: "pointer",
          transition: "border-color 180ms ease, background-color 180ms ease",
        }}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="application/pdf,image/*"
          style={{ display: "none" }}
          onChange={(e) => {
            void processFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: "none" }}
          onChange={(e) => {
            void processFiles(e.target.files);
            e.target.value = "";
          }}
        />
        <UploadCloud
          size={24}
          strokeWidth={1.6}
          style={{ marginInline: "auto", marginBottom: "8px", color: "var(--ink-2)" }}
          aria-hidden="true"
        />
        <p style={{ fontWeight: 580, fontSize: "0.94rem" }}>
          {busy ? "Compressing & saving locally…" : title}
        </p>
        <p className="field-hint" style={{ maxWidth: "48ch", margin: "4px auto 12px" }}>
          {helper}
        </p>
        <div
          style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "8px" }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <FileText size={14} aria-hidden="true" />
            Choose PDF / Images
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => cameraRef.current?.click()}
            disabled={busy}
          >
            <Camera size={14} aria-hidden="true" />
            Click Photo
          </button>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "0.8rem",
              color: "var(--ink-2)",
            }}
          >
            <span>Photo quality</span>
            <select
              value={preset}
              onChange={(e) => setPreset(e.target.value as ImageQualityPreset)}
              style={{ minBlockSize: "34px", padding: "2px 8px", fontSize: "0.8rem" }}
            >
              <option value="compact">Compact</option>
              <option value="balanced">Balanced</option>
              <option value="crisp">Crisp</option>
            </select>
          </label>
        </div>
      </div>

      {error ? (
        <p role="alert" style={{ color: "var(--danger)", fontSize: "0.84rem" }}>
          {error}
        </p>
      ) : null}

      {attachments.length > 0 ? (
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
          }}
        >
          {attachments.map((att) => {
            const savedPct =
              att.sizeOriginal > att.sizeStored
                ? Math.round((1 - att.sizeStored / att.sizeOriginal) * 100)
                : 0;
            return (
              <li
                key={att.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  padding: "10px 12px",
                  borderRadius: "var(--radius-sm)",
                  border: "1px solid var(--border)",
                  background: "var(--surface)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                  {att.kind === "pdf" ? (
                    <FileText size={18} color="var(--danger)" aria-hidden="true" style={{ flexShrink: 0 }} />
                  ) : (
                    <ImageIcon size={18} color="var(--accent)" aria-hidden="true" style={{ flexShrink: 0 }} />
                  )}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: "0.875rem",
                        fontWeight: 540,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {att.name}
                    </div>
                    <div className="field-hint mono" style={{ fontSize: "0.75rem" }}>
                      {formatBytes(att.sizeStored)}
                      {savedPct > 0 ? ` (was ${formatBytes(att.sizeOriginal)}, −${savedPct}%)` : ""}
                      {att.pageCount ? ` · ~${att.pageCount} pg` : ""}
                      {att.width && att.height ? ` · ${att.width}×${att.height}` : ""}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-label={`Remove ${att.name}`}
                  onClick={() => void handleRemove(att.id)}
                  style={{ padding: "0", inlineSize: "34px", color: "var(--ink-3)" }}
                >
                  <Trash2 size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
