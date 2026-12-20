"use client";
import { ArrowUp, Loader2, Mic, MicOff, Plus, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { filterPresets, parseCommand } from "@/lib/omnibox";
import { useOmnibox } from "./use-omnibox";
import { useVoice } from "./use-voice";

export const OMNIBOX_FOCUS_EVENT = "chakadola:focus-omnibox";
export const OMNIBOX_OPEN_EVENT = "chakadola:open-omnibox";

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
  const [activeIndex, setActiveIndex] = useState(-1);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { run, busy, result, setMessage, clear } = useOmnibox();

  const matchingPresets = useMemo(() => filterPresets(value), [value]);

  const submit = useCallback(
    async (text: string) => {
      if (!text.trim() || busy) return;
      setPresetsOpen(false);
      setActiveIndex(-1);
      setValue("");
      const outcome = await run(text);
      if (outcome.navigated) {
        onExecuted?.();
      }
    },
    [run, busy, onExecuted],
  );

  const handleVoiceError = useCallback(
    (msg: string) => {
      setPresetsOpen(false);
      setMessage({ tone: "error", text: msg });
    },
    [setMessage],
  );

  const voice = useVoice(
    useCallback(
      (t: string) => {
        void submit(t);
      },
      [submit],
    ),
    handleVoiceError,
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    if (presetsOpen && activeIndex >= 0 && matchingPresets[activeIndex]) {
      void submit(matchingPresets[activeIndex].command);
      return;
    }
    if (parseCommand(trimmed).kind === "unknown" && matchingPresets.length > 0) {
      void submit(matchingPresets[0]!.command);
      return;
    }
    void submit(trimmed);
  };

  const onInputKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && matchingPresets.length > 0) {
      e.preventDefault();
      if (!presetsOpen) setPresetsOpen(true);
      setActiveIndex((prev) => (prev + 1) % matchingPresets.length);
    } else if (e.key === "ArrowUp" && matchingPresets.length > 0) {
      e.preventDefault();
      if (!presetsOpen) setPresetsOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? matchingPresets.length - 1 : prev - 1));
    }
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
      setActiveIndex(-1);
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
        setActiveIndex(-1);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPresetsOpen(false);
        setActiveIndex(-1);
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
        className="surface-elevated glow-omnibox flex min-h-[48px] w-full items-center gap-2 rounded-pill px-1.5 focus-within:border-[var(--ring-focus)] sm:h-11 sm:min-h-0 sm:px-2"
      >
        <button
          type="button"
          onClick={() => {
            clear();
            setActiveIndex(-1);
            setPresetsOpen((prev) => !prev);
          }}
          aria-expanded={presetsOpen}
          aria-controls="omnibox-presets"
          aria-label={presetsOpen ? "Close quick command presets" : "Open quick command presets"}
          className="press inline-flex size-11 shrink-0 items-center justify-center rounded-pill bg-chip text-ink-icon hover:bg-surface-subtle hover:text-ink-black sm:size-8"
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
          onKeyDown={onInputKeyDown}
          onChange={(e) => {
            const next = e.target.value;
            setValue(next);
            setActiveIndex(-1);
            if (next.trim()) {
              clear();
              setPresetsOpen(true);
            }
          }}
          placeholder="Ask or command: replay B, ais140, preempt veera, bsa63…"
          autoComplete="off"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent text-[16px] leading-6 text-ink placeholder:text-ink-muted focus:outline-none sm:text-base"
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
            className={`press inline-flex size-11 shrink-0 items-center justify-center rounded-pill sm:size-8 ${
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
          className="press inline-grid min-h-[44px] shrink-0 place-items-center rounded-pill bg-sky px-3.5 text-[13px] leading-5 font-medium text-on-sky hover:brightness-[0.97] disabled:cursor-default disabled:opacity-50 sm:h-8 sm:min-h-0 sm:px-3"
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
            Command presets · ↑↓ to select · click or Enter to execute
          </p>
          <ul className="divide-y divide-border-subtle">
            {matchingPresets.map((item, idx) => {
              const highlighted = idx === activeIndex;
              return (
                <li key={item.command}>
                  <button
                    type="button"
                    onClick={() => void submit(item.command)}
                    className={`press flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-[13.5px] sm:min-h-0 ${
                      highlighted
                        ? "bg-chip text-ink-black"
                        : "text-ink hover:bg-surface-subtle hover:text-ink-black"
                    }`}
                  >
                    <span className="truncate">{item.description}</span>
                    <code className="shrink-0 font-mono tabular text-xs text-ink-muted">{item.command}</code>
                  </button>
                </li>
              );
            })}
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
            className="press inline-flex size-8 shrink-0 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black sm:size-6"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
