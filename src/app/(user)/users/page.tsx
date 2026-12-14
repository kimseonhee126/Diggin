import { Suspense } from "react";
import Loading from "@/app/(user)/loading";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Initial } from "@/components/kit";
import { actAs } from "@/app/actions";
import { currentUser, requireAdmin, virtualUsers } from "@/lib/users";

// 관리자 전용: 가상 유저의 취향으로 사용자 화면을 본다
async function UsersPage() {
  await requireAdmin();
  const [me, users] = await Promise.all([currentUser(), virtualUsers()]);
  const options = [{ id: 0, name: "내 계정", sub: "카카오로 로그인한 내 취향으로 봐요" }, ...users.map((u) => ({ id: u.id, name: u.name, sub: u.rated ? `평가 ${u.rated}편, ${u.persona ?? ""}` : "아직 평가가 없어요" }))];
  const selected = me.actingAs ? me.id : 0;

  return (
    <form action={actAs} className="mx-auto mt-6 flex w-[560px] flex-col gap-6 rounded-3xl bg-card p-10">
      <div>
        <h1 className="text-[26px] font-bold leading-9">누구의 취향으로 추천받을까요?</h1>
        <p className="text-[15px] text-muted-foreground">가상 유저를 골라 추천을 시험해 보세요</p>
      </div>
      {/* fieldset 은 기본 최소 너비가 내용 너비라, min-w-0 이 없으면 긴 설명이 카드 밖으로 밀려난다 */}
      <fieldset className="flex min-w-0 flex-col gap-1">
        <legend className="sr-only">보기 기준 유저</legend>
        {options.map((u) => (
          <label key={u.id} className="flex h-[72px] cursor-pointer items-center gap-4 rounded-2xl px-4 hover:bg-muted has-checked:bg-primary-weak has-focus-visible:ring-2 has-focus-visible:ring-ring">
            <input type="radio" name="uid" value={u.id} defaultChecked={u.id === selected} className="peer sr-only" />
            <Initial name={u.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold">{u.name}</p>
              <p className="truncate text-[13px] text-subtle">{u.sub}</p>
            </div>
            <Check className="invisible size-5 shrink-0 text-primary peer-checked:visible" />
          </label>
        ))}
      </fieldset>
      <Button size="lg" className="w-full">이 유저로 추천받기</Button>
    </form>
  );
}

// 세션을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <UsersPage />
    </Suspense>
  );
}
