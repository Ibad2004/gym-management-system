import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { normaliseEmail, passwordSchema } from "@/lib/validation";
import { z } from "zod";

export type SeedResult = { created: boolean; reason?: string };

/** Creates the first Admin from ADMIN_EMAIL and ADMIN_PASSWORD, only if no Admin exists yet. */
export async function seedFirstAdmin(env: {
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
}): Promise<SeedResult> {
  const email = z.email().safeParse(env.ADMIN_EMAIL?.trim());
  if (!email.success) throw new Error("ADMIN_EMAIL is missing or not a valid email address.");
  const password = passwordSchema.safeParse(env.ADMIN_PASSWORD);
  if (!password.success) throw new Error("ADMIN_PASSWORD is missing or shorter than 8 characters.");

  if ((await prisma.user.count({ where: { role: "Admin" } })) > 0) {
    return { created: false, reason: "An Admin already exists." };
  }
  await prisma.user.create({
    data: {
      name: "Admin",
      email: normaliseEmail(email.data),
      role: "Admin",
      passwordHash: await hashPassword(password.data),
      mustChangePassword: false,
    },
  });
  return { created: true };
}
