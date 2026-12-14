import { NextResponse, type NextRequest } from "next/server";

// 사용자 화면은 5000, 관리자 화면은 5001 로 나눈다. 같은 코드를 두 번 띄우고 ADMIN_APP 으로 구분한다.
// (쿠키는 포트를 가리지 않아서 로그인 세션은 두 포트가 함께 쓴다)
const IS_ADMIN_APP = process.env.ADMIN_APP === "1";
const ADMIN_URL = process.env.ADMIN_URL ?? "http://localhost:5001";
const USER_URL = process.env.USER_URL ?? "http://localhost:5000";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const shared = pathname === "/login" || pathname.startsWith("/api/");

  // 관리자 앱에서 가상 유저 고르기(/users)는 사용자 앱으로 보낸다. 아래 규칙보다 먼저 봐야 한다.
  if (IS_ADMIN_APP && pathname === "/users") return NextResponse.redirect(new URL(pathname, USER_URL));
  if (IS_ADMIN_APP && !isAdminPath && !shared) return NextResponse.redirect(new URL(`/admin`, ADMIN_URL));
  if (!IS_ADMIN_APP && isAdminPath) return NextResponse.redirect(new URL(pathname + search, ADMIN_URL));
  return NextResponse.next();
}

export const config = {
  // 정적 파일과 이미지는 건너뛴다
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|webp)$).*)"],
};
