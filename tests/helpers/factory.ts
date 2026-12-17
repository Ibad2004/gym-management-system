import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import type { Role } from "@/generated/prisma/enums";

export const PASSWORD = "correct-horse-42";

const hashCache = new Map<string, Promise<string>>();
function cachedHash(password: string) {
  if (!hashCache.has(password)) hashCache.set(password, hashPassword(password));
  return hashCache.get(password)!;
}

let counter = 0;

export async function makeUser(
  opts: {
    role?: Role;
    email?: string | null;
    phone?: string | null;
    password?: string;
    isActive?: boolean;
    mustChangePassword?: boolean;
    name?: string;
  } = {},
) {
  counter += 1;
  return prisma.user.create({
    data: {
      name: opts.name ?? `Person ${counter}`,
      email: opts.email === undefined ? `person${counter}@gym.test` : opts.email,
      // Member accounts always have a phone (database rule); staff default to none.
      phone: opts.phone !== undefined ? opts.phone : opts.role === "Member" ? `0399${String(counter).padStart(7, "0")}` : null,
      role: opts.role ?? "Receptionist",
      passwordHash: await cachedHash(opts.password ?? PASSWORD),
      isActive: opts.isActive ?? true,
      mustChangePassword: opts.mustChangePassword ?? false,
    },
  });
}

export function minutesFrom(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60_000);
}

export async function makePlan(opts: { name?: string; days?: number; price?: number; isActive?: boolean } = {}) {
  counter += 1;
  return prisma.plan.create({
    data: {
      name: opts.name ?? `Plan ${counter}`,
      durationDays: opts.days ?? 30,
      pricePkr: opts.price ?? 3000,
      isActive: opts.isActive ?? true,
    },
  });
}

/** 17 Dec 2026, 15:00 in Karachi. */
export const NOW = new Date("2026-12-17T10:00:00Z");
