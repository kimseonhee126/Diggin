import { Suspense } from "react";
import Loading from "@/app/(user)/loading";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Initial, Panel, PanelTitle, ShareBar, Tag, TitleRow } from "@/components/kit";
import { getCatalog, label, moodsOf, tasteOf, topCounts, type Title } from "@/lib/catalog";
import { currentUser, ratingsOf } from "@/lib/users";
import { RatedGrid } from "./rated-grid";

// 아직 좋아요를 준 작품이 없을 때 빈 카드 대신 할 일을 알려준다
function EmptyHint() {
  return (
    <div className="flex flex-col items-start gap-3 pt-1">
      <p className="text-[15px] text-muted-foreground">좋아요 이상 준 작품이 생기면 여기에 보여요</p>
      <Button asChild variant="secondary">
        <Link href="/rate">작품 평가하러 가기</Link>
      </Button>
    </div>
  );
}

async function MePage() {
  const [catalog, user] = await Promise.all([getCatalog(), currentUser()]);
  const ratings = await ratingsOf(user.id);
  const taste = tasteOf(catalog, ratings);
  const rated = [...ratings].map(([id, rating]) => ({ title: catalog.byId.get(id)!, rating }));
  const count = (r: number) => rated.filter((x) => x.rating === r).length;
  const total = rated.length || 1;
  const disliked = rated.filter((x) => x.rating < 0).map((x) => x.title);
  const dislikedMoods = topCounts(disliked.flatMap(moodsOf), 3).filter((m) => !taste.moods.some((t) => t.item.id === m.item.id));
  const roleOf = (id: number) => {
    const t = taste.liked.find((x: Title) => x.directors.some((d) => d.id === id) || x.creators.some((d) => d.id === id));
    return t ? "감독, 제작" : "배우";
  };

  return (
    <>
      <div className="flex flex-col gap-2 pb-2">
        <h1 className="truncate text-[32px] font-bold leading-[42px]">{user.name}님의 취향이에요</h1>
        <p className="text-[15px] text-muted-foreground">지금까지 {rated.length}편을 평가했어요. 평가가 바뀌면 취향도 바로 바뀌어요</p>
      </div>

      <div className="grid grid-cols-[1fr_1fr_340px] gap-6">
        <Panel className="gap-[18px]">
          <PanelTitle title="평가한 작품" />
          <ShareBar label={`최고예요 ${count(2)}편`} share={Math.round((100 * count(2)) / total)} tone="highlight" />
          <ShareBar label={`좋아요 ${count(1)}편`} share={Math.round((100 * count(1)) / total)} />
          <ShareBar label={`별로예요 ${count(-1)}편`} share={Math.round((100 * count(-1)) / total)} tone="subtle" />
        </Panel>

        <Panel>
          <PanelTitle title="좋아하는 분위기와 장르" sub="좋아요 이상 준 작품에서 많이 나온 순서예요" />
          {taste.liked.length === 0 ? (
            <EmptyHint />
          ) : (
            <div className="flex flex-wrap gap-2">
              {[...taste.moods.slice(0, 4), ...taste.genres.slice(0, 3)].map((m) => (
                <Tag key={m.item.id} variant="selected">
                  {label(m.item)} {m.count}
                </Tag>
              ))}
            </div>
          )}
          {dislikedMoods.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-muted-foreground">덜 좋아하는 편이에요</p>
              <div className="flex flex-wrap gap-2">
                {dislikedMoods.map((m) => (
                  <Tag key={m.item.id}>{label(m.item)}</Tag>
                ))}
              </div>
            </div>
          )}
        </Panel>

        <Panel className="gap-2">
          <PanelTitle title="자주 본 배우와 감독" sub="좋아요 이상 준 작품 기준이에요" />
          {taste.people.length === 0 && <EmptyHint />}
          {taste.people.map((p) => (
            <TitleRow key={p.item.id} lead={<Initial name={label(p.item)} />} title={label(p.item)} sub={roleOf(p.item.id)} value={`${p.count}편`} />
          ))}
        </Panel>
      </div>

      <Panel>
        <RatedGrid rated={rated} />
      </Panel>
    </>
  );
}

// 세션을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <MePage />
    </Suspense>
  );
}
