import { createHash, randomBytes, randomInt } from "node:crypto";

/** A random 32-byte token, URL-safe. Only its hash is ever stored. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

// No look-alike characters (0/O, 1/l/I) so the password can be read out loud.
const OTP_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";

/** A one-time password shown once to the person creating the account. */
export function generateOneTimePassword(length = 12): string {
  let out = "";
  for (let i = 0; i < length; i++) out += OTP_ALPHABET[randomInt(OTP_ALPHABET.length)];
  return out;
}
