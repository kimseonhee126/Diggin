"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { query } from "@/lib/db";
import { currentUser } from "@/lib/users";
import { runAllValidation } from "@/lib/validation-run";

const RATINGS = [-1, 1, 2];
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is number => Number.isSafeInteger(x)) : []);

export async function login() {
  await signIn("kakao", { redirectTo: "/" });
}

// 관리자 아이디/비밀번호 로그인. 성공하면 signIn 이 /admin 으로 보내고, 실패하면 화면에 보여줄 문장을 돌려준다.
export async function adminLogin(_prev: string | undefined, form: FormData) {
  try {
    await signIn("credentials", { loginId: form.get("loginId"), password: form.get("password"), redirectTo: "/admin" });
  } catch (e) {
    if (e instanceof AuthError) return "아이디나 비밀번호가 맞지 않아요. 다시 확인해 주세요";
    throw e; // 성공 시의 이동(redirect)은 그대로 던진다
  }
}

export async function logout() {
  (await cookies()).delete("as");
  await signOut({ redirectTo: "/login" });
}

// 관리자 전용: 가상 유저로 화면 보기. uid 가 비어 있으면 내 계정으로 돌아온다.
export async function actAs(form: FormData) {
  const me = await currentUser();
  if (!me.admin) redirect("/");
  const uid = Number(form.get("uid"));
  const jar = await cookies();
  if (uid) jar.set("as", String(uid), { path: "/", httpOnly: true, sameSite: "lax" });
  else jar.delete("as");
  redirect("/");
}

// rating 이 null 이면 평가를 지운다. userId 는 관리자가 가상 유저 평가를 고칠 때만 쓴다.
export async function rateTitle(titleId: number, rating: number | null, userId?: number) {
  const me = await currentUser();
  if (userId !== undefined && userId !== me.id && !me.admin) throw new Error("다른 유저의 평가는 바꿀 수 없어요");
  const uid = userId ?? me.id;
  if (!Number.isSafeInteger(titleId)) throw new Error("잘못된 작품이에요");
  if (rating === null) {
    await query("DELETE FROM user_ratings WHERE user_id = $1 AND title_id = $2", [uid, titleId]);
  } else if (RATINGS.includes(rating)) {
    await query(
      `INSERT INTO user_ratings (user_id, title_id, rating) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, title_id) DO UPDATE SET rating = EXCLUDED.rating, rated_at = now()`,
      [uid, titleId, rating],
    );
  }
}

// "나중에 할게요": 시작 화면을 다시 띄우지 않도록 표시만 하고 홈으로
export async function skipOnboarding() {
  const me = await currentUser();
  await query("UPDATE users SET onboarded_at = coalesce(onboarded_at, now()) WHERE id = $1", [me.id]);
  redirect("/");
}

// 취향 시작하기 완료: 장르별로 고른 작품을 좋아요(1)로 저장하고 홈으로 보낸다.
// 이미 매긴 평가(예: 최고예요)는 덮어쓰지 않는다.
export async function finishOnboarding(titleIds: number[]) {
  const me = await currentUser();
  await query(
    "INSERT INTO user_ratings (user_id, title_id, rating) SELECT $1, unnest($2::bigint[]), 1 ON CONFLICT (user_id, title_id) DO NOTHING",
    [me.id, [...new Set(ids(titleIds))]],
  );
  await query("UPDATE users SET onboarded_at = now() WHERE id = $1", [me.id]);
  redirect("/");
}

// 관리자: 중간검증 실행(두 방식으로 추천을 만들어 맞힌 비율을 재고 저장)
export async function runValidation() {
  const me = await currentUser();
  if (!me.admin) redirect("/");
  await runAllValidation();
  redirect("/admin/validation");
}
