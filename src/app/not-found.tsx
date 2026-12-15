import Link from "next/link";
import { Button } from "@/components/ui/button";

// 없는 주소이거나, 일반 유저가 관리자 화면에 들어왔을 때
export default function NotFound() {
  // 관리자 앱(5001)의 "/" 는 다시 /admin 으로 돌아오므로 사용자 앱 홈으로 보낸다
  const home = process.env.ADMIN_APP === "1" ? (process.env.USER_URL ?? "http://localhost:5000") : "/";
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-20">
      <div className="flex w-[420px] flex-col items-start gap-4 rounded-3xl bg-card p-10">
        <p className="text-[19px] font-bold text-primary">diggin</p>
        <h1 className="text-[26px] font-bold leading-9">찾는 화면이 없어요</h1>
        <p className="text-[15px] text-muted-foreground">주소가 바뀌었거나 볼 수 있는 권한이 없는 화면이에요. 홈에서 다시 시작해 보세요.</p>
        <Button asChild size="lg" className="mt-2 w-full">
          <Link href={home}>홈으로 가기</Link>
        </Button>
      </div>
    </main>
  );
}
