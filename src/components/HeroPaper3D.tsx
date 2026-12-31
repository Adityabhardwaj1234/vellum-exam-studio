"use client";

import React, { useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { Check, Image as ImageIcon, ShieldCheck, Sliders } from "lucide-react";
import styles from "./HeroPaper3D.module.css";

interface HeroPaper3DProps {
  localName?: string;
}

export function HeroPaper3D({ localName }: HeroPaper3DProps) {
  const reduced = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);
  const [scheme, setScheme] = useState<"grace" | "competitive">("grace");
  const [rawView, setRawView] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const sheenX = useMotionValue(50);
  const sheenY = useMotionValue(30);

  const springCfg = { stiffness: 160, damping: 22, mass: 0.6 };
  const rotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-11, 11]), springCfg);
  const rotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [9, -9]), springCfg);

  const displayName = localName?.trim() || "Priya";
  const marking =
    scheme === "grace"
      ? { label: "1 Grace Miss", wrong: "First miss forgiven" }
      : { label: "+4 / −1", wrong: "Floor at 0" };

  return (
    <div
      ref={stageRef}
      className={styles.stage}
      onPointerMove={(e) => {
        if (reduced || !stageRef.current) return;
        const r = stageRef.current.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        mouseX.set(nx);
        mouseY.set(ny);
        sheenX.set(((e.clientX - r.left) / r.width) * 100);
        sheenY.set(((e.clientY - r.top) / r.height) * 100);
      }}
      onPointerLeave={() => {
        mouseX.set(0);
        mouseY.set(0);
        sheenX.set(50);
        sheenY.set(30);
      }}
    >
      <motion.div
        className={styles.tiltRoot}
        style={reduced ? undefined : { rotateX, rotateY, transformStyle: "preserve-3d" }}
        initial={reduced ? { opacity: 1 } : { opacity: 0, y: 28, rotateX: 12 }}
        animate={{ opacity: 1, y: 0, rotateX: 0 }}
        transition={{ duration: 0.85, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className={`${styles.backSheet} ${styles.backSheetFar}`} aria-hidden="true" />
        <div className={`${styles.backSheet} ${styles.backSheetMid}`} aria-hidden="true" />

        <div className={styles.sheet}>
          <motion.div
            aria-hidden="true"
            className={styles.sheen}
            style={{
              background: useTransform(
                [sheenX, sheenY],
                ([x, y]) =>
                  `radial-gradient(420px circle at ${x}% ${y}%, rgba(255,255,255,0.28), transparent 62%)`
              ),
            }}
          />

          <div className={styles.sheetTop}>
            <div>
              <span className={styles.kicker}>EXAM PAPER · SECTION A</span>
              <h3 className={`paper-serif ${styles.sheetTitle}`}>
                Electrostatics &amp; Gauss’s Law
              </h3>
            </div>
            <span className={`mono ${styles.schemePill}`}>{marking.label}</span>
          </div>

          <p className={styles.greeting}>
            Welcome,{" "}
            <button
              type="button"
              className={styles.tokenToggle}
              onClick={() => setRawView((v) => !v)}
              title="Click to inspect raw <name> privacy token"
            >
              {rawView ? "<name>" : displayName}
            </button>
            . Tag your confidence, check proofs by rubric, and refine every rule to fit your prep.
          </p>

          <div className={styles.divider} />

          <div className={styles.question}>
            <div className={styles.qHead}>
              <span className="mono">Q1</span>
              <span className={styles.qMeta}>{marking.wrong}</span>
            </div>
            <p className={`paper-serif ${styles.qText}`}>
              A neutral conducting sphere holds an off-center cavity with charge +q. How does the
              induced charge spread across its outer surface?
            </p>
            <div className={styles.options}>
              <div className={styles.opt}>A) Nearest the cavity charge</div>
              <div className={`${styles.opt} ${styles.optSelected}`}>
                <Check size={13} strokeWidth={2.5} aria-hidden="true" />
                <span>B) Uniformly over the outer surface</span>
              </div>
            </div>
          </div>

          <div className={styles.proofStrip}>
            <div className={styles.proofMeta}>
              <ImageIcon size={14} strokeWidth={1.7} aria-hidden="true" />
              <span>Section C · Rubric &amp; proof photo</span>
            </div>
            <span className={styles.proofTag}>Self / AI Check</span>
          </div>

          <div className={styles.sheetFooter}>
            <span className="mono">claude-sonnet-4-5</span>
            <div className={styles.miniSwitch} role="group" aria-label="Preview custom rule">
              <button
                type="button"
                className={scheme === "grace" ? styles.miniActive : ""}
                onClick={() => setScheme("grace")}
              >
                Grace Rule
              </button>
              <button
                type="button"
                className={scheme === "competitive" ? styles.miniActive : ""}
                onClick={() => setScheme("competitive")}
              >
                +4 / −1
              </button>
            </div>
          </div>
        </div>

        <div className={styles.floatPrivacy}>
          <ShieldCheck size={14} strokeWidth={2} aria-hidden="true" />
          <span>0 bytes of name sent</span>
        </div>

        <div className={styles.floatCompress}>
          <Sliders size={13} aria-hidden="true" />
          <span>Custom formulas</span>
        </div>
      </motion.div>
    </div>
  );
}
