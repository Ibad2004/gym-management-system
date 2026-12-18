import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("confirm dialogs", () => {
  it("Extra: no browser confirm or alert boxes are used", () => {
    const src = join(process.cwd(), "src");
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.(ts|tsx|js|jsx)$/.test(f));
    expect(files.length).toBeGreaterThan(20);
    const found = files.filter((f) => /\b(confirm|alert)\s*\(/.test(readFileSync(join(src, f), "utf8")));
    expect(found).toEqual([]);
  });
});
