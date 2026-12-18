"use client";

import Link from "next/link";
import { useActionState, useState, type ComponentProps } from "react";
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

// Sign-in pages use larger controls (52px); the account page keeps the standard 44px.

function Submit({ children, large = true }: { children: React.ReactNode; large?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      variant="primary"
      type="submit"
      size={large ? "lg" : "md"}
      className={large ? "mt-2 w-full" : "mt-2 max-md:w-full"}
      disabled={pending}
    >
      {pending ? "Please wait…" : children}
    </Button>
  );
}

function Feedback({ state }: { state: FormState }) {
  if (state?.error) return <Alert tone="bad">{state.error}</Alert>;
  if (state?.message) return <Alert tone="ok">{state.message}</Alert>;
  return null;
}

function SmallLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <p className="mt-4 text-sm text-muted">
      <Link href={href} className="underline underline-offset-4 hover:text-ink">
        {children}
      </Link>
    </p>
  );
}

const PASSWORD_HINT = "At least 8 characters.";

/** Password field with a Show / Hide text button inside its right end. The choice is not saved. */
export function PasswordInput(props: Omit<ComponentProps<typeof Input>, "type" | "endSpace">) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? "text" : "password"} endSpace />
      <button
        type="button"
        onClick={() => setShown((s) => !s)}
        aria-label={shown ? "Hide password" : "Show password"}
        className="absolute top-1/2 right-1.5 h-10 -translate-y-1/2 rounded-md px-2 text-sm font-medium text-ink underline underline-offset-4 hover:bg-btn-hover"
      >
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  );
}

export function LoginForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState(loginAction, undefined);
  return (
    <form action={action}>
      <div className="space-y-5">
        <Field label="Email or phone" size="lg">
          <Input name="identifier" autoComplete="username" required autoFocus inputSize="lg" />
        </Field>
        <Field label="Password" size="lg">
          <PasswordInput name="password" autoComplete="current-password" required inputSize="lg" />
        </Field>
        <Submit>Log in</Submit>
      </div>
      {notice && !state && <Alert tone="ok">{notice}</Alert>}
      <Feedback state={state} />
      <SmallLink href="/forgot-password">Forgot your password?</SmallLink>
    </form>
  );
}

function NewPasswordFields({ large = true, again = true }: { large?: boolean; again?: boolean }) {
  const size = large ? "lg" : "md";
  const inputSize = large ? "lg" : "md";
  return (
    <>
      <Field label="New password" hint={PASSWORD_HINT} size={size}>
        <PasswordInput
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          inputSize={inputSize}
        />
      </Field>
      {again && (
        <Field label="Type it again" size={size}>
          <PasswordInput name="confirm" autoComplete="new-password" required inputSize={inputSize} />
        </Field>
      )}
    </>
  );
}

export function SetPasswordForm() {
  const [state, action] = useActionState(setPasswordAction, undefined);
  return (
    <form action={action}>
      <div className="space-y-5">
        <NewPasswordFields />
        <Submit>Save password and continue</Submit>
      </div>
      <Feedback state={state} />
    </form>
  );
}

/** `again={false}` is the member app: current and new password only. */
export function ChangePasswordForm({ again = true }: { again?: boolean }) {
  const [state, action] = useActionState(changePasswordAction, undefined);
  return (
    <form action={action}>
      <div className="space-y-4">
        <Field label="Current password">
          <PasswordInput name="current" autoComplete="current-password" required />
        </Field>
        <NewPasswordFields large={false} again={again} />
        <Submit large={false}>Change password</Submit>
      </div>
      <Feedback state={state} />
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(forgotPasswordAction, undefined);
  return (
    <form action={action}>
      <div className="space-y-5">
        <Field label="Email" size="lg">
          <Input name="email" type="email" autoComplete="email" required autoFocus inputSize="lg" />
        </Field>
        <Submit>Send reset link</Submit>
      </div>
      <Feedback state={state} />
      <SmallLink href="/login">Back to log in</SmallLink>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action] = useActionState(resetPasswordAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="token" value={token} />
      <div className="space-y-5">
        <NewPasswordFields />
        <Submit>Save new password</Submit>
      </div>
      <Feedback state={state} />
    </form>
  );
}
