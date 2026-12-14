import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

// proxy.ts 는 불러올 때 ADMIN_APP 을 읽으므로, 환경을 바꾼 뒤 새로 불러온다
async function load(adminApp: boolean) {
  vi.resetModules();
  vi.stubEnv("ADMIN_APP", adminApp ? "1" : "");
  return (await import("@/proxy")).proxy;
}
const go = (proxy: (r: NextRequest) => Response, url: string) => proxy(new NextRequest(url)).headers.get("location");

afterEach(() => vi.unstubAllEnvs());

describe("proxy: 사용자 앱(5000)", () => {
  it("관리자 주소는 5001 로 보낸다(경로와 검색어 유지)", async () => {
    const proxy = await load(false);
    expect(go(proxy, "http://localhost:5000/admin/titles?q=시그널")).toBe("http://localhost:5001/admin/titles?q=%EC%8B%9C%EA%B7%B8%EB%84%90");
  });

  it("사용자 화면과 로그인은 그대로 둔다", async () => {
    const proxy = await load(false);
    for (const p of ["/", "/me", "/rate", "/login", "/api/auth/session", "/administrator"]) expect(go(proxy, `http://localhost:5000${p}`)).toBeNull();
  });
});

describe("proxy: 관리자 앱(5001)", () => {
  it("사용자 화면은 관리자 첫 화면으로 보낸다", async () => {
    const proxy = await load(true);
    expect(go(proxy, "http://localhost:5001/")).toBe("http://localhost:5001/admin");
    expect(go(proxy, "http://localhost:5001/me")).toBe("http://localhost:5001/admin");
  });

  it("가상 유저 고르기(/users)는 사용자 앱으로 보낸다", async () => {
    const proxy = await load(true);
    expect(go(proxy, "http://localhost:5001/users")).toBe("http://localhost:5000/users");
  });

  it("관리자 화면, 로그인, 인증 API 는 그대로 둔다", async () => {
    const proxy = await load(true);
    for (const p of ["/admin", "/admin/users", "/login", "/api/auth/callback/credentials"]) expect(go(proxy, `http://localhost:5001${p}`)).toBeNull();
  });
});
