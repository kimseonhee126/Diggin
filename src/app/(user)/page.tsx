import { Suspense } from "react";
import Loading from "@/app/(user)/loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, PanelTitle, Poster, ShareBar, Tag } from "@/components/kit";
import { RatingSegment } from "@/components/interactive";
import { detailMetaOf, getCatalog, label, MIN_RECOMMENDATIONS, nameOf, synopsisOf, tasteOf, toCard } from "@/lib/catalog";
import { recommendDiverse } from "@/lib/embedding";
import { HomeGrid } from "./home-grid";
import { currentUser, ratingsOf } from "@/lib/users";

async function Home() {
  const [catalog, user] = await Promise.all([getCatalog(), currentUser()]);
  const ratings = await ratingsOf(user.id);
  // 처음 로그인한 유저는 취향 시작하기부터
  if (ratings.size === 0 && !user.onboarded_at) redirect("/start");
  // 맨 위 대표 1편 + 아래 목록 최소 100편. a(좋아한 작품마다 찾은 임베딩 유사도) 0.6 + c(넷플릭스 비슷한 작품) 0.4 로 섞고, 상위 300편은 다양성(MMR) 순서로 정렬한다
  const picks = await recommendDiverse(catalog, ratings, MIN_RECOMMENDATIONS + 1);

  if (picks.length === 0) {
    return (
      <Panel className="items-start py-12">
        <PanelTitle title={`${user.name}님의 취향을 아직 몰라요`} sub="본 작품 몇 편만 알려주면 바로 추천을 만들어요" />
        <Button asChild size="lg">
          <Link href="/start">취향 시작하기</Link>
        </Button>
      </Panel>
    );
  }

  const [top, ...rest] = picks;
  const taste = tasteOf(catalog, ratings);
  const liked = taste.liked.length;

  return (
    <>
      <div className="flex flex-col gap-2 pb-2">
        <h1 className="truncate text-[32px] font-bold leading-[42px]">{user.name}님이 좋아할 만한 작품을 골랐어요</h1>
        <p className="text-[15px] text-muted-foreground">좋아요 이상 준 {liked}편을 바탕으로 추천해요</p>
      </div>

      <div className="grid grid-cols-[1fr_340px] gap-6">
        <Panel className="flex-row gap-8">
          <Poster title={top.title} className="w-[220px]" sizes="220px" />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <Tag variant="highlight">취향과 {top.match}% 맞아요</Tag>
            <h2 className="truncate text-[26px] font-bold leading-9">{nameOf(top.title)}</h2>
            <p className="truncate text-[13px] text-subtle">{detailMetaOf(top.title)}</p>
            <p className="line-clamp-2 h-[46px] text-[15px] leading-[23px] text-secondary-foreground">{synopsisOf(top.title)}</p>
            <p className="flex h-12 items-center gap-2.5 rounded-xl bg-muted px-3.5 text-[15px]">
              <Check className="size-5 shrink-0 text-primary" />
              <span className="truncate">좋아한 {top.because.slice(0, 2).map(nameOf).join(", ")} 같은 작품을 좋아했다면 잘 맞아요</span>
            </p>
            <div className="mt-auto flex items-center gap-3">
              <Button asChild className="w-[104px]">
                <Link href={`/titles/${top.title.id}`}>자세히 보기</Link>
              </Button>
              <RatingSegment titleId={top.title.id} refreshOnSave />
            </div>
          </div>
        </Panel>

        <Panel className="gap-[18px]">
          <PanelTitle title="내 취향은 이래요" sub="평가가 많아질수록 더 정확해져요" />
          {taste.moods.slice(0, 4).map((m) => (
            <ShareBar key={m.item.id} label={label(m.item)} share={m.share} />
          ))}
        </Panel>
      </div>

      {/* 100편 이상을 브라우저로 보내므로 카드에 필요한 값만 남긴다 */}
      <HomeGrid picks={rest.map((p) => ({ title: toCard(p.title), match: p.match, source: p.source }))} />
    </>
  );
}

// 세션을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}
