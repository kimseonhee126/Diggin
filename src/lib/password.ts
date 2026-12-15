import { scryptSync, timingSafeEqual } from "node:crypto";

// scripts/seed.mjs 의 hashPassword 와 같은 형식(scrypt$솔트$해시)
export function verifyPassword(password: string, stored: string) {
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  if (expected.length === 0) return false;
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}
