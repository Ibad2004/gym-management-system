"use client";

import type { ReactNode } from "react";
import type { Receipt } from "@/lib/payments";
import { formatPkr } from "@/lib/money";
import { Avatar, Button, StatusBadge, cx, formatDateTime } from "./ui";

const METHOD_WORD = { CASH: "cash", BANK_TRANSFER: "bank transfer" } as const;

export function Row({ label, children, className }: { label: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={cx("flex items-center justify-between gap-3 border-t border-line-soft py-2.5 text-[15px]", className)}>
      <span className="min-w-0">{label}</span>
      <span className="shrink-0 text-right whitespace-nowrap">{children}</span>
    </div>
  );
}

export function Money({ amount }: { amount: number }) {
  return <span className={cx("num font-medium", amount < 0 && "text-bad-fg")}>{formatPkr(amount)}</span>;
}

export function DuesChip({ dues }: { dues: number }) {
  return dues > 0 ? <StatusBadge tone="warn">{formatPkr(dues)}</StatusBadge> : <StatusBadge tone="neutral">None</StatusBadge>;
}

/** Avatar, name and "ID · plan · ends DATE". */
export function MemberLine({ name, detail, action }: { name: string; detail: string; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{name}</p>
        <p className="truncate text-[13px] text-muted">{detail}</p>
      </div>
      {action}
    </div>
  );
}

export function PrintButton() {
  return (
    <Button type="button" variant="ghost" onClick={() => window.print()} className="w-full md:w-auto">
      Print receipt
    </Button>
  );
}

/**
 * A receipt. "saved" is the view right after recording (plan, paid, dues);
 * "card" is the view opened from the payments table (member, paid, note).
 */
export function ReceiptView({
  r,
  variant,
  extraRows,
  actions,
}: {
  r: Receipt;
  variant: "saved" | "card";
  extraRows?: ReactNode;
  actions: ReactNode;
}) {
  const isReversal = r.reversesReceiptNo !== null;
  return (
    <div className="print-area">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold">
          Receipt <span className="num">{r.receiptNo}</span>
        </h2>
        {isReversal ? <StatusBadge tone="bad">Reversal</StatusBadge> : <StatusBadge tone="ok">Saved</StatusBadge>}
      </div>
      <p className="mt-1 text-sm text-muted">
        {formatDateTime(r.paidAt)} · recorded by {r.recordedBy}
      </p>
      <div className="mt-4">
        {variant === "saved" ? (
          <Row label={r.planName}>
            <Money amount={r.price} />
          </Row>
        ) : (
          <Row label={`${r.memberName} · ${r.memberCode}`}>{r.planName}</Row>
        )}
        <Row label={`Paid, ${METHOD_WORD[r.method]}`}>
          <Money amount={r.amount} />
        </Row>
        {variant === "saved" && (
          <Row label="Dues">
            <DuesChip dues={r.dues} />
          </Row>
        )}
        {extraRows}
        {variant === "card" && (isReversal || r.reversedByReceiptNo) && (
          <p className="border-t border-line-soft pt-2.5 text-sm text-muted">
            {isReversal
              ? `Reverses receipt ${r.reversesReceiptNo}. Reason: ${r.reason}`
              : `Reversed by receipt ${r.reversedByReceiptNo}.`}
          </p>
        )}
      </div>
      <div className="no-print mt-4 flex flex-col gap-2 md:flex-row">{actions}</div>
    </div>
  );
}
