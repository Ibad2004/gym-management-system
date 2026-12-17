"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  changePasswordAction,
  forgotPasswordAction,
  loginAction,
  resetPasswordAction,
  setPasswordAction,
  type FormState,
} from "@/app/actions/auth";
import { Alert, Button, Field, Input } from "./ui";

function Submit({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button variant="primary" type="submit" className="w-full" disabled={pending}>
      {pending ? "Please wait…" : children}
    </Button>
  );
}

function Feedback({ state }: { state: FormState }) {
  if (state?.error) return <Alert tone="bad">{state.error}</Alert>;
  if (state?.message) return <Alert tone="ok">{state.message}</Alert>;
  return null;
}

const PASSWORD_HINT = "At least 8 characters.";

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action} className="space-y-4">
      {notice && !state && <Alert tone="ok">{notice}</Alert>}
      <Feedback state={state} />
      <Field label="Email or phone number">
        <Input name="identifier" autoComplete="username" required autoFocus placeholder="name@example.com or 0300 1234567" />
      </Field>
      <Field label="Password">
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Submit>Log in</Submit>
      <p className="text-center text-sm">
        <Link href="/forgot-password" className="underline underline-offset-4">
          Forgot password?
        </Link>
      </p>
    </form>
  );
}

function NewPasswordFields() {
  return (
    <>
      <Field label="New password" hint={PASSWORD_HINT}>
        <Input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} />
      </Field>
      <Field label="Type it again">
        <Input name="confirm" type="password" autoComplete="new-password" required />
      </Field>
    </>
  );
}

export function SetPasswordForm() {
  const [state, action] = useActionState(setPasswordAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Feedback state={state} />
      <NewPasswordFields />
      <Submit>Save password and continue</Submit>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Feedback state={state} />
      <Field label="Current password">
        <Input name="current" type="password" autoComplete="current-password" required />
      </Field>
      <NewPasswordFields />
      <Submit>Change password</Submit>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Feedback state={state} />
      <Field label="Email">
        <Input name="email" type="email" autoComplete="email" required autoFocus />
      </Field>
      <Submit>Send reset link</Submit>
      <p className="text-center text-sm">
        <Link href="/login" className="underline underline-offset-4">
          Back to log in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <Feedback state={state} />
      <input type="hidden" name="token" value={token} />
      <NewPasswordFields />
      <Submit>Save new password</Submit>
    </form>
  );
}
