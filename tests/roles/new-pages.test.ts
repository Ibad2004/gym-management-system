import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { canAccess } from "@/lib/auth/permissions";
import type { Role } from "@/generated/prisma/enums";

describe("role checks on the new pages", () => {
  it("FR-USR-7, NFR-SEC-2: Check-in, Dashboard, My members and History each check their own area on the server", () => {
    const who = (area: Parameters<typeof canAccess>[1]) =>
      (["Admin", "Receptionist", "Trainer", "Member"] as Role[]).filter((r) => canAccess(r, area));
    for (const [page, area, roles] of [
      ["check-in", "checkin", ["Admin", "Receptionist"]],
      ["dashboard", "reports", ["Admin"]],
      ["my-members", "myMembers", ["Trainer"]],
      ["history", "memberApp", ["Member"]],
    ] as const) {
      const source = readFileSync(join(process.cwd(), "src", "app", "(app)", page, "page.tsx"), "utf8");
      expect(source, page).toContain(`await requireUser("${area}")`);
      expect(who(area), page).toEqual(roles);
    }
  });
});
