import { config } from "dotenv";
import { afterAll, beforeEach, vi } from "vitest";
import { cookieJar } from "./helpers/next-mocks";

config({ path: ".env.local", quiet: true });

vi.mock("next/headers", async () => {
  const { cookieJar } = await import("./helpers/next-mocks");
  return {
    cookies: async () => ({
      get: (name: string) =>
        cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined,
      set: (name: string, value: string) => void cookieJar.set(name, value),
      delete: (name: string) => void cookieJar.delete(name),
    }),
  };
});

vi.mock("next/navigation", async () => {
  const { RedirectError } = await import("./helpers/next-mocks");
  return {
    redirect: (url: string) => {
      throw new RedirectError(url);
    },
  };
});

vi.mock("next/cache", () => ({ revalidatePath: () => undefined }));

const { prisma } = await import("@/lib/db");
const { testOutbox } = await import("@/lib/mail");

beforeEach(async () => {
  await prisma.$executeRawUnsafe(
    "TRUNCATE users, sessions, password_tokens, role_changes, plans, members, memberships, payments, attendance RESTART IDENTITY CASCADE",
  );
  testOutbox.length = 0;
  cookieJar.clear();
});

afterAll(async () => {
  await prisma.$disconnect();
});
