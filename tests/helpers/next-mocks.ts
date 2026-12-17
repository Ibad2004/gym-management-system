/** Stand-ins for the request cookie jar and redirect(); wired up in tests/setup.ts. */
export const cookieJar = new Map<string, string>();

export class RedirectError extends Error {
  constructor(public readonly url: string) {
    super(`REDIRECT ${url}`);
  }
}

/** Runs fn and returns the redirect target it ended with, or null if it returned normally. */
export async function redirectOf(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (e) {
    if (e instanceof RedirectError) return e.url;
    throw e;
  }
}
