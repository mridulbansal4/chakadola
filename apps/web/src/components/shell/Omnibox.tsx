"use client";
import { ArrowUp, Loader2, Mic, MicOff, Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { filterPresets } from "@/lib/omnibox";
import { useOmnibox } from "./use-omnibox";
import { useVoice } from "./use-voice";

export const OMNIBOX_FOCUS_EVENT = "chakadola:focus-omnibox";

export function Omnibox({
  autoFocus = false,
  defaultOpenPresets = false,
  onExecuted,
}: {
  autoFocus?: boolean;
  defaultOpenPresets?: boolean;
  onExecuted?: () => void;
} = {}) {
  const [value, setValue] = useState("");
  const [presetsOpen, setPresetsOpen] = useState(defaultOpenPresets);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { run, busy, result, clear } = useOmnibox();

  const matchingPresets = useMemo(() => filterPresets(value), [value]);

  const submit = useCallback(
    (text: string) => {
      if (!text.trim() || busy) return;
      setPresetsOpen(false);
      void run(text);
      setValue("");
      onExecuted?.();
    },
    [run, busy, onExecuted],
  );

  const voice = useVoice(useCallback((t: string) => submit(t), [submit]));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(value);
  };

  useEffect(() => {
    if (!autoFocus) return;
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
  }, [autoFocus]);

  useEffect(() => {
    const onFocusCommand = () => {
      clear();
      setPresetsOpen(true);
      inputRef.current?.focus({ preventScroll: true });
      inputRef.current?.select();
    };
    window.addEventListener(OMNIBOX_FOCUS_EVENT, onFocusCommand);
    return () => window.removeEventListener(OMNIBOX_FOCUS_EVENT, onFocusCommand);
  }, [clear]);

  useEffect(() => {
    if (!result) return;
    const id = window.setTimeout(() => clear(), 5500);
    return () => window.clearTimeout(id);
  }, [result, clear]);

  useEffect(() => {
    if (!presetsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPresetsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPresetsOpen(false);
        inputRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [presetsOpen]);

  const showToast = Boolean(result && !presetsOpen);

  return (
    <div ref={wrapRef} className="relative mx-auto w-full max-w-[540px]">
      <form
        role="search"
        aria-label="Command omnibox"
        onSubmit={onSubmit}
        className="surface-elevated glow-omnibox flex h-11 w-full items-center gap-2 rounded-pill px-2 focus-within:border-[var(--ring-focus)]"
      >
        <button
          type="button"
          onClick={() => {
            clear();
            setPresetsOpen((prev) => !prev);
          }}
          aria-expanded={presetsOpen}
          aria-controls="omnibox-presets"
          aria-label={presetsOpen ? "Close quick command presets" : "Open quick command presets"}
          className="press inline-flex size-8 shrink-0 items-center justify-center rounded-pill bg-chip text-ink-icon hover:bg-surface-subtle hover:text-ink-black"
        >
          <Plus
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className={`transition-transform duration-150 ease-out ${presetsOpen ? "rotate-45" : ""}`}
          />
        </button>

        <label htmlFor="omnibox-input" className="sr-only">
          Command omnibox
        </label>
        <input
          ref={inputRef}
          id="omnibox-input"
          value={value}
          onChange={(e) => {
            const next = e.target.value;
            setValue(next);
            if (next.trim()) {
              clear();
              setPresetsOpen(true);
            }
          }}
          placeholder="Ask or command: replay B, ais140, preempt veera, bsa63…"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-base leading-6 text-ink placeholder:text-ink-muted focus:outline-none"
        />

        {!value ? (
          <kbd
            aria-hidden="true"
            className="hidden shrink-0 rounded-pill border border-border-subtle bg-chip px-2 py-0.5 font-mono text-[11px] leading-4 text-ink-muted sm:inline-block"
          >
            ⌘K
          </kbd>
        ) : null}

        {voice.supported ? (
          <button
            type="button"
            onClick={voice.toggle}
            aria-pressed={voice.listening}
            aria-label={voice.listening ? "Stop voice dictation" : "Dictate command by voice"}
            className={`press inline-flex size-8 shrink-0 items-center justify-center rounded-pill ${
              voice.listening
                ? "bg-tint-p1 text-p1"
                : "text-ink-icon hover:bg-chip hover:text-ink-black"
            }`}
          >
            {voice.listening ? (
              <MicOff size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Mic size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        ) : null}

        <button
          type="submit"
          disabled={busy || !value.trim()}
          aria-busy={busy || undefined}
          className="press inline-grid h-8 shrink-0 place-items-center rounded-pill bg-sky px-3 text-[13px] leading-5 font-medium text-on-sky hover:brightness-[0.97] disabled:cursor-default disabled:opacity-50"
        >
          <span
            className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${busy ? "invisible" : ""}`}
            aria-hidden={busy ? "true" : undefined}
          >
            <ArrowUp size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Run</span>
          </span>
          <span
            className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${busy ? "" : "invisible"}`}
            aria-hidden={busy ? undefined : "true"}
          >
            <Loader2 size={16} strokeWidth={1.5} aria-hidden="true" className={busy ? "spin" : ""} />
            <span>Run</span>
          </span>
        </button>
      </form>

      {presetsOpen && matchingPresets.length > 0 ? (
        <div
          id="omnibox-presets"
          role="region"
          aria-label="Quick command presets"
          className="bezel-card absolute top-[calc(100%+8px)] left-0 z-40 max-h-[340px] w-full overflow-y-auto overscroll-contain rounded-card shadow-[var(--shadow-omnibox)]"
        >
          <p className="border-b border-border-subtle px-4 py-2 text-xs text-ink-muted">
            Command presets · click to execute immediately
          </p>
          <ul className="divide-y divide-border-subtle">
            {matchingPresets.map((item) => (
              <li key={item.command}>
                <button
                  type="button"
                  onClick={() => submit(item.command)}
                  className="press flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-[13.5px] text-ink hover:bg-surface-subtle hover:text-ink-black"
                >
                  <span className="truncate">{item.description}</span>
                  <code className="shrink-0 font-mono tabular text-xs text-ink-muted">{item.command}</code>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div
        role="status"
        aria-live="polite"
        className={
          showToast && result
            ? `bezel-card absolute top-[calc(100%+8px)] right-0 left-0 z-40 flex items-center justify-between gap-2 rounded-pill px-4 py-1.5 text-[13px] leading-5 shadow-[var(--shadow-omnibox)] ${
                result.tone === "error"
                  ? "text-p1"
                  : result.tone === "ok"
                    ? "text-p3"
                    : "text-ink-2"
              }`
            : "sr-only"
        }
      >
        <span className="min-w-0 truncate">{showToast ? (result?.text ?? "") : ""}</span>
        {showToast && result ? (
          <button
            type="button"
            onClick={clear}
            aria-label="Dismiss command status"
            className="press inline-flex size-6 shrink-0 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
