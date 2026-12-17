import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { login } from "@/lib/auth/login";
import { seedFirstAdmin } from "@/lib/seed";
import { makeUser } from "../helpers/factory";

describe("seed", () => {
  it("USR-9: creates the first Admin from ADMIN_EMAIL and ADMIN_PASSWORD", async () => {
    const result = await seedFirstAdmin({ ADMIN_EMAIL: "Owner@Gym.test", ADMIN_PASSWORD: "seeded-pass-123" });
    expect(result.created).toBe(true);

    const admin = await prisma.user.findUniqueOrThrow({ where: { email: "owner@gym.test" } });
    expect(admin).toMatchObject({ role: "Admin", isActive: true, mustChangePassword: false });
    expect(admin.passwordHash).not.toContain("seeded-pass-123");
    expect((await login("owner@gym.test", "seeded-pass-123")).ok).toBe(true);
  });

  it("USR-9: does nothing when an Admin already exists", async () => {
    await makeUser({ role: "Admin" });
    const result = await seedFirstAdmin({ ADMIN_EMAIL: "owner@gym.test", ADMIN_PASSWORD: "seeded-pass-123" });
    expect(result.created).toBe(false);
    expect(await prisma.user.count()).toBe(1);
  });

  it("USR-9: refuses missing or weak values", async () => {
    await expect(seedFirstAdmin({ ADMIN_EMAIL: "", ADMIN_PASSWORD: "seeded-pass-123" })).rejects.toThrow(/ADMIN_EMAIL/);
    await expect(seedFirstAdmin({ ADMIN_EMAIL: "owner@gym.test", ADMIN_PASSWORD: "short" })).rejects.toThrow(
      /ADMIN_PASSWORD/,
    );
    expect(await prisma.user.count()).toBe(0);
  });
});
