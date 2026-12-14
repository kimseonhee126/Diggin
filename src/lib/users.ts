import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { query } from "@/lib/db";
import type { Rating } from "@/lib/title";

export type User = { id: number; name: string; persona: string | null; profile_image_url: string | null; onboarded_at: string | null; role: "USER" | "ADMIN" };
const COLUMNS = "id, name, persona, profile_image_url, onboarded_at, role";

// 세션은 요청마다 다르므로 미리 그려두지(prerender) 않도록 connection() 으로 요청 시점까지 기다린 뒤,
// 세션 속 유저 ID 로 DB 에서 유저를 읽는다. 권한(role)은 항상 DB 기준이다.
async function sessionUser() {
  await connection();
  const s = (await auth()) as { uid?: number } | null;
  if (!s?.uid) return null;
  const [me] = await query<User>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [s.uid]);
  return me ?? null; // DB 를 초기화해서 유저가 사라진 경우 null
}

export async function requireAdmin() {
  const me = await sessionUser();
  if (!me) redirect("/login"); // 로그인 전이면 로그인 화면으로
  if (me.role !== "ADMIN") notFound(); // 일반 유저에게는 없는 페이지처럼 보인다
}

// 로그인한 유저. 관리자는 "as" 쿠키로 가상 유저 화면을 대신 볼 수 있다.
export async function currentUser() {
  const me = await sessionUser();
  if (!me) redirect("/login");
  const admin = me.role === "ADMIN";
  const as = admin ? Number((await cookies()).get("as")?.value) || 0 : 0;
  const [other] = as ? await query<User>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [as]) : [];
  const user = other ?? me;
  return { ...user, admin, actingAs: user.id !== me.id };
}

export async function ratingsOf(userId: number) {
  const rows = await query<{ title_id: number; rating: Rating }>("SELECT title_id, rating FROM user_ratings WHERE user_id = $1 ORDER BY rated_at", [userId]);
  return new Map(rows.map((r) => [r.title_id, r.rating]));
}

export async function virtualUsers() {
  return query<User & { rated: number }>(
    `SELECT u.id, u.name, u.persona, u.profile_image_url, u.onboarded_at, u.role, count(r.title_id)::int AS rated
     FROM users u LEFT JOIN user_ratings r ON r.user_id = u.id
     WHERE u.role = 'USER' AND u.kakao_id IS NULL AND u.login_id IS NULL GROUP BY u.id ORDER BY u.id`,
  );
}
