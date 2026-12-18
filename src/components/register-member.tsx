"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { registerMemberAction, type RegisterState, type RegisterValues } from "@/app/actions/members";
import type { Registered } from "@/lib/members/register";
import { formatPkr } from "@/lib/money";
import { formatDay } from "@/lib/dates";
import { Alert, Button, Card, Field, GroupLabel, Input, StatusBadge, pillClass } from "./ui";

type PlanOption = { id: number; name: string; pricePkr: number };
type TrainerOption = { id: number; name: string };

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button variant="primary" type="submit" disabled={pending} className="mt-2 max-md:w-full">
      {pending ? "Saving…" : "Register and record payment"}
    </Button>
  );
}

/** Radio buttons drawn as pills. */
export function PillChoice({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: { value: string; label: string }[];
  value: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <label key={o.value} className="cursor-pointer">
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={value === o.value}
            onChange={() => onChange?.(o.value)}
            className="peer sr-only"
          />
          <span className={pillClass(value === o.value) + " peer-focus-visible:outline-2 peer-focus-visible:outline-offset-1 peer-focus-visible:outline-ink"}>
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

function RegisterForm({
  plans,
  trainers,
  action,
  error,
  values,
}: {
  plans: PlanOption[];
  trainers: TrainerOption[];
  action: (form: FormData) => void;
  error?: string;
  values?: RegisterValues;
}) {
  const [planId, setPlanId] = useState(values?.planId ?? "");
  const [amount, setAmount] = useState(values?.amount ?? "");
  const [trainerId, setTrainerId] = useState(values?.trainerId || "none");
  const [method, setMethod] = useState(values?.method || "CASH");

  return (
    <form action={action}>
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Full name">
            <Input name="name" required defaultValue={values?.name} placeholder="Zainab Ali" autoComplete="off" />
          </Field>
          <Field label="Phone">
            <Input name="phone" required defaultValue={values?.phone} placeholder="0311 2223334" inputMode="tel" autoComplete="off" />
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Email (optional)">
            <Input name="email" type="email" defaultValue={values?.email} placeholder="Leave empty if none" autoComplete="off" />
          </Field>
          <Field label="Emergency contact">
            <Input name="emergencyContact" defaultValue={values?.emergencyContact} placeholder="Name and phone" autoComplete="off" />
          </Field>
        </div>
        <div>
          <GroupLabel>Plan</GroupLabel>
          {plans.length === 0 ? (
            <p className="text-sm text-muted">No active plan. An Admin must add one first.</p>
          ) : (
            <PillChoice
              name="planId"
              value={planId}
              options={plans.map((p) => ({ value: String(p.id), label: `${p.name} · ${formatPkr(p.pricePkr)}` }))}
              onChange={(v) => {
                setPlanId(v);
                const plan = plans.find((p) => String(p.id) === v);
                if (plan) setAmount(String(plan.pricePkr));
              }}
            />
          )}
        </div>
        <div>
          <GroupLabel>Trainer (optional)</GroupLabel>
          <PillChoice
            name="trainerId"
            value={trainerId}
            onChange={setTrainerId}
            options={[{ value: "none", label: "None" }, ...trainers.map((t) => ({ value: String(t.id), label: t.name }))]}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="First payment (PKR)">
            <Input name="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </Field>
          <div>
            <GroupLabel>Method</GroupLabel>
            <PillChoice
              name="method"
              value={method}
              onChange={setMethod}
              options={[
                { value: "CASH", label: "Cash" },
                { value: "BANK_TRANSFER", label: "Bank transfer" },
              ]}
            />
          </div>
        </div>
        {error && <Alert tone="bad">{error}</Alert>}
        <Submit />
      </div>
    </form>
  );
}

function RegisteredView({ r, onAnother }: { r: Registered; onAnother: () => void }) {
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.8fr_1fr]">
      <Card>
        <StatusBadge tone="ok">Member registered</StatusBadge>
        <h2 className="mt-3 text-[1.875rem] leading-tight font-semibold">{r.name}</h2>
        <p className="mt-1 text-sm text-muted">
          {r.memberCode} · {r.planName} · ends {formatDay(r.endDate)}
        </p>
        <div className="mt-5">
          <div className="flex items-center justify-between border-t border-line-soft py-2.5 text-[0.9375rem]">
            <span>{r.receiptNo ? `Receipt ${r.receiptNo}` : "No payment recorded"}</span>
            <span className="num font-medium">{formatPkr(r.amountPaid)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-line-soft py-2.5 text-[0.9375rem]">
            <span>Dues</span>
            {r.dues > 0 ? <StatusBadge tone="warn">{formatPkr(r.dues)}</StatusBadge> : <StatusBadge tone="neutral">None</StatusBadge>}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2 max-md:flex-col">
          <Button type="button" onClick={onAnother}>
            Register another
          </Button>
          <Link
            href={`/members/${r.memberId}`}
            className="inline-flex h-11 items-center justify-center rounded-[0.625rem] border border-ghost bg-white px-5 text-[0.9375rem] font-medium hover:bg-btn-hover"
          >
            Open profile
          </Link>
        </div>
      </Card>
      <div className="rounded-[0.875rem] bg-ink p-5" role="status">
        <p className="text-[0.8125rem] text-side-text">One-time password for {r.name}</p>
        <p className="num mt-2 text-[2.125rem] leading-tight font-semibold tracking-[0.0625rem] break-all text-volt select-all">
          {r.oneTimePassword}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-side-text">
          Shown once. The member must set their own password at the first login.
        </p>
      </div>
    </div>
  );
}

const CLOSED = Symbol("closed");

export function RegisterMember({ plans, trainers }: { plans: PlanOption[]; trainers: TrainerOption[] }) {
  const [state, action] = useActionState(registerMemberAction, undefined);
  const [dismissed, setDismissed] = useState<RegisterState | typeof CLOSED>(CLOSED);

  if (state?.registered && dismissed !== state) {
    return <RegisteredView r={state.registered} onAnother={() => setDismissed(state)} />;
  }

  // A new key after each result re-creates the form with the values that were sent.
  const showError = state?.error && dismissed !== state;
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.8fr_1fr]">
      <Card>
        <RegisterForm
          key={state?.error ? JSON.stringify(state.values) + state.error : String(dismissed === CLOSED)}
          plans={plans}
          trainers={trainers}
          action={action}
          error={showError ? state.error : undefined}
          values={showError ? state.values : undefined}
        />
      </Card>
      <Card>
        <h2 className="mb-2 text-lg font-semibold">When you save</h2>
        <ul className="space-y-1.5 text-sm leading-relaxed text-muted">
          <li>A member ID and QR code are created.</li>
          <li>The payment is saved with a receipt.</li>
          <li>A one-time password shows once. Give it to the member.</li>
          <li>A phone number already in use is refused.</li>
        </ul>
      </Card>
    </div>
  );
}
