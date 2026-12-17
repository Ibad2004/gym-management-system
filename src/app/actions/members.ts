"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
import { MemberRuleError, registerMember, type Registered } from "@/lib/members/register";
import { assignTrainer, setMemberActive } from "@/lib/members/manage";
import { userIdSchema } from "@/lib/validation";

export type RegisterValues = Record<
  "name" | "phone" | "email" | "emergencyContact" | "planId" | "trainerId" | "amount" | "method",
  string
>;

export type RegisterState =
  | { registered: Registered; error?: undefined; values?: undefined }
  | { error: string; values: RegisterValues; registered?: undefined }
  | undefined;

export type MemberActionState = { error?: string; message?: string; at?: number } | undefined;

const FIELDS = ["name", "phone", "email", "emergencyContact", "planId", "trainerId", "amount", "method"] as const;

export async function registerMemberAction(_prev: RegisterState, form: FormData): Promise<RegisterState> {
  const { user } = await requireUser("members");
  const values = Object.fromEntries(FIELDS.map((f) => [f, String(form.get(f) ?? "")])) as RegisterValues;
  try {
    const registered = await registerMember(user.id, values);
    revalidatePath("/members");
    return { registered };
  } catch (e) {
    if (e instanceof MemberRuleError) return { error: e.message, values };
    throw e;
  }
}

function memberId(form: FormData): number {
  const id = userIdSchema.safeParse(form.get("memberId"));
  if (!id.success) throw new MemberRuleError("Member not found.");
  return id.data;
}

async function run(work: () => Promise<string>): Promise<MemberActionState> {
  try {
    const message = await work();
    revalidatePath("/members", "layout");
    return { message, at: Date.now() };
  } catch (e) {
    if (e instanceof MemberRuleError) return { error: e.message, at: Date.now() };
    throw e;
  }
}

export async function setMemberActiveAction(_prev: MemberActionState, form: FormData): Promise<MemberActionState> {
  await requireUser("members");
  return run(async () => {
    const active = form.get("active") === "true";
    await setMemberActive(memberId(form), active);
    return active ? "Member reactivated." : "Member deactivated. They are logged out at once.";
  });
}

export async function assignTrainerAction(_prev: MemberActionState, form: FormData): Promise<MemberActionState> {
  await requireUser("members");
  return run(async () => {
    const raw = String(form.get("trainerId") ?? "none");
    const trainerId = raw === "none" ? null : Number(raw);
    if (trainerId !== null && !Number.isInteger(trainerId)) throw new MemberRuleError("Choose an active trainer, or None.");
    await assignTrainer(memberId(form), trainerId);
    return "Trainer saved.";
  });
}
