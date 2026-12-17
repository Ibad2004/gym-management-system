"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { changeRoleAction, createStaffAction, setActiveAction } from "@/app/actions/staff";
import { Alert, Button, Field, Input, Select } from "./ui";

const ROLES = ["Admin", "Receptionist", "Trainer"] as const;

function Submit({ variant, children, className }: { variant: "primary" | "secondary" | "danger"; children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending} className={className}>
      {pending ? "Saving…" : children}
    </Button>
  );
}

export function CreateStaffForm() {
  const [state, action] = useActionState(createStaffAction, undefined);

  return (
    <div className="space-y-4">
      {state?.created && (
        <div className="rounded-xl border border-line bg-page p-4" role="status">
          <p className="text-sm">
            Account created for <strong>{state.created.name}</strong> ({state.created.email}).
          </p>
          <p className="mt-2 text-sm text-muted">One-time password, shown only now:</p>
          <p className="num mt-1 select-all rounded-lg bg-white px-3 py-2 text-xl font-semibold tracking-wider">
            {state.created.oneTimePassword}
          </p>
          <p className="mt-2 text-xs text-muted">Give it to them in person. They must set their own password at first login.</p>
        </div>
      )}
      {state?.error && <Alert tone="bad">{state.error}</Alert>}
      <form action={action} className="space-y-4">
        <Field label="Full name">
          <Input name="name" required minLength={2} maxLength={100} autoComplete="off" />
        </Field>
        <Field label="Email">
          <Input name="email" type="email" required autoComplete="off" />
        </Field>
        <Field label="Role">
          <Select name="role" defaultValue="Receptionist" required>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </Select>
        </Field>
        <Submit variant="primary" className="w-full">
          Create account
        </Submit>
      </form>
    </div>
  );
}

export function RoleForm({ userId, role, disabled }: { userId: number; role: string; disabled: boolean }) {
  const [state, action] = useActionState(changeRoleAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <Select name="role" defaultValue={role} aria-label="Role" disabled={disabled} className="w-40">
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
        {!ROLES.includes(role as (typeof ROLES)[number]) && <option value={role}>{role}</option>}
      </Select>
      {!disabled && <Submit variant="secondary">Save</Submit>}
      {state?.error && <p className="w-full text-sm text-bad-fg" role="alert">{state.error}</p>}
      {state?.message && <p className="w-full text-sm text-ok-fg" role="status">{state.message}</p>}
    </form>
  );
}

export function ActiveForm({ userId, isActive, name }: { userId: number; isActive: boolean; name: string }) {
  const [state, action] = useActionState(setActiveAction, undefined);
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (isActive && !confirm(`Deactivate ${name}? They are logged out at once.`)) e.preventDefault();
      }}
      className="inline-flex flex-col items-end gap-1"
    >
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="active" value={isActive ? "false" : "true"} />
      <Submit variant={isActive ? "danger" : "secondary"}>{isActive ? "Deactivate" : "Reactivate"}</Submit>
      {state?.error && <p className="max-w-56 text-sm text-bad-fg" role="alert">{state.error}</p>}
    </form>
  );
}
