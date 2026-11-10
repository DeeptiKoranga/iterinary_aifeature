"use client";

import { useEffect, useRef, useState } from "react";

export type ChipTone = "neutral" | "ok" | "warn" | "err";

const TONE: Record<ChipTone, string> = {
  neutral: "chip",
  ok: "chip chip-ok",
  warn: "chip chip-warn",
  err: "chip chip-err",
};

export function Chip({
  children,
  tone = "neutral",
  title,
}: {
  children: React.ReactNode;
  tone?: ChipTone;
  title?: string;
}) {
  return (
    <span className={TONE[tone]} title={title}>
      {children}
    </span>
  );
}

/**
 * An editable chip -- the spec's pattern for confirming what the AI extracted
 * (§9, §11) without putting the user through a form. Click to edit, Enter to
 * commit, Escape to cancel.
 *
 * The point is correction: the model's interpretation is a proposal, and this
 * is where a user disagrees with it.
 */
export function EditableChip({
  label,
  value,
  onCommit,
  placeholder = "not set",
  inputMode = "text",
  disabled,
}: {
  label: string;
  value: string | number | null;
  onCommit: (next: string) => void | Promise<void>;
  placeholder?: string;
  inputMode?: "text" | "numeric";
  disabled?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(value == null ? "" : String(value));
  }, [value]);

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  function commit() {
    setEditing(false);
    const next = draft.trim();
    if (next !== (value == null ? "" : String(value))) onCommit(next);
  }

  if (editing) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-teal)] bg-white px-2.5 py-1">
        <span className="text-[12px] text-[var(--color-muted)]">{label}</span>
        <input
          ref={inputRef}
          value={draft}
          inputMode={inputMode}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") {
              setDraft(value == null ? "" : String(value));
              setEditing(false);
            }
          }}
          className="w-[7ch] bg-transparent text-[13px] font-medium outline-none"
          aria-label={label}
        />
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => setEditing(true)}
      className="group inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-[var(--color-line)] bg-[#fbfbf9] px-2.5 py-1 text-left hover:border-[var(--color-teal)] disabled:opacity-50"
      aria-label={`${label}: ${value ?? placeholder}. Click to edit.`}
    >
      <span className="text-[12px] text-[var(--color-muted)]">{label}</span>
      <span
        className={`text-[13px] font-medium ${
          value == null ? "italic text-[var(--color-muted)]" : ""
        }`}
      >
        {value ?? placeholder}
      </span>
      <svg
        width="11"
        height="11"
        viewBox="0 0 16 16"
        className="opacity-0 transition-opacity group-hover:opacity-60"
        aria-hidden="true"
      >
        <path
          d="M11.5 2.5l2 2L6 12l-3 1 1-3 7.5-7.5z"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
