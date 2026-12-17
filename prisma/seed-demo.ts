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
   *  "ending": membership ends in 5 days; "plain": paid in full. */
  story: "dues" | "reversed" | "ending" | "plain";
};

const MEMBERS: DemoMember[] = [
  { name: "Hamza Malik", phone: "03001112233", email: "hamza.member@example.com", paid: 1000, story: "dues" },
  { name: "Ayesha Noor", phone: "03212223344", email: "ayesha.member@example.com", paid: 2500, story: "reversed" },
  { name: "Usman Shah", phone: "03333334455", email: "usman.member@example.com", paid: 3000, story: "ending" },
  // No email: the front desk gives this member a new one-time password when needed.
  { name: "Fatima Zahra", phone: "03454445566", paid: 3000, story: "plain" },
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
  for (const m of MEMBERS) {
    if (await prisma.user.findUnique({ where: { phone: m.phone } })) {
      console.log(`Member ${m.name} already exists.`);
      continue;
    }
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
    if (m.story === "ending") {
      const today = todayInKarachi();
      await prisma.membership.updateMany({
        where: { memberId: r.memberId },
        data: { startDate: toDbDate(addDays(today, 5 - (monthly.durationDays - 1))), endDate: toDbDate(addDays(today, 5)) },
      });
    }
    // Shown once, like the Register member screen does.
    console.log(`Member ${m.name} created (${r.memberCode}, ${m.story}). One-time password: ${r.oneTimePassword}`);
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
