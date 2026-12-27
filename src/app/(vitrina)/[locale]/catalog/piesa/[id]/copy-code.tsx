"use client";

import { useState } from "react";

/** Codul piesei, de copiat dintr-o apăsare: clientul îl trimite sau îl dictează la telefon. */
export function CopyCode({ code, copy, copied }: { code: string; copy: string; copied: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title={copy}
      onClick={() =>
        navigator.clipboard.writeText(code).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1800);
          },
          // Fără acces la clipboard, codul rămâne scris și se poate selecta.
          () => {},
        )
      }
      className="v-press inline-flex items-center gap-2.5 rounded-lg bg-(--c-surface-2) px-3 py-1.5 font-semibold text-(--c-ink) hover:bg-(--c-hover)"
    >
      <span className="select-all">{code}</span>
      <span aria-live="polite" className="font-normal text-(--c-accent)">
        {done ? copied : <span className="sr-only">{copy}</span>}
      </span>
      {done ? null : (
        <svg aria-hidden viewBox="0 0 24 24" className="size-4 text-(--c-muted)" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="9" y="9" width="11" height="11" rx="1.5" />
          <path d="M5 15H4V4h11v1" />
        </svg>
      )}
    </button>
  );
}
