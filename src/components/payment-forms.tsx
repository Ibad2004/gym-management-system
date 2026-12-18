"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { recordPaymentAction, reversePaymentAction } from "@/app/actions/payments";
import { formatPkr, parseRupees } from "@/lib/money";
import { Alert, Button, Card, Field, GroupLabel, Input, buttonClass } from "./ui";
import { PillChoice } from "./register-member";
import { DuesChip, MemberLine, Money, PrintButton, ReceiptView, Row } from "./receipt";

export const METHOD_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
];

function Submit({ children }: { children: string }) {
  const { pending } = useFormStatus();
  return (
    <Button variant="primary" type="submit" disabled={pending} className="mt-2 w-full md:w-auto">
      {pending ? "Saving…" : children}
    </Button>
  );
}

/** Dues left after paying `amount` now; never shown below 0 while typing. */
export function duesAfter(dues: number, amount: string): number {
  const paid = parseRupees(amount);
  return typeof paid === "number" ? Math.max(0, dues - paid) : dues;
}

export function ReceiptPlaceholder() {
  return (
    <>
      <h2 className="text-lg font-semibold">Receipt</h2>
      <p className="mt-1 text-sm text-muted">The receipt appears here after you record the payment.</p>
    </>
  );
}

type Member = { id: number; name: string; detail: string };

function PaymentFields({
  member,
  price,
  paid,
  dues,
  values,
  error,
  action,
}: {
  member: Member;
  price: number;
  paid: number;
  dues: number;
  values?: { amount: string; method: string };
  error?: string;
  action: (form: FormData) => void;
}) {
  const [amount, setAmount] = useState(values?.amount ?? String(dues));
  const [method, setMethod] = useState(values?.method || "CASH");
  return (
    <form action={action}>
      <input type="hidden" name="memberId" value={member.id} />
      <MemberLine name={member.name} detail={member.detail} />
      <div className="mt-4">
        <Row label="Price saved with this membership">
          <Money amount={price} />
        </Row>
        <Row label="Paid so far">
          <Money amount={paid} />
        </Row>
        <Row label="Dues now">
          <DuesChip dues={dues} />
        </Row>
      </div>
      {dues > 0 ? (
        <div className="mt-3 space-y-4">
          <Field label="Amount paid now (PKR)">
            <Input name="amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <div>
            <GroupLabel>Method</GroupLabel>
            <PillChoice name="method" value={method} onChange={setMethod} options={METHOD_OPTIONS} />
          </div>
          <Row label="Dues after this payment">
            <DuesChip dues={duesAfter(dues, amount)} />
          </Row>
          {error && <Alert tone="bad">{error}</Alert>}
          <Submit>Record payment</Submit>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted">Nothing is due on this membership.</p>
      )}
    </form>
  );
}

export function RecordPayment({
  member,
  price,
  paid,
  dues,
}: {
  member: Member;
  price: number;
  paid: number;
  dues: number;
}) {
  const [state, action] = useActionState(recordPaymentAction, undefined);
  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
      <Card className="no-print">
        {/* Re-created after each result: with the sent values after an error, with the new dues after a save. */}
        <PaymentFields
          key={state ? JSON.stringify(state.values ?? state.receipt?.receiptNo) + (state.error ?? "") : "first"}
          member={member}
          price={price}
          paid={paid}
          dues={dues}
          values={state?.values}
          error={state?.error}
          action={action}
        />
      </Card>
      <Card className="border-dashed">
        {state?.receipt ? (
          <ReceiptView
            r={state.receipt}
            variant="saved"
            actions={
              <>
                <PrintButton />
                <Link href={`/members/${member.id}`} className={buttonClass("ghost") + " w-full md:w-auto"}>
                  Open profile
                </Link>
              </>
            }
          />
        ) : (
          <ReceiptPlaceholder />
        )}
      </Card>
    </div>
  );
}

function ReverseSubmit() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant="danger" disabled={pending} className="w-full md:w-auto">
      {pending ? "Saving…" : "Reverse payment"}
    </Button>
  );
}

/** Admin only: the server refuses anyone else. */
export function ReverseForm({
  paymentId,
  receiptNo,
  amount,
  closeHref,
}: {
  paymentId: number;
  receiptNo: string;
  amount: number;
  closeHref: string;
}) {
  const [state, action] = useActionState(reversePaymentAction, undefined);
  return (
    <form action={action} className="mb-5 rounded-[0.875rem] border border-bad-fg bg-white p-5">
      <input type="hidden" name="paymentId" value={paymentId} />
      <h2 className="text-lg font-semibold">
        Reverse receipt <span className="num">{receiptNo}</span>?
      </h2>
      <p className="mt-1 text-sm text-muted">
        A new entry of {formatPkr(-amount)} is added and the dues go back up. The original payment stays on record. Nothing
        is deleted.
      </p>
      <div className="mt-4 md:max-w-[32.5rem]">
        <Field label="Reason">
          <Input name="reason" defaultValue={state?.reason} placeholder="Entered the wrong amount" autoComplete="off" />
        </Field>
      </div>
      {state?.error && <Alert tone="bad">{state.error}</Alert>}
      <div className="mt-4 flex flex-col gap-2 md:flex-row">
        <ReverseSubmit />
        <Link href={closeHref} className={buttonClass("ghost") + " w-full md:w-auto"}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
