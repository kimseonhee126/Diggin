import { Suspense } from "react";
import Loading from "@/app/(user)/loading";
import { getCatalog } from "@/lib/catalog";
import { currentUser, ratingsOf } from "@/lib/users";
import { RateFlow } from "./rate-flow";

async function RatePage() {
  const [catalog, user] = await Promise.all([getCatalog(), currentUser()]);
  const ratings = await ratingsOf(user.id);
  // 아직 평가하지 않은 작품 중 많이 언급되는 순서로 20편
  const queue = catalog.popular.filter((t) => !ratings.has(t.id)).slice(0, 20);
  const recent = [...ratings].reverse().map(([id, rating]) => ({ title: catalog.byId.get(id)!, rating }));

  return (
    <>
      <div className="flex flex-col gap-2 pb-2">
        <h1 className="text-[32px] font-bold leading-[42px]">본 작품이라면 평가해 주세요</h1>
        <p className="text-[15px] text-muted-foreground">평가할수록 추천이 정확해져요. 안 본 작품은 건너뛰어도 돼요</p>
      </div>
      <RateFlow queue={queue} recent={recent} />
    </>
  );
}

// 세션을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <RatePage />
    </Suspense>
  );
}
