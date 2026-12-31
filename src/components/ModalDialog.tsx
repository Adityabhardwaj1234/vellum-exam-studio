"use client";

import React, { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: number;
  children: React.ReactNode;
}

function canTransitionDisplay(): boolean {
  if (typeof window === "undefined" || !window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  void getComputedStyle(probe).display;
  probe.style.display = "none";
  const supported = getComputedStyle(probe).display === "block";
  probe.remove();
  return supported;
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 600,
  children,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);

  const animatedClose = () => {
    const dialog = ref.current;
    if (!dialog || !dialog.open) return;
    const supportsNativeExit =
      typeof window !== "undefined" &&
      window.CSS?.supports?.("overlay", "auto") &&
      canTransitionDisplay();

    if (supportsNativeExit) {
      dialog.close();
      return;
    }

    dialog.setAttribute("data-closing", "");
    const anims = dialog.getAnimations?.({ subtree: true }) ?? [];
    Promise.race([
      Promise.allSettled(anims.map((a) => a.finished)),
      new Promise((resolve) => setTimeout(resolve, 260)),
    ]).then(() => {
      dialog.removeAttribute("data-closing");
      if (dialog.open) dialog.close();
    });
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.removeAttribute("data-closing");
      dialog.showModal();
    } else if (!open && dialog.open) {
      animatedClose();
    }
  }, [open]);

  const titleId = `modal-title-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  const isOutside = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      style={{ maxInlineSize: `min(${maxWidth}px, calc(100vw - 24px))` }}
      {...({ closedby: "any" } as Record<string, string>)}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (ref.current) ref.current.returnValue = "";
        onClose();
      }}
      onPointerDown={(e) => {
        if (ref.current && !("closedBy" in HTMLDialogElement.prototype)) {
          pressedOutsideRef.current = isOutside(e, ref.current);
        }
      }}
      onPointerUp={(e) => {
        if (
          ref.current &&
          !("closedBy" in HTMLDialogElement.prototype) &&
          pressedOutsideRef.current &&
          isOutside(e, ref.current)
        ) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: "16px",
          padding: "20px 22px 16px",
          borderBottom: "1px solid var(--border)",
          position: "sticky",
          top: 0,
          background: "var(--surface)",
          zIndex: 2,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1 id={titleId} style={{ fontSize: "1.2rem", fontWeight: 650 }}>
            {title}
          </h1>
          {subtitle ? (
            <p className="field-hint" style={{ marginTop: "4px" }}>
              {subtitle}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={onClose}
          aria-label="Close dialog"
          style={{ padding: "0", inlineSize: "36px", flexShrink: 0 }}
        >
          <X size={18} strokeWidth={1.8} />
        </button>
      </div>
      <div style={{ padding: "20px 22px 24px" }}>{children}</div>
    </dialog>
  );
}
