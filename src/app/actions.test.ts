import { beforeEach, describe, expect, it, vi } from "vitest";

// DB, 로그인, 쿠키, 이동은 가짜로 바꾸고 서버 액션의 검증과 저장 호출만 본다
const { query, currentUser, signIn, jar, redirect, AuthError } = vi.hoisted(() => {
  class AuthError extends Error {}
  return {
    query: vi.fn<(sql: string, params?: unknown[]) => Promise<unknown[]>>(async () => []),
    currentUser: vi.fn(),
    signIn: vi.fn(),
    jar: { set: vi.fn(), delete: vi.fn() },
    redirect: vi.fn((to: string) => {
      throw new Error(`REDIRECT ${to}`);
    }),
    AuthError,
  };
});
vi.mock("@/lib/db", () => ({ query }));
vi.mock("@/lib/users", () => ({ currentUser }));
vi.mock("@/lib/validation-run", () => ({ runAllValidation: vi.fn(async () => []) }));
vi.mock("@/auth", () => ({ signIn, signOut: vi.fn() }));
vi.mock("next-auth", () => ({ AuthError }));
vi.mock("next/headers", () => ({ cookies: async () => jar }));
vi.mock("next/navigation", () => ({ redirect }));

import { actAs, adminLogin, finishOnboarding, rateTitle, runValidation, skipOnboarding } from "@/app/actions";
import { runAllValidation } from "@/lib/validation-run";

const sqlCalls = () => query.mock.calls.map(([sql, params]) => [String(sql).trim().split(/\s+/)[0], params]);
const asUser = (over = {}) => currentUser.mockResolvedValue({ id: 7, admin: false, actingAs: false, ...over });

beforeEach(() => {
  vi.clearAllMocks();
  asUser();
});

describe("rateTitle", () => {
  it("평가를 저장한다(이미 있으면 덮어쓴다)", async () => {
    await rateTitle(100, 2);
    expect(sqlCalls()).toEqual([["INSERT", [7, 100, 2]]]);
  });

  it("null 이면 평가를 지운다", async () => {
    await rateTitle(100, null);
    expect(sqlCalls()).toEqual([["DELETE", [7, 100]]]);
  });

  it("허용하지 않은 값(-1, 1, 2 외)은 저장하지 않는다", async () => {
    await rateTitle(100, 5);
    await rateTitle(100, 0);
    expect(query).not.toHaveBeenCalled();
  });

  it("작품 ID 가 정수가 아니면 막는다", async () => {
    await expect(rateTitle(1.5, 1)).rejects.toThrow("잘못된 작품");
    await expect(rateTitle(Number.NaN, 1)).rejects.toThrow("잘못된 작품");
    expect(query).not.toHaveBeenCalled();
  });

  it("일반 유저는 다른 유저의 평가를 바꿀 수 없다", async () => {
    await expect(rateTitle(100, 1, 99)).rejects.toThrow("다른 유저");
    expect(query).not.toHaveBeenCalled();
  });

  it("관리자는 가상 유저의 평가를 바꿀 수 있다", async () => {
    asUser({ admin: true });
    await rateTitle(100, -1, 99);
    expect(sqlCalls()).toEqual([["INSERT", [99, 100, -1]]]);
  });
});

describe("finishOnboarding", () => {
  it("고른 작품을 좋아요(1)로 저장하고, 완료 표시 후 홈으로 보낸다", async () => {
    await expect(finishOnboarding([100, 101, 1.5, Number.NaN, 100])).rejects.toThrow("REDIRECT /");
    const [ratings, done] = query.mock.calls;
    // 정수가 아닌 ID 는 버리고, 같은 작품은 한 번만 저장한다
    expect(String(ratings[0])).toContain("user_ratings");
    expect(ratings[1]).toEqual([7, [100, 101]]);
    expect(String(done[0])).toContain("onboarded_at");
  });

  it("이미 매긴 평가(예: 최고예요)는 좋아요로 덮어쓰지 않는다", async () => {
    await expect(finishOnboarding([100])).rejects.toThrow("REDIRECT /");
    expect(String(query.mock.calls[0][0])).toContain("DO NOTHING");
  });
});

describe("skipOnboarding", () => {
  it("완료 표시만 하고 홈으로 보낸다", async () => {
    await expect(skipOnboarding()).rejects.toThrow("REDIRECT /");
    expect(sqlCalls()).toEqual([["UPDATE", [7]]]);
  });
});

describe("actAs (관리자: 가상 유저로 보기)", () => {
  const form = (uid: string) => {
    const f = new FormData();
    f.set("uid", uid);
    return f;
  };

  it("일반 유저는 쿠키를 바꾸지 못하고 홈으로 간다", async () => {
    await expect(actAs(form("3"))).rejects.toThrow("REDIRECT /");
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("관리자가 유저를 고르면 쿠키에 저장한다", async () => {
    asUser({ admin: true });
    await expect(actAs(form("3"))).rejects.toThrow("REDIRECT /");
    expect(jar.set).toHaveBeenCalledWith("as", "3", expect.objectContaining({ httpOnly: true }));
  });

  it("관리자가 '내 계정'(0)을 고르면 쿠키를 지운다", async () => {
    asUser({ admin: true });
    await expect(actAs(form("0"))).rejects.toThrow("REDIRECT /");
    expect(jar.delete).toHaveBeenCalledWith("as");
  });
});

describe("adminLogin", () => {
  const form = () => {
    const f = new FormData();
    f.set("loginId", "admin");
    f.set("password", "pw");
    return f;
  };

  it("아이디나 비밀번호가 틀리면 화면에 보여줄 문장을 돌려준다", async () => {
    signIn.mockRejectedValueOnce(new AuthError("CredentialsSignin"));
    expect(await adminLogin(undefined, form())).toContain("맞지 않아요");
  });

  it("성공 시 이동(redirect) 같은 다른 예외는 그대로 던진다", async () => {
    signIn.mockRejectedValueOnce(new Error("NEXT_REDIRECT"));
    await expect(adminLogin(undefined, form())).rejects.toThrow("NEXT_REDIRECT");
    expect(signIn).toHaveBeenCalledWith("credentials", { loginId: "admin", password: "pw", redirectTo: "/admin" });
  });
});

describe("runValidation (관리자: 중간검증 실행)", () => {
  it("일반 유저는 실행할 수 없다", async () => {
    await expect(runValidation()).rejects.toThrow("REDIRECT /");
    expect(runAllValidation).not.toHaveBeenCalled();
  });

  it("관리자는 실행하고 중간검증 화면으로 돌아간다", async () => {
    asUser({ admin: true });
    await expect(runValidation()).rejects.toThrow("REDIRECT /admin/validation");
    expect(runAllValidation).toHaveBeenCalledTimes(1);
  });
});
