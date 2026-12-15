import { randomBytes, scryptSync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { verifyPassword } from "@/lib/password";

// scripts/seed.mjs 의 hashPassword 와 같은 방식으로 만든다(형식이 어긋나면 관리자 로그인이 막힌다)
const hash = (pw: string) => {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString("hex")}`;
};

describe("verifyPassword", () => {
  const stored = hash("correct horse");

  it("seed 가 만든 해시와 같은 비밀번호면 통과한다", () => {
    expect(verifyPassword("correct horse", stored)).toBe(true);
  });

  it("다른 비밀번호는 막는다", () => {
    expect(verifyPassword("wrong", stored)).toBe(false);
    expect(verifyPassword("", stored)).toBe(false);
  });

  it("형식이 깨진 해시는 예외 없이 막는다", () => {
    for (const bad of ["", "plain", "bcrypt$a$b", "scrypt$$", "scrypt$salt$"]) expect(verifyPassword("x", bad)).toBe(false);
  });
});
