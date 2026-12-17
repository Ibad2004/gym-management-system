"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
import { SESSION_COOKIE } from "@/lib/auth/session";
import {
  UserRuleError,
  changeRole,
  createStaff,
  deactivateUser,
  reactivateUser,
} from "@/lib/users/staff";
import { createStaffSchema, staffRoleSchema, userIdSchema } from "@/lib/validation";

export type StaffFormState =
  | {
      error?: string;
      message?: string;
      created?: { name: string; email: string; oneTimePassword: string };
    }
  | undefined;

async function run(work: () => Promise<void>, success: string): Promise<StaffFormState> {
  try {
    await work();
  } catch (e) {
    if (e instanceof UserRuleError) return { error: e.message };
    throw e;
  }
  revalidatePath("/staff");
  revalidatePath("/role-changes");
  return { message: success };
}

/** When Admins change or deactivate their own account, their session has ended: send them to login. */
async function leaveIfSelf(actorId: number, targetId: number, state: StaffFormState) {
  if (!state?.error && actorId === targetId) {
    (await cookies()).delete(SESSION_COOKIE);
    redirect("/login");
  }
  return state;
}

export async function createStaffAction(_prev: StaffFormState, form: FormData): Promise<StaffFormState> {
  await requireUser("staff");
  const parsed = createStaffSchema.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    role: form.get("role"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  try {
    const { oneTimePassword } = await createStaff(parsed.data);
    revalidatePath("/staff");
    return { created: { name: parsed.data.name, email: parsed.data.email, oneTimePassword } };
  } catch (e) {
    if (e instanceof UserRuleError) return { error: e.message };
    throw e;
  }
}

export async function changeRoleAction(_prev: StaffFormState, form: FormData): Promise<StaffFormState> {
  const { user: actor } = await requireUser("staff");
  const userId = userIdSchema.safeParse(form.get("userId"));
  const role = staffRoleSchema.safeParse(form.get("role"));
  if (!userId.success || !role.success) return { error: "Choose a valid role." };

  const state = await run(() => changeRole(actor.id, userId.data, role.data), "Role saved.");
  return leaveIfSelf(actor.id, userId.data, state);
}

export async function setActiveAction(_prev: StaffFormState, form: FormData): Promise<StaffFormState> {
  const { user: actor } = await requireUser("staff");
  const userId = userIdSchema.safeParse(form.get("userId"));
  if (!userId.success) return { error: "Account not found." };

  if (form.get("active") === "true") {
    return run(() => reactivateUser(userId.data), "Account reactivated.");
  }
  const state = await run(() => deactivateUser(userId.data), "Account deactivated.");
  return leaveIfSelf(actor.id, userId.data, state);
}
