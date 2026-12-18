import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { COUNT_UP_MS, countUp } from "@/lib/count-up";
import { CountUp } from "@/components/motion";

/** Runs a count-up with a hand-made clock, 60 frames a second. */
function run(value: number, reduced: boolean) {
  const shown: number[] = [];
  const queue: ((time: number) => void)[] = [];
  let finished = false;
  let asked = 0;
  countUp(value, (n, done) => {
    shown.push(n);
    finished = done;
  }, { reduced, frame: (step) => (queue.push(step), ++asked), cancel: () => {} });
  for (let time = 1000; queue.length > 0 && time < 1000 + COUNT_UP_MS * 3; time += 1000 / 60) queue.shift()!(time);
  return { shown, finished, asked };
}

describe("dashboard count-up", () => {
  it("Extra: the count-up starts at 0, rises and ends on the exact real value", () => {
    for (const value of [0, 1, 4, 12500, 987_654, -500]) {
      const { shown, finished } = run(value, false);
      expect(shown[0]).toBe(0);
      expect(shown.at(-1)).toBe(value);
      expect(finished).toBe(true);
      expect(shown.every(Number.isInteger)).toBe(true);
      expect([...shown].sort((a, b) => (value < 0 ? b - a : a - b))).toEqual(shown);
    }
  });

  it("Extra: with reduced motion the real value is shown at once and no frame is asked for", () => {
    expect(run(12500, true)).toEqual({ shown: [12500], finished: true, asked: 0 });
  });

  it("Extra: the server renders the real value, money with its thousands separators", () => {
    expect(renderToStaticMarkup(createElement(CountUp, { value: 12500, money: true }))).toContain(">PKR 12,500<");
    expect(renderToStaticMarkup(createElement(CountUp, { value: 4 }))).toContain(">4<");
  });
});
