import { login } from "@/app/actions";
import { AdminLoginForm } from "./admin-form";

// 카카오 로그인 버튼 디자인 가이드: 배경 #FEE500, 글자와 심볼 #000000 85%, 모서리 12px
export default function LoginPage() {
  // 관리자 앱(5001)에서는 관리자 로그인만 보여준다
  if (process.env.ADMIN_APP === "1") {
    return (
      <main className="flex flex-1 items-center justify-center px-4 py-20">
        <div className="flex w-[420px] flex-col gap-6 rounded-3xl bg-card p-10">
          <div className="flex items-center gap-2">
            <p className="text-[26px] font-bold text-primary">diggin</p>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-secondary-foreground">관리자</span>
          </div>
          <AdminLoginForm />
        </div>
      </main>
    );
  }
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-20">
      <div className="flex w-[420px] flex-col gap-8 rounded-3xl bg-card p-10">
        <div className="flex flex-col gap-3">
          <p className="text-[26px] font-bold text-primary">diggin</p>
          <h1 className="text-[26px] font-bold leading-9">넷플릭스에서 내 취향에 맞는 작품을 찾아 드려요</h1>
          <p className="text-[15px] text-muted-foreground">본 작품 몇 편만 평가하면 바로 추천을 시작해요</p>
        </div>
        <form action={login}>
          <button className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FEE500] text-base font-bold text-black/85 hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring">
            <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
              <path fill="currentColor" d="M12 3C6.48 3 2 6.5 2 10.82c0 2.8 1.88 5.25 4.7 6.63l-.95 3.48c-.08.3.26.54.52.37l4.15-2.75c.52.06 1.05.1 1.58.1 5.52 0 10-3.5 10-7.83S17.52 3 12 3Z" />
            </svg>
            카카오 로그인
          </button>
        </form>
      </div>
    </main>
  );
}
