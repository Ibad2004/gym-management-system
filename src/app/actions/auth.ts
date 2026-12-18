"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { login, LOGIN_ERROR } from "@/lib/auth/login";
import { SESSION_COOKIE, deleteSessionByToken, sessionCookieOptions } from "@/lib/auth/session";
import { requireUser } from "@/lib/auth/guard";
import { changeOwnPassword, setOwnPassword } from "@/lib/auth/password-change";
import { requestPasswordReset, resetPassword } from "@/lib/auth/reset";
import { loginSchema, newPasswordSchema } from "@/lib/validation";

export type FormState = { error?: string; message?: string } | undefined;

function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse({
    identifier: form.get("identifier"),
    password: form.get("password"),
  });
  if (!parsed.success) return { error: LOGIN_ERROR };

  const result = await login(parsed.data.identifier, parsed.data.password);
  if (!result.ok) return { error: result.error };

  (await cookies()).set(SESSION_COOKIE, result.token, sessionCookieOptions());
  redirect(result.mustChangePassword ? "/set-password" : "/");
}

export async function logoutAction(): Promise<void> {
  const jar = await cookies();
  await deleteSessionByToken(jar.get(SESSION_COOKIE)?.value);
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export async function setPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireUser("account", { duringPasswordSetup: true });
  if (!session.user.mustChangePassword) redirect("/");

  const parsed = newPasswordSchema.safeParse({
    password: form.get("password"),
    confirm: form.get("confirm"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };

  const result = await setOwnPassword(session.user.id, parsed.data.password, session.sessionId);
  if (!result.ok) return { error: result.error };
  redirect("/");
}

export async function changePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const session = await requireUser("account");
  // The member app asks for the new password once; staff type it twice.
  const once = session.user.role === "Member" && !form.has("confirm");
  const parsed = newPasswordSchema.safeParse({
    password: form.get("password"),
    confirm: form.get(once ? "password" : "confirm"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };

  const result = await changeOwnPassword(
    session.user.id,
    String(form.get("current") ?? ""),
    parsed.data.password,
    session.sessionId,
  );
  if (!result.ok) return { error: result.error };
  return { message: "Your password has been changed. Other devices were logged out." };
}

const FORGOT_MESSAGE =
  "If an account uses this email, a reset link is on its way. It works once and expires in 30 minutes.";

export async function forgotPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return { error: "Enter a valid email address." };
  await requestPasswordReset(email.data);
  return { message: FORGOT_MESSAGE };
}

export async function resetPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse({
    password: form.get("password"),
    confirm: form.get("confirm"),
  });
  if (!parsed.success) return { error: firstError(parsed.error) };

  const result = await resetPassword(String(form.get("token") ?? ""), parsed.data.password);
  if (!result.ok) return { error: result.error };
  redirect("/login?reset=1");
}
