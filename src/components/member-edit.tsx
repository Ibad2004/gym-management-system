"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { updateMemberAction, type EditValues } from "@/app/actions/members";
import { Alert, Button, Card, Field, GroupLabel, Input, buttonClass } from "./ui";
import { PillChoice } from "./register-member";

function Save() {
  const { pending } = useFormStatus();
  return (
    <Button variant="primary" type="submit" disabled={pending} className="w-full md:w-auto">
      {pending ? "Saving…" : "Save changes"}
    </Button>
  );
}

function EditForm({
  memberId,
  values,
  trainers,
  error,
  action,
}: {
  memberId: number;
  values: EditValues;
  trainers: { id: number; name: string }[];
  error?: string;
  action: (form: FormData) => void;
}) {
  const [trainerId, setTrainerId] = useState(values.trainerId || "none");
  return (
    <form action={action}>
      <input type="hidden" name="memberId" value={memberId} />
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Full name">
            <Input name="name" required defaultValue={values.name} autoComplete="off" />
          </Field>
          <Field label="Phone">
            <Input name="phone" required defaultValue={values.phone} inputMode="tel" autoComplete="off" />
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Email (optional)">
            <Input name="email" type="email" defaultValue={values.email} placeholder="Leave empty if none" autoComplete="off" />
          </Field>
          <Field label="Emergency contact">
            <Input name="emergencyContact" defaultValue={values.emergencyContact} placeholder="Name and phone" autoComplete="off" />
          </Field>
        </div>
        <div>
          <GroupLabel>Trainer</GroupLabel>
          <PillChoice
            name="trainerId"
            value={trainerId}
            onChange={setTrainerId}
            options={[{ value: "none", label: "None" }, ...trainers.map((t) => ({ value: String(t.id), label: t.name }))]}
          />
        </div>
        {error && <Alert tone="bad">{error}</Alert>}
        <div className="flex flex-col gap-2 pt-1 md:flex-row">
          <Save />
          <Link href={`/members/${memberId}`} className={buttonClass("ghost") + " w-full md:w-auto"}>
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}

export function EditMember({
  memberId,
  initial,
  trainers,
}: {
  memberId: number;
  initial: EditValues;
  trainers: { id: number; name: string }[];
}) {
  const [state, action] = useActionState(updateMemberAction, undefined);
  const values = state?.values ?? initial;
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Card>
        {/* A new key after a refused save re-creates the form with what was sent. */}
        <EditForm
          key={state ? JSON.stringify(state) : "initial"}
          memberId={memberId}
          values={values}
          trainers={trainers}
          error={state?.error}
          action={action}
        />
      </Card>
      <Card>
        <h2 className="mb-2 text-lg font-semibold">What you can change here</h2>
        <ul className="space-y-1.5 text-sm leading-relaxed text-muted">
          <li>Name, phone, email, emergency contact and trainer.</li>
          <li>The member ID, plan and payments do not change here. Use Renew and pay for those.</li>
          <li>A phone number already in use is refused.</li>
          <li>If the phone number changes, the member logs in with the new one.</li>
        </ul>
      </Card>
    </div>
  );
}
