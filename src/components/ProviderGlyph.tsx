import React from "react";
import { ProviderId } from "@/lib/types";

interface ProviderGlyphProps {
  provider: ProviderId;
  size?: number;
  className?: string;
}

export function ProviderGlyph({ provider, size = 20, className }: ProviderGlyphProps) {
  if (provider === "claude") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M12 2.5v5.2M12 16.3v5.2M2.5 12h5.2M16.3 12h5.2M5.28 5.28l3.68 3.68M15.04 15.04l3.68 3.68M18.72 5.28l-3.68 3.68M8.96 15.04l-3.68 3.68"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      </svg>
    );
  }

  if (provider === "openai") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        className={className}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.7" />
        <path
          d="M12 3.8L16.5 11.5L12 20.2L7.5 12.5L12 3.8Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="2" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2.6C12.9 7.8 16.2 11.1 21.4 12C16.2 12.9 12.9 16.2 12 21.4C11.1 16.2 7.8 12.9 2.6 12C7.8 11.1 11.1 7.8 12 2.6Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.16"
      />
    </svg>
  );
}
