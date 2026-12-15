import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Kakao from "next-auth/providers/kakao";
import { query } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

// 카카오 키는 AUTH_KAKAO_ID, AUTH_KAKAO_SECRET 환경 변수에서 자동으로 읽는다.
// ponytail: 세션은 암호화된 쿠키(JWT)에만 둔다. 세션 테이블은 만들지 않는다.
export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Kakao,
    // 관리자 전용 아이디/비밀번호 로그인. 계정은 seed 가 만든다.
    // ponytail: 로그인 시도 횟수 제한이 없다. 외부에 배포하기 전에 IP 별 제한을 붙인다.
    Credentials({
      credentials: { loginId: {}, password: {} },
      async authorize(c) {
        const loginId = String(c.loginId ?? "");
        const password = String(c.password ?? "");
        if (!loginId || !password) return null;
        const [u] = await query<{ id: number; name: string; password_hash: string | null }>(
          "SELECT id, name, password_hash FROM users WHERE login_id = $1",
          [loginId],
        );
        if (!u?.password_hash || !verifyPassword(password, u.password_hash)) return null;
        return { id: String(u.id), name: u.name };
      },
    }),
  ],
  pages: { signIn: "/login" },
  callbacks: {
    // 로그인이 끝난 순간(account 가 있을 때)만 실행된다. 우리 DB 의 유저 ID 를 토큰에 넣는다.
    async jwt({ token, account, user }) {
      if (account?.provider === "kakao") {
        const [row] = await query<{ id: number }>(
          `INSERT INTO users (name, kakao_id, profile_image_url) VALUES ($1, $2, $3)
           ON CONFLICT (kakao_id) DO UPDATE SET name = EXCLUDED.name, profile_image_url = EXCLUDED.profile_image_url
           RETURNING id`,
          [user.name ?? "카카오 사용자", account.providerAccountId, user.image ?? null],
        );
        token.uid = row.id;
      } else if (account?.provider === "credentials") {
        token.uid = Number(user.id);
      }
      return token;
    },
    session({ session, token }) {
      return { ...session, uid: token.uid as number };
    },
  },
});
