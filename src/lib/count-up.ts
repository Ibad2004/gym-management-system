export const COUNT_UP_MS = 800;

/** Ease-out (cubic): quick at first, settling at the end. */
export function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/**
 * Reports whole numbers from 0 up to `value`, one per animation frame. The last one is
 * `value` itself. With reduced motion it reports `value` at once and asks for no frames.
 * Returns a function that stops it.
 */
export function countUp(
  value: number,
  onFrame: (shown: number, done: boolean) => void,
  opts: {
    reduced: boolean;
    frame: (step: (time: number) => void) => number;
    cancel: (id: number) => void;
  },
): () => void {
  if (opts.reduced) {
    onFrame(value, true);
    return () => {};
  }
  let start: number | undefined;
  let id = 0;
  const step = (time: number) => {
    start ??= time;
    const t = Math.min(1, (time - start) / COUNT_UP_MS);
    onFrame(t === 1 ? value : Math.round(value * easeOutCubic(t)), t === 1);
    if (t < 1) id = opts.frame(step);
  };
  onFrame(0, false);
  id = opts.frame(step);
  return () => opts.cancel(id);
}
