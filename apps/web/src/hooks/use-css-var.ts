"use client";
import { useEffect, useState } from "react";

/** Resolve design-token CSS variables to concrete colour strings (for MapLibre paint), re-reading on theme change. */
export function useCssVars<K extends string>(names: readonly K[]): Record<K, string> | null {
  const [vals, setVals] = useState<Record<K, string> | null>(null);
  const key = names.join("|");
  useEffect(() => {
    const read = () => {
      const cs = getComputedStyle(document.documentElement);
      setVals(Object.fromEntries(names.map((n) => [n, cs.getPropertyValue(n).trim()])) as Record<K, string>);
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return vals;
}
