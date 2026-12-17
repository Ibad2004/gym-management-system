"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { renewMembershipAction, type RenewState } from "@/app/actions/members";
import { renewalPeriod } from "@/lib/members/period";
import { formatDay } from "@/lib/dates";
import { formatPkr } from "@/lib/money";
import { Alert, Button, Card, Field, GroupLabel, Input, buttonClass } from "./ui";
import { PillChoice } from "./register-member";
import { METHOD_OPTIONS, ReceiptPlaceholder, duesAfter } from "./payment-forms";
import { DuesChip, MemberLine, Money, PrintButton, ReceiptView, Row } from "./receipt";

type PlanOption = { id: number; name: string; pricePkr: number; durationDays: number };
type Member = { id: number; name: string; detail: string };

function Submit() {
  const { pending } = useFormStatus();
  return (
    <Button variant="primary" type="submit" disabled={pending} className="mt-2 w-full md:w-auto">
      {pending ? "Saving…" : "Record payment"}
    </Button>
  );
}

function RenewForm({
  member,
  plans,
  latestEnd,
  today,
  defaultPlanId,
  state,
  action,
}: {
  member: Member;
  plans: PlanOption[];
  latestEnd: string | null;
  today: string;
  defaultPlanId: string;
  state: RenewState;
  action: (form: FormData) => void;
}) {
  const values = state?.values;
  const [planId, setPlanId] = useState(values?.planId ?? defaultPlanId);
  const plan = plans.find((p) => String(p.id) === planId);
  const [amount, setAmount] = useState(values?.amount ?? (plan ? String(plan.pricePkr) : ""));
  const [method, setMethod] = useState(values?.method || "CASH");
  const period = plan ? renewalPeriod(latestEnd, today, plan.durationDays) : null;

  return (
    <form action={action}>
      <input type="hidden" name="memberId" value={member.id} />
      <MemberLine
        name={member.name}
        detail={member.detail}
        action={
          <Link href="/renew" className={buttonClass("ghost", "sm")}>
            Change member
          </Link>
        }
      />
      <div className="mt-5 space-y-4">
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
                const next = plans.find((p) => String(p.id) === v);
                if (next) setAmount(String(next.pricePkr));
              }}
            />
          )}
        </div>
        {period && (
          <p className="text-sm text-muted">
            {period.stillActive
              ? `Still active, so the new period starts on ${formatDay(period.start)} and ends on ${formatDay(period.end)}.`
              : `Not active, so the new period starts today (${formatDay(period.start)}) and ends on ${formatDay(period.end)}.`}
          </p>
        )}
        <Field label="Amount paid now (PKR)">
          <Input name="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        </Field>
        <div>
          <GroupLabel>Method</GroupLabel>
          <PillChoice name="method" value={method} onChange={setMethod} options={METHOD_OPTIONS} />
        </div>
        <div>
          <Row label="Price saved with this membership">{plan ? <Money amount={plan.pricePkr} /> : "None"}</Row>
          <Row label="Dues after this payment">
            <DuesChip dues={plan ? duesAfter(plan.pricePkr, amount) : 0} />
          </Row>
        </div>
        {state?.error && <Alert tone="bad">{state.error}</Alert>}
        <Submit />
      </div>
    </form>
  );
}

export function RenewMember(props: {
  member: Member;
  plans: PlanOption[];
  latestEnd: string | null;
  today: string;
  defaultPlanId: string;
}) {
  const [state, action] = useActionState(renewMembershipAction, undefined);
  const renewed = state?.renewed;
  const profile = (
    <Link href={`/members/${props.member.id}`} className={buttonClass("ghost") + " w-full md:w-auto"}>
      Open profile
    </Link>
  );
  const newEnd = renewed && (
    <Row label="New end date">
      <span className="font-medium">{formatDay(renewed.end)}</span>
    </Row>
  );

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Card className="no-print">
        {/* Re-created after each result, with the values sent or the new end date. */}
        <RenewForm key={state ? JSON.stringify(state.values ?? renewed?.end) + (state.error ?? "") : "first"} {...props} state={state} action={action} />
      </Card>
      <Card className="border-dashed">
        {renewed?.receipt ? (
          <ReceiptView r={renewed.receipt} variant="saved" extraRows={newEnd} actions={<><PrintButton />{profile}</>} />
        ) : renewed ? (
          <>
            <h2 className="text-lg font-semibold">Renewed</h2>
            <p className="mt-1 text-sm text-muted">No payment recorded, so there is no receipt.</p>
            <div className="mt-4">
              <Row label={renewed.planName}>
                <Money amount={renewed.price} />
              </Row>
              <Row label="Dues">
                <DuesChip dues={renewed.dues} />
              </Row>
              {newEnd}
            </div>
            <div className="mt-4 flex flex-col gap-2 md:flex-row">{profile}</div>
          </>
        ) : (
          <ReceiptPlaceholder />
        )}
      </Card>
    </div>
  );
}
