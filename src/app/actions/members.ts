"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { MemberRuleError, registerMember, type Registered } from "@/lib/members/register";
import { assignTrainer, setMemberActive } from "@/lib/members/manage";
import { issueMemberOneTimePassword, updateMemberDetails } from "@/lib/members/edit";
import { renewMembership, type Renewed } from "@/lib/members/renew";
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

export type EditValues = Record<"name" | "phone" | "email" | "emergencyContact" | "trainerId", string>;
export type EditState = { error: string; values: EditValues } | undefined;

const EDIT_FIELDS = ["name", "phone", "email", "emergencyContact", "trainerId"] as const;

export async function updateMemberAction(_prev: EditState, form: FormData): Promise<EditState> {
  await requireUser("members");
  const values = Object.fromEntries(EDIT_FIELDS.map((f) => [f, String(form.get(f) ?? "")])) as EditValues;
  let id: number;
  try {
    id = memberId(form);
    await updateMemberDetails(id, values);
  } catch (e) {
    if (e instanceof MemberRuleError) return { error: e.message, values };
    throw e;
  }
  revalidatePath("/members", "layout");
  redirect(`/members/${id}?saved=1`);
}

export type OneTimePasswordState =
  | { name: string; oneTimePassword: string; at: number; error?: undefined }
  | { error: string; at: number; oneTimePassword?: undefined }
  | undefined;

export async function newOneTimePasswordAction(_prev: OneTimePasswordState, form: FormData): Promise<OneTimePasswordState> {
  await requireUser("members");
  try {
    const issued = await issueMemberOneTimePassword(memberId(form));
    return { ...issued, at: Date.now() };
  } catch (e) {
    if (e instanceof MemberRuleError) return { error: e.message, at: Date.now() };
    throw e;
  }
}

export type RenewState =
  | { renewed: Renewed; error?: undefined; values?: undefined }
  | { error: string; values: Record<"planId" | "amount" | "method", string>; renewed?: undefined }
  | undefined;

export async function renewMembershipAction(_prev: RenewState, form: FormData): Promise<RenewState> {
  const { user } = await requireUser("members");
  const values = {
    planId: String(form.get("planId") ?? ""),
    amount: String(form.get("amount") ?? ""),
    method: String(form.get("method") ?? ""),
  };
  try {
    const renewed = await renewMembership(user.id, memberId(form), values);
    revalidatePath("/members", "layout");
    return { renewed };
  } catch (e) {
    if (e instanceof MemberRuleError) return { error: e.message, values };
    throw e;
  }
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
