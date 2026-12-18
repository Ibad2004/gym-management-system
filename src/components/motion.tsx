"use client";

import { useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import { countUp } from "@/lib/count-up";
import { formatPkr } from "@/lib/money";
import { cx } from "./ui";

/** Long enough for the last bar (150ms + 29 x 16ms + 600ms) to finish. */
const ENTRANCE_MS = 1600;

/**
 * The animations inside play when the page opens. The class is then removed, so data that
 * is refreshed later appears at once.
 */
export function Entrance({ className, children }: { className?: string; children: ReactNode }) {
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setPlaying(false), ENTRANCE_MS);
    return () => clearTimeout(timer);
  }, []);
  return <div className={cx(className, playing && "entrance")}>{children}</div>;
}

/**
 * The number to show while counting up once. `null` before it has started, and the real
 * value from the last frame on, including any later change of `value`.
 */
function useCountUp(value: number) {
  const [state, setState] = useState<{ shown: number; done: boolean } | null>(null);
  // Before the first paint, so a page opened by a link never shows the end value first.
  useLayoutEffect(
    () =>
      countUp(value, (shown, done) => setState({ shown, done }), {
        reduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
        frame: (step) => requestAnimationFrame(step),
        cancel: (id) => cancelAnimationFrame(id),
      }),
    // Only when the page opens: a refreshed value is not counted up again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return { shown: !state || state.done ? value : state.shown, waiting: !state };
}

/** A KPI number. The server renders the real value. */
export function CountUp({ value, money = false }: { value: number; money?: boolean }) {
  const { shown, waiting } = useCountUp(value);
  return <span className={waiting ? "count-wait" : undefined}>{money ? formatPkr(shown) : String(shown)}</span>;
}
