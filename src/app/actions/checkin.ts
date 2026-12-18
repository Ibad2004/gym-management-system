"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
import { checkIn, type CheckInInput, type CheckInResult } from "@/lib/checkin";

export async function checkInAction(input: CheckInInput): Promise<CheckInResult> {
  await requireUser("checkin");
  const result = await checkIn(input);
  revalidatePath("/check-in");
  return result;
}
