import { prisma } from "@/lib/db";
import QRCode from "qrcode";
import { getMemberHome } from "@/lib/members/queries";

/**
 * Everything the member app shows. Each function starts from the signed-in user's id,
 * never from an id in the address, so a member can only read their own data.
 */
export async function memberOverview(userId: number, today: string) {
  const profile = await getMemberHome(userId, today);
  if (!profile) return null;
  const lastEntry = await prisma.attendance.findFirst({
    where: { memberId: profile.member.id, result: "Entered" },
    orderBy: [{ checkedAt: "desc" }, { id: "desc" }],
  });
  return { ...profile, lastEntry };
}

/** The QR code of a token as an SVG picture: black on white with a quiet border. */
export function qrSvg(token: string): Promise<string> {
  return QRCode.toString(token, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
}

/** The details on the Account tab. */
export async function memberAccount(userId: number) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      name: true,
      phone: true,
      member: {
        select: {
          trainer: { select: { name: true } },
          memberships: { orderBy: [{ endDate: "desc" }, { id: "desc" }], take: 1, select: { plan: { select: { name: true } } } },
        },
      },
    },
  });
  return {
    name: user.name,
    phone: user.phone,
    trainer: user.member?.trainer?.name ?? null,
    plan: user.member?.memberships[0]?.plan.name ?? null,
  };
}
