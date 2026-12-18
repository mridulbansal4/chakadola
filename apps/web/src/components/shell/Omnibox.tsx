"use client";
import { ArrowUp, Loader2, Mic, MicOff, Sparkles } from "lucide-react";
import { useCallback, useState, type FormEvent } from "react";
import { useOmnibox } from "./use-omnibox";
import { useVoice } from "./use-voice";

const ICON = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;

export function Omnibox() {
  const [value, setValue] = useState("");
  const { run, busy, result } = useOmnibox();
  const submit = useCallback(
    (text: string) => {
      if (!text.trim()) return;
      void run(text);
      setValue("");
    },
    [run],
  );
  const voice = useVoice(useCallback((t: string) => submit(t), [submit]));
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit(value);
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex flex-col items-center gap-2 px-4">
      <p
        role="status"
        aria-live="polite"
        className={`pointer-events-auto max-w-[760px] rounded-pill border bg-surface px-4 py-1.5 text-sm ${
          result ? "" : "sr-only"
        } ${result?.tone === "error" ? "border-p1 text-p1" : result?.tone === "ok" ? "border-p3 text-p3" : "border-hairline text-ink-2"}`}
      >
        {result?.text ?? ""}
      </p>
      <form
        role="search"
        aria-label="Command omnibox"
        onSubmit={onSubmit}
        className="glass pointer-events-auto flex h-[var(--omnibox-height)] w-full max-w-[760px] items-center gap-3 rounded-[var(--radius-omnibox)] border border-hairline px-5"
      >
        <Sparkles {...ICON} className="shrink-0 text-indigo" />
        <label htmlFor="omnibox-input" className="sr-only">
          Command
        </label>
        <input
          id="omnibox-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder='Command: "replay B", "ct down SCB", "approve <case> <edar-id>", "open er"'
          autoComplete="off"
          spellCheck={false}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] text-ink placeholder:text-ink-muted focus:outline-none"
        />
        {voice.supported ? (
          <button
            type="button"
            onClick={voice.toggle}
            aria-pressed={voice.listening}
            aria-label={voice.listening ? "Stop voice command" : "Speak a command"}
            className={`press inline-flex size-11 items-center justify-center rounded-pill border ${
              voice.listening ? "border-transparent bg-sky text-on-sky" : "border-hairline bg-surface text-ink"
            }`}
          >
            {voice.listening ? <MicOff {...ICON} /> : <Mic {...ICON} />}
          </button>
        ) : null}
        <button
          type="submit"
          disabled={busy || !value.trim()}
          aria-label="Run command"
          className="press inline-flex size-11 items-center justify-center rounded-pill bg-action text-on-action disabled:opacity-50"
        >
          {busy ? <Loader2 {...ICON} className="spin" /> : <ArrowUp {...ICON} />}
        </button>
      </form>
    </div>
  );
}
