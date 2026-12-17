import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

async function main() {
  const { seedFirstAdmin } = await import("../src/lib/seed");
  const { prisma } = await import("../src/lib/db");
  try {
    const result = await seedFirstAdmin({
      ADMIN_EMAIL: process.env.ADMIN_EMAIL,
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
    });
    console.log(result.created ? "First Admin created." : `Nothing to do: ${result.reason}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
