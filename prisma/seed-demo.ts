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
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
