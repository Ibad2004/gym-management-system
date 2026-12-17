import { z } from "zod";
import { Role } from "@/generated/prisma/enums";

export const STAFF_ROLES = [Role.Admin, Role.Receptionist, Role.Trainer] as const;

export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Pakistani numbers: "+92 300 1234567", "92-300-1234567" and "0300 1234567" all become "03001234567". */
export function normalisePhone(value: string): string {
  let digits = value.replace(/[^\d]/g, "");
  if (digits.startsWith("92") && digits.length === 12) digits = "0" + digits.slice(2);
  return digits;
}

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.");

export const newPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "The two passwords do not match.",
    path: ["confirm"],
  });

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(200),
});

export const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Enter the full name.").max(100),
  email: z.email("Enter a valid email address.").transform(normaliseEmail),
  role: z.enum(STAFF_ROLES, "Choose a role."),
});

export const userIdSchema = z.coerce.number().int().positive();
export const staffRoleSchema = z.enum(STAFF_ROLES);
