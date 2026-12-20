"use client";
import { ArrowUp, Loader2, Mic, MicOff, Plus, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useOmnibox } from "./use-omnibox";
import { useVoice } from "./use-voice";

const ICON = { size: 16, strokeWidth: 1.75, "aria-hidden": true } as const;

const QUICK_PRESETS = [
  { command: "judge verify", description: "Open 8-point CoERS jury verify checklist (⌘J)" },
  { command: "open console", description: "Open NH-16 live trauma mesh console" },
  { command: "open vision", description: "Open YOLO11n, IMU & survival ML lab" },
  { command: "replay B", description: "Replay NH-16 CADP rollover clip B" },
  { command: "ct down SCB", description: "Inject SCB Cuttack CT scanner outage" },
  { command: "ct up SCB", description: "Restore SCB Cuttack CT functional" },
  { command: "open er", description: "Open ER trauma CMO bay desk" },
  { command: "open sho", description: "Open Police SHO 90s eDAR sign-off" },
  { command: "open audit", description: "Inspect RFC 6962 Merkle & Rah-Veer ledger" },
] as const;

export function Omnibox() {
  const [value, setValue] = useState("");
  const [presetsOpen, setPresetsOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { run, busy, result, clear } = useOmnibox();

  const submit = useCallback(
    (text: string) => {
      if (!text.trim() || busy) return;
      setPresetsOpen(false);
      void run(text);
      setValue("");
    },
    [run, busy],
  );

  const voice = useVoice(useCallback((t: string) => submit(t), [submit]));

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(value);
  };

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

  return (
    <div ref={wrapRef} className="relative mx-auto w-full max-w-[540px]">
      <form
        role="search"
        aria-label="Command omnibox"
        onSubmit={onSubmit}
        className="surface-elevated flex h-11 w-full items-center gap-2 rounded-pill px-2 focus-within:border-[var(--ring-focus)]"
      >
        <button
          type="button"
          onClick={() => setPresetsOpen((prev) => !prev)}
          aria-expanded={presetsOpen}
          aria-controls="omnibox-presets"
          aria-label={presetsOpen ? "Close quick command presets" : "Open quick command presets"}
          className="press inline-flex size-8 shrink-0 items-center justify-center rounded-pill bg-chip text-ink hover:bg-surface-subtle"
        >
          <Plus
            size={16}
            strokeWidth={1.75}
            aria-hidden="true"
            className={
              presetsOpen
                ? "rotate-45 transition-[rotate] duration-150 ease-out"
                : "transition-[rotate] duration-150 ease-out"
            }
          />
        </button>

        <label htmlFor="omnibox-input" className="sr-only">
          Command
        </label>
        <input
          ref={inputRef}
          id="omnibox-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Ask or run command…"
          autoComplete="off"
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent px-1 text-[16px] leading-6 text-ink outline-none placeholder:text-ink-muted"
        />

        {voice.supported ? (
          <button
            type="button"
            onClick={voice.toggle}
            aria-pressed={voice.listening}
            aria-label={voice.listening ? "Stop voice dictation" : "Dictate command"}
            className={`press inline-flex size-8 shrink-0 items-center justify-center rounded-pill ${
              voice.listening
                ? "bg-sky text-on-sky"
                : "bg-chip text-ink-icon hover:bg-surface-subtle hover:text-ink"
            }`}
          >
            {voice.listening ? <MicOff {...ICON} /> : <Mic {...ICON} />}
          </button>
        ) : null}

        <button
          type="submit"
          disabled={busy || !value.trim()}
          aria-busy={busy || undefined}
          aria-label="Run command"
          className="press inline-grid h-8 shrink-0 place-items-center rounded-pill bg-sky px-3.5 text-[13px] leading-5 font-medium text-on-sky hover:brightness-[0.97] disabled:cursor-default disabled:opacity-50"
        >
          <span
            className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${busy ? "invisible" : ""}`}
            aria-hidden={busy ? "true" : undefined}
          >
            <ArrowUp size={14} strokeWidth={1.9} aria-hidden="true" />
            <span>Run</span>
          </span>
          <span
            className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${busy ? "" : "invisible"}`}
            aria-hidden={busy ? undefined : "true"}
          >
            <Loader2 size={14} strokeWidth={1.9} aria-hidden="true" className={busy ? "spin" : ""} />
            <span>Run</span>
          </span>
        </button>
      </form>

      {presetsOpen ? (
        <div
          id="omnibox-presets"
          role="region"
          aria-label="Quick command presets"
          className="bezel-card absolute top-[calc(100%+8px)] left-0 z-40 w-full overflow-y-auto overscroll-contain rounded-card p-2 shadow-[var(--shadow-omnibox)]"
        >
          <p className="px-3 py-1.5 text-xs font-medium text-ink-muted">
            Command presets · click to execute immediately
          </p>
          <ul className="space-y-0.5">
            {QUICK_PRESETS.map((item) => (
              <li key={item.command}>
                <button
                  type="button"
                  onClick={() => submit(item.command)}
                  className="press flex w-full items-center justify-between gap-3 rounded-pill px-3 py-2 text-left text-[13.5px] text-ink hover:bg-chip"
                >
                  <span className="truncate">{item.description}</span>
                  <code className="shrink-0 rounded-pill bg-surface-subtle px-2.5 py-0.5 font-mono tabular text-xs text-link">
                    {item.command}
                  </code>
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
          result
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
        <span className="min-w-0 truncate">{result?.text ?? ""}</span>
        {result ? (
          <button
            type="button"
            onClick={clear}
            aria-label="Dismiss command status"
            className="press inline-flex size-6 shrink-0 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink"
          >
            <X size={13} strokeWidth={1.75} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
