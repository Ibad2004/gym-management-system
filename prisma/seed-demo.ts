import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

/**
 * Demo data for trying the app by hand. Safe to run more than once: it only
 * adds what is missing. Never used by the tests.
 */
const PLANS = [
  { name: "Monthly", durationDays: 30, pricePkr: 3000, isActive: true },
  { name: "Quarterly", durationDays: 90, pricePkr: 8000, isActive: true },
  { name: "Yearly", durationDays: 365, pricePkr: 28000, isActive: true },
  { name: "Student monthly", durationDays: 30, pricePkr: 2000, isActive: false },
];

type DemoMember = {
  name: string;
  phone: string;
  email?: string;
  paid: number;
  /** "dues": pays part; "reversed": a payment entered by mistake and reversed;
   *  "ending": membership ends in 5 days; "expired": ran out 11 days ago; "plain": paid in full. */
  story: "dues" | "reversed" | "ending" | "expired" | "plain";
  /** Assigned to the first demo trainer. */
  trained?: boolean;
  /** Days from today to the start and end of the membership. */
  from: number;
  to: number;
};

const MEMBERS: DemoMember[] = [
  { name: "Hamza Malik", phone: "03001112233", email: "hamza.member@example.com", paid: 1000, story: "dues", trained: true, from: -12, to: 17 },
  { name: "Ayesha Noor", phone: "03212223344", email: "ayesha.member@example.com", paid: 2500, story: "reversed", trained: true, from: -20, to: 9 },
  { name: "Usman Shah", phone: "03333334455", email: "usman.member@example.com", paid: 3000, story: "ending", trained: true, from: -24, to: 5 },
  // No email: the front desk gives this member a new one-time password when needed.
  { name: "Fatima Zahra", phone: "03454445566", paid: 3000, story: "plain", from: -29, to: 0 },
  { name: "Omar Farooq", phone: "03115556677", paid: 3000, story: "expired", from: -40, to: -11 },
];

const TRAINERS = [
  { name: "Bilal Ahmed", email: "bilal.trainer@example.com" },
  { name: "Sana Tariq", email: "sana.trainer@example.com" },
];

async function main() {
  const { prisma } = await import("../src/lib/db");
  const { hashPassword } = await import("../src/lib/password");
  const { generateOneTimePassword } = await import("../src/lib/crypto");
  try {
    for (const plan of PLANS) {
      const existing = await prisma.plan.findFirst({ where: { name: { equals: plan.name, mode: "insensitive" } } });
      if (existing) {
        console.log(`Plan "${plan.name}" already exists.`);
      } else {
        await prisma.plan.create({ data: plan });
        console.log(`Plan "${plan.name}" created.`);
      }
    }
    for (const t of TRAINERS) {
      if (await prisma.user.findUnique({ where: { email: t.email } })) {
        console.log(`Trainer ${t.name} already exists.`);
        continue;
      }
      const oneTimePassword = generateOneTimePassword();
      await prisma.user.create({
        data: {
          name: t.name,
          email: t.email,
          role: "Trainer",
          passwordHash: await hashPassword(oneTimePassword),
          mustChangePassword: true,
        },
      });
      // Shown once, like the staff screen does.
      console.log(`Trainer ${t.name} created (${t.email}). One-time password: ${oneTimePassword}`);
    }
    await seedMembers(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

async function seedMembers(prisma: (typeof import("../src/lib/db"))["prisma"]) {
  const { registerMember } = await import("../src/lib/members/register");
  const { recordPayment, reversePayment } = await import("../src/lib/payments");
  const { addDays, todayInKarachi, toDbDate } = await import("../src/lib/dates");

  const admin = await prisma.user.findFirst({ where: { role: "Admin", isActive: true }, orderBy: { id: "asc" } });
  const monthly = await prisma.plan.findFirst({ where: { name: "Monthly" } });
  if (!admin || !monthly) {
    console.log("Demo members skipped: run npm run db:seed first so an Admin exists.");
    return;
  }
  const trainer = await prisma.user.findUnique({ where: { email: TRAINERS[0]!.email } });
  const today = todayInKarachi();

  for (const [index, m] of MEMBERS.entries()) {
    let member = await prisma.member.findFirst({ where: { user: { phone: m.phone } } });
    if (member) {
      console.log(`Member ${m.name} already exists.`);
    } else {
      const r = await registerMember(admin.id, {
        name: m.name,
        phone: m.phone,
        email: m.email ?? "",
        planId: monthly.id,
        amount: String(m.paid),
        method: "CASH",
      });
      if (m.story === "reversed") {
        // The last 500 was entered by mistake and reversed, so 500 is still due.
        const wrong = await recordPayment(admin.id, r.memberId, { amount: "500", method: "CASH" });
        await reversePayment(admin.id, wrong.paymentId, "Entered the wrong amount");
      }
      // Moved back so there is history to look at.
      await prisma.membership.updateMany({
        where: { memberId: r.memberId },
        data: { startDate: toDbDate(addDays(today, m.from)), endDate: toDbDate(addDays(today, m.to)) },
      });
      member = await prisma.member.findUniqueOrThrow({ where: { id: r.memberId } });
      // Shown once, like the Register member screen does.
      console.log(`Member ${m.name} created (${r.memberCode}, ${m.story}). One-time password: ${r.oneTimePassword}`);
    }
    if (m.trained && trainer && member.trainerId === null) {
      await prisma.member.update({ where: { id: member.id }, data: { trainerId: trainer.id } });
    }
    await seedAttendance(prisma, member.id, index, m);
  }
}

/** Visits over the last 30 days. Attendance is never changed, so only a member with none gets them. */
async function seedAttendance(
  prisma: (typeof import("../src/lib/db"))["prisma"],
  memberId: number,
  index: number,
  m: DemoMember,
) {
  const { addDays, dayStart, todayInKarachi } = await import("../src/lib/dates");
  if (await prisma.attendance.count({ where: { memberId } })) return;
  const today = todayInKarachi();
  const at = (daysAgo: number) =>
    new Date(dayStart(addDays(today, -daysAgo)).getTime() + (7 + index * 2) * 3_600_000 + ((daysAgo * 7) % 50) * 60_000);
  const rows: { memberId: number; checkedAt: Date; result: "Entered" | "Refused"; reason?: string }[] = [];
  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    // About two visits in three days, none after the membership ran out.
    if ((daysAgo + index) % 3 === 0 || -daysAgo > m.to) continue;
    rows.push({ memberId, checkedAt: at(daysAgo), result: "Entered" });
  }
  if (m.story === "expired") rows.push({ memberId, checkedAt: at(3), result: "Refused", reason: "Membership expired" });
  await prisma.attendance.createMany({ data: rows.filter((r) => r.checkedAt <= new Date()) });
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
