"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { changeRoleAction, createStaffAction, setActiveAction, type StaffFormState } from "@/app/actions/staff";
import { Alert, Button, Card, Field, Input, Select } from "./ui";
import { ConfirmSubmit, deactivateQuestion } from "./confirm-dialog";

const ROLES = ["Admin", "Receptionist", "Trainer"] as const;

function Submit({
  variant,
  size = "md",
  className,
  children,
}: {
  variant: "default" | "primary" | "ghost";
  size?: "md" | "sm";
  className?: string;
  children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} size={size} disabled={pending} className={className}>
      {pending ? "Saving…" : children}
    </Button>
  );
}

function RolePills() {
  return (
    <fieldset>
      <legend className="mb-1.5 block text-[0.8125rem] font-medium text-muted">Role</legend>
      <div className="flex flex-wrap gap-2">
        {ROLES.map((role) => (
          <label key={role} className="cursor-pointer">
            <input
              type="radio"
              name="role"
              value={role}
              defaultChecked={role === "Receptionist"}
              required
              className="peer sr-only"
            />
            <span className="inline-flex h-10 items-center rounded-full border border-field bg-white px-4 text-sm font-medium text-ink transition-colors peer-checked:border-ink peer-checked:bg-ink peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ink">
              {role}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const CLOSED = Symbol("closed");

/** Right-hand column of Staff and roles: the add form, replaced by the one-time password after creating. */
export function CreateStaffPanel() {
  const [state, action] = useActionState(createStaffAction, undefined);
  const [dismissed, setDismissed] = useState<StaffFormState | typeof CLOSED>(CLOSED);
  const created = state?.created && dismissed !== state ? state.created : null;

  return (
    <div className="space-y-5">
      {created ? (
        <div className="rounded-[0.875rem] bg-ink p-5" role="status">
          <p className="text-[0.8125rem] text-side-text">Account created for {created.name}</p>
          <p className="num mt-2 text-[2.125rem] leading-tight font-semibold tracking-[0.0625rem] break-all text-volt select-all">
            {created.oneTimePassword}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-side-text">
            One-time password. It is shown once. They must change it at the first login.
          </p>
          <Button type="button" className="mt-4" onClick={() => setDismissed(state)}>
            Add another
          </Button>
        </div>
      ) : (
        <Card>
          <h2 className="mb-4 text-lg font-semibold">Add staff</h2>
          <form action={action}>
            <div className="space-y-4">
              <Field label="Full name">
                <Input name="name" required minLength={2} maxLength={100} autoComplete="off" />
              </Field>
              <Field label="Email">
                <Input name="email" type="email" required autoComplete="off" />
              </Field>
              <RolePills />
              <Submit variant="primary" className="w-full">
                Create account
              </Submit>
            </div>
            {state?.error && <Alert tone="bad">{state.error}</Alert>}
          </form>
        </Card>
      )}
      <Card>
        <h2 className="mb-2 text-lg font-semibold">Rules</h2>
        <p className="text-sm leading-relaxed text-muted">A role change or deactivation logs the person out at once.</p>
        <p className="mt-1 text-sm leading-relaxed text-muted">Every change is written to the role changes list.</p>
      </Card>
    </div>
  );
}

function RoleChange({ userId, role }: { userId: number; role: string }) {
  const [state, action] = useActionState(changeRoleAction, undefined);
  // Open while the state is the one it was opened on, or while it shows an error.
  const [openedOn, setOpenedOn] = useState<StaffFormState | typeof CLOSED>(CLOSED);
  const open = openedOn !== CLOSED && (state === openedOn || Boolean(state?.error));

  if (!open) {
    return (
      <div className="flex flex-col items-end gap-1">
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpenedOn(state)}>
          Change role
        </Button>
        {state?.message && (
          <p className="text-[0.8125rem] text-ok-fg" role="status">
            {state.message}
          </p>
        )}
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="userId" value={userId} />
      <div className="flex items-center gap-2">
        <Select name="role" defaultValue={role} aria-label="New role" compact className="w-36">
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </Select>
        <Submit variant="default" size="sm">
          Save
        </Submit>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpenedOn(CLOSED)}>
          Cancel
        </Button>
      </div>
      {state?.error && (
        <p className="max-w-64 text-right text-[0.8125rem] text-bad-fg" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

function ActiveToggle({ userId, isActive, name }: { userId: number; isActive: boolean; name: string }) {
  const [state, action] = useActionState(setActiveAction, undefined);
  return (
    <form
      action={action}
      className="flex flex-col items-end gap-1"
    >
      <input type="hidden" name="userId" value={userId} />
      <input type="hidden" name="active" value={isActive ? "false" : "true"} />
      {isActive ? (
        <ConfirmSubmit {...deactivateQuestion(name)} size="sm">
          Deactivate
        </ConfirmSubmit>
      ) : (
        <Submit variant="ghost" size="sm">
          Reactivate
        </Submit>
      )}
      {state?.error && (
        <p className="max-w-64 text-right text-[0.8125rem] text-bad-fg" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function StaffActions({
  userId,
  role,
  isActive,
  name,
}: {
  userId: number;
  role: string;
  isActive: boolean;
  name: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-end gap-2">
      {isActive && <RoleChange userId={userId} role={role} />}
      <ActiveToggle userId={userId} isActive={isActive} name={name} />
    </div>
  );
}
