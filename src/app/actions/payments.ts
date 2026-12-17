"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import { MemberRuleError } from "@/lib/members/register";
import { recordPayment, reversePayment, type Receipt } from "@/lib/payments";
import { userIdSchema } from "@/lib/validation";

export type PaymentState =
  | { receipt: Receipt; error?: undefined; values?: undefined }
  | { error: string; values: { amount: string; method: string }; receipt?: undefined }
  | undefined;

function idFrom(form: FormData, name: string): number {
  const id = userIdSchema.safeParse(form.get(name));
  if (!id.success) throw new MemberRuleError("Not found.");
  return id.data;
}

export async function recordPaymentAction(_prev: PaymentState, form: FormData): Promise<PaymentState> {
  const { user } = await requireUser("members");
  const values = { amount: String(form.get("amount") ?? ""), method: String(form.get("method") ?? "") };
  try {
    const receipt = await recordPayment(user.id, idFrom(form, "memberId"), values);
    revalidatePath("/members", "layout");
    return { receipt };
  } catch (e) {
    if (e instanceof MemberRuleError) return { error: e.message, values };
    throw e;
  }
}

export type ReverseState = { error: string; reason: string } | undefined;

/** Admin only, checked here on the server; a Receptionist is sent to /not-allowed. */
export async function reversePaymentAction(_prev: ReverseState, form: FormData): Promise<ReverseState> {
  const { user } = await requireUser("reversals");
  const reason = String(form.get("reason") ?? "");
  let receipt: Receipt;
  try {
    receipt = await reversePayment(user.id, idFrom(form, "paymentId"), reason);
  } catch (e) {
    if (e instanceof MemberRuleError) return { error: e.message, reason };
    throw e;
  }
  revalidatePath("/members", "layout");
  redirect(`/members/${receipt.memberId}?receipt=${receipt.paymentId}`);
}
