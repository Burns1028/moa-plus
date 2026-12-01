import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { reuse } from "./store.ts";

/** Stable selected snapshot prevents unrelated token frames from rendering a row. */
export function useSelected<T>(
  subscribe: (listener: () => void) => () => void,
  select: () => T,
): T {
  const ref = useRef<{ value: T }>();
  const get = () => {
    const value = reuse(ref.current?.value, select());
    ref.current = { value };
    return value;
  };
  return useSyncExternalStore(subscribe, get, get);
}

const styleRefs = new Map<string, { count: number; el: HTMLStyleElement }>();

/** Mount a single deduplicated <style> node in document.head per stylesheet id. */
export function useStylesheet(id: string, css: string): void {
  useEffect(() => {
    if (typeof document === "undefined" || !document.head) return;
    let entry = styleRefs.get(id);
    if (!entry) {
      const el = document.createElement("style");
      el.dataset.moaStyle = id;
      el.textContent = css;
      document.head.appendChild(el);
      entry = { count: 0, el };
      styleRefs.set(id, entry);
    } else if (entry.el.textContent !== css) {
      entry.el.textContent = css;
    }
    entry.count++;
    return () => {
      const current = styleRefs.get(id);
      if (!current) return;
      current.count--;
      if (current.count <= 0) {
        current.el.remove();
        styleRefs.delete(id);
      }
    };
  }, [id, css]);
}

export function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

/** Live 1-second ticker for active Workers; returns undefined when inactive. */
export function useElapsed(
  startedAt: number | undefined,
  active: boolean,
): string | undefined {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active || startedAt === undefined) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active, startedAt]);
  if (!active || startedAt === undefined) return undefined;
  return formatElapsed(now - startedAt);
}
