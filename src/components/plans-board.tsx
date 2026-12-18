"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  createPlanAction,
  setPlanActiveAction,
  updatePlanPriceAction,
  type PlanFormState,
} from "@/app/actions/plans";
import type { PlanCard } from "@/lib/plans";
import { formatPkr } from "@/lib/money";
import { Alert, Button, Card, Field, Input, StatusBadge, cx } from "./ui";
import { Toast } from "./toast";

type Notify = (message: string) => void;

function SaveButton({ children, size = "md" }: { children: React.ReactNode; size?: "md" | "sm" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size={size} disabled={pending}>
      {pending ? "Saving…" : children}
    </Button>
  );
}

/** Calls onSuccess once for each successful result of an action. */
function useOnSuccess(state: PlanFormState, onSuccess: Notify) {
  useEffect(() => {
    if (state?.message) onSuccess(state.message);
    // Only react to a new result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.at]);
}

function AddPlanForm({ onDone, onCancel }: { onDone: Notify; onCancel: () => void }) {
  const [state, action] = useActionState(createPlanAction, undefined);
  useOnSuccess(state, onDone);
  // Controlled, so a refused save keeps what was typed.
  const [name, setName] = useState("");
  const [days, setDays] = useState("");
  const [price, setPrice] = useState("");
  return (
    <Card className="mb-4">
      <form action={action}>
        <div className="grid gap-4 md:grid-cols-[2fr_1fr_1fr]">
          <Field label="Name">
            <Input name="name" required maxLength={60} placeholder="Monthly" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Days">
            <Input name="days" required inputMode="numeric" placeholder="30" value={days} onChange={(e) => setDays(e.target.value)} />
          </Field>
          <Field label="Price (PKR)">
            <Input name="price" required inputMode="numeric" placeholder="3,000" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
        </div>
        {state?.error && <Alert tone="bad">{state.error}</Alert>}
        <div className="mt-4 flex gap-2 max-md:flex-col">
          <SaveButton>Save plan</SaveButton>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}

function EditPriceForm({ plan, onDone, onCancel }: { plan: PlanCard; onDone: Notify; onCancel: () => void }) {
  const [state, action] = useActionState(updatePlanPriceAction, undefined);
  useOnSuccess(state, onDone);
  const [price, setPrice] = useState(String(plan.pricePkr));
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="planId" value={plan.id} />
      <Field label="New price (PKR)">
        <Input name="price" required inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value)} autoFocus />
      </Field>
      {state?.error && <Alert tone="bad">{state.error}</Alert>}
      <div className="flex gap-2">
        <SaveButton size="sm">Save price</SaveButton>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function ActiveToggle({ plan, onDone }: { plan: PlanCard; onDone: Notify }) {
  const [state, action] = useActionState(setPlanActiveAction, undefined);
  useOnSuccess(state, onDone);
  return (
    <form action={action}>
      <input type="hidden" name="planId" value={plan.id} />
      <input type="hidden" name="active" value={plan.isActive ? "false" : "true"} />
      <SaveButtonGhost>{plan.isActive ? "Deactivate" : "Reactivate"}</SaveButtonGhost>
    </form>
  );
}

function SaveButtonGhost({ children }: { children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="ghost" size="sm" disabled={pending}>
      {children}
    </Button>
  );
}

function PlanCardView({ plan, onDone }: { plan: PlanCard; onDone: Notify }) {
  const [editing, setEditing] = useState(false);
  return (
    <Card className={cx("flex flex-col", !plan.isActive && "opacity-60")}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-xl font-semibold">{plan.name}</h2>
        <StatusBadge tone={plan.isActive ? "ok" : "neutral"}>{plan.isActive ? "Active" : "Inactive"}</StatusBadge>
      </div>
      <p className="num mt-[1.125rem] mb-0.5 text-[2.125rem] leading-tight font-semibold">{formatPkr(plan.pricePkr)}</p>
      <p className="text-sm text-muted">{plan.durationDays} days</p>
      <p className="my-[1.125rem] border-y border-line-soft py-3 text-sm text-muted">
        {plan.memberCount} {plan.memberCount === 1 ? "member" : "members"} on this plan
      </p>
      {editing ? (
        <EditPriceForm
          plan={plan}
          onCancel={() => setEditing(false)}
          onDone={(m) => {
            setEditing(false);
            onDone(m);
          }}
        />
      ) : (
        <div className="mt-auto flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(true)}>
            Edit price
          </Button>
          <ActiveToggle plan={plan} onDone={onDone} />
        </div>
      )}
    </Card>
  );
}

export function PlansBoard({ plans }: { plans: PlanCard[] }) {
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState<{ message: string; at: number }>();
  const notify: Notify = (message) => setToast({ message, at: Date.now() });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          A price change applies to later purchases only. Old memberships keep their saved price.
        </p>
        {!adding && (
          <Button variant="primary" onClick={() => setAdding(true)} className="max-md:w-full">
            Add plan
          </Button>
        )}
      </div>
      {adding && (
        <AddPlanForm
          onCancel={() => setAdding(false)}
          onDone={(m) => {
            setAdding(false);
            notify(m);
          }}
        />
      )}
      {plans.length === 0 ? (
        <Card>
          <p className="text-sm text-muted">No plans yet. Add the first one.</p>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => (
            <PlanCardView key={plan.id} plan={plan} onDone={notify} />
          ))}
        </div>
      )}
      <Toast message={toast?.message} at={toast?.at} />
    </>
  );
}
