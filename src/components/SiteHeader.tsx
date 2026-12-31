"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Settings, Sparkles, X } from "lucide-react";
import { loadProfile } from "@/lib/storage";
import { useAppLanguage } from "@/lib/i18n";
import styles from "./SiteHeader.module.css";

function NavLinksInner({
  labels,
  onNavigate,
}: {
  labels: { aiStudio: string; buildPaper: string; library: string; settings: string };
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const items = [
    { href: "/studio", label: labels.aiStudio },
    { href: "/create", label: labels.buildPaper },
    { href: "/library", label: labels.library },
    { href: "/settings", label: labels.settings },
  ];
  return (
    <>
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
            aria-current={active ? "page" : undefined}
            onClick={onNavigate}
          >
            {item.label}
          </Link>
        );
      })}
    </>
  );
}

export function SiteHeader() {
  const { t } = useAppLanguage();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [firstName, setFirstName] = useState<string>("");

  useEffect(() => {
    const sync = () => setFirstName(loadProfile().firstName);
    const id = window.setTimeout(sync, 0);
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const fallbackLinks = [
    { href: "/studio", label: t.nav.aiStudio },
    { href: "/create", label: t.nav.buildPaper },
    { href: "/library", label: t.nav.library },
    { href: "/settings", label: t.nav.settings },
  ];

  return (
    <header className={`${styles.header} ${scrolled ? styles.scrolled : ""}`}>
      <div className={`container ${styles.inner}`}>
        <Link href="/" className={styles.brand} aria-label="Vellum home">
          <span className={styles.logoMark} aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M5 4.5h9l5 5v10a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 19.5V6A1.5 1.5 0 0 1 5.5 4.5Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinejoin="round"
              />
              <path d="M13.5 4.5v5h5" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M8 13h8M8 16.5h5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </span>
          <span className={styles.wordmark}>Vellum</span>
        </Link>

        <nav className={styles.desktopNav} aria-label="Primary">
          <Suspense
            fallback={fallbackLinks.map((item) => (
              <Link key={item.href} href={item.href} className={styles.navLink}>
                {item.label}
              </Link>
            ))}
          >
            <NavLinksInner labels={t.nav} />
          </Suspense>
        </nav>

        <div className={styles.actions}>
          {firstName ? (
            <Link href="/studio" className="btn btn-primary btn-sm">
              <Sparkles size={14} strokeWidth={1.8} aria-hidden="true" />
              <span>{t.nav.openStudio}</span>
            </Link>
          ) : (
            <Link href="/onboarding" className="btn btn-primary btn-sm">
              {t.nav.getStarted}
            </Link>
          )}
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${styles.menuBtn}`}
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <nav className={styles.mobileDrawer} aria-label="Mobile navigation">
          <div className={`container ${styles.mobileLinks}`}>
            <Suspense fallback={null}>
              <NavLinksInner labels={t.nav} onNavigate={() => setMobileOpen(false)} />
            </Suspense>
            <Link
              href="/onboarding"
              className={styles.navLink}
              onClick={() => setMobileOpen(false)}
            >
              <Settings size={15} aria-hidden="true" style={{ display: "inline", marginRight: 6 }} />
              {t.nav.setup}
            </Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
