import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { login } from "@/lib/auth/login";
import { createSession, validateSession } from "@/lib/auth/session";
import {
  LAST_ADMIN_ERROR,
  UserRuleError,
  changeRole,
  createStaff,
  deactivateUser,
  reactivateUser,
} from "@/lib/users/staff";
import { makeUser, PASSWORD } from "../helpers/factory";

describe("staff accounts", () => {
  it("FR-USR-1: creates a staff account with name, email and role", async () => {
    const { userId } = await createStaff({ name: "Bilal Ahmed", email: "bilal@gym.test", role: "Trainer" });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user).toMatchObject({ name: "Bilal Ahmed", email: "bilal@gym.test", role: "Trainer", isActive: true });
  });

  it("FR-USR-1, FR-MEM-7: refuses a second account with the same email", async () => {
    await createStaff({ name: "A", email: "same@gym.test", role: "Trainer" });
    await expect(createStaff({ name: "B", email: "same@gym.test", role: "Admin" })).rejects.toThrow(
      UserRuleError,
    );
  });

  it("FR-USR-2, FR-USR-5, NFR-SEC-4: every role change writes a RoleChange row", async () => {
    const admin = await makeUser({ role: "Admin" });
    const staff = await makeUser({ role: "Receptionist" });

    await changeRole(admin.id, staff.id, "Trainer");
    await changeRole(admin.id, staff.id, "Admin");

    const rows = await prisma.roleChange.findMany({ orderBy: { id: "asc" } });
    expect(rows.map((r) => [r.userId, r.changedBy, r.oldRole, r.newRole])).toEqual([
      [staff.id, admin.id, "Receptionist", "Trainer"],
      [staff.id, admin.id, "Trainer", "Admin"],
    ]);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: staff.id } })).role).toBe("Admin");
  });

  it("FR-USR-2, FR-USR-5: choosing the same role again changes nothing and writes no row", async () => {
    const admin = await makeUser({ role: "Admin" });
    const staff = await makeUser({ role: "Trainer" });
    await changeRole(admin.id, staff.id, "Trainer");
    expect(await prisma.roleChange.count()).toBe(0);
  });

  it("FR-USR-9: a role change ends that person's sessions immediately", async () => {
    const admin = await makeUser({ role: "Admin" });
    const staff = await makeUser({ role: "Receptionist" });
    const t1 = await createSession(staff.id);
    const t2 = await createSession(staff.id);
    const adminToken = await createSession(admin.id);

    await changeRole(admin.id, staff.id, "Trainer");
    expect(await validateSession(t1)).toBeNull();
    expect(await validateSession(t2)).toBeNull();
    expect(await validateSession(adminToken)).not.toBeNull();
  });

  it("FR-USR-3, FR-USR-9: deactivation ends sessions immediately and blocks login", async () => {
    await makeUser({ role: "Admin" });
    const staff = await makeUser({ role: "Trainer", email: "t@gym.test" });
    const token = await createSession(staff.id);

    await deactivateUser(staff.id);
    expect(await validateSession(token)).toBeNull();
    expect(await prisma.session.count({ where: { userId: staff.id } })).toBe(0);
    expect((await login("t@gym.test", PASSWORD)).ok).toBe(false);
  });

  it("FR-USR-3: reactivation lets the person log in again", async () => {
    const staff = await makeUser({ role: "Trainer", email: "back@gym.test", isActive: false });
    await reactivateUser(staff.id);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: staff.id } })).isActive).toBe(true);
    expect((await login("back@gym.test", PASSWORD)).ok).toBe(true);
  });

  it("FR-USR-4: the last active Admin cannot be downgraded", async () => {
    const admin = await makeUser({ role: "Admin" });
    await makeUser({ role: "Admin", isActive: false }); // an inactive Admin does not count

    await expect(changeRole(admin.id, admin.id, "Trainer")).rejects.toThrow(LAST_ADMIN_ERROR);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).role).toBe("Admin");
    expect(await prisma.roleChange.count()).toBe(0);
  });

  it("FR-USR-4: an Admin can be downgraded while another active Admin remains", async () => {
    const a = await makeUser({ role: "Admin" });
    const b = await makeUser({ role: "Admin" });
    await changeRole(a.id, b.id, "Receptionist");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: b.id } })).role).toBe("Receptionist");
    await expect(changeRole(a.id, a.id, "Trainer")).rejects.toThrow(LAST_ADMIN_ERROR);
  });

  it("FR-USR-4: the last active Admin cannot be deactivated", async () => {
    const admin = await makeUser({ role: "Admin" });
    const token = await createSession(admin.id);
    await expect(deactivateUser(admin.id)).rejects.toThrow(LAST_ADMIN_ERROR);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).isActive).toBe(true);
    expect(await validateSession(token)).not.toBeNull();
  });

  it("FR-USR-4: two Admins removing each other at the same time leaves one active Admin (transaction)", async () => {
    for (let round = 0; round < 5; round++) {
      await prisma.$executeRawUnsafe("TRUNCATE users, sessions, role_changes RESTART IDENTITY CASCADE");
      const a = await makeUser({ role: "Admin" });
      const b = await makeUser({ role: "Admin" });

      const results = await Promise.allSettled(
        round % 2 === 0
          ? [deactivateUser(a.id), deactivateUser(b.id)]
          : [changeRole(b.id, a.id, "Trainer"), changeRole(a.id, b.id, "Trainer")],
      );
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(await prisma.user.count({ where: { role: "Admin", isActive: true } })).toBe(1);
    }
  });
});
