import { Suspense } from "react";
import Loading from "@/app/(user)/loading";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft } from "lucide-react";
import { Panel, PanelTitle, Poster, Tag, TitleCard } from "@/components/kit";
import { RatingSegment } from "@/components/interactive";
import { detailMetaOf, getCatalog, label, moodsOf, nameOf, synopsisOf, tasteOf } from "@/lib/catalog";
import { recommendWithEmbeddings } from "@/lib/embedding";
import { currentUser, ratingsOf } from "@/lib/users";

async function TitlePage({ params }: PageProps<"/titles/[id]">) {
  const [{ id }, catalog, user] = await Promise.all([params, getCatalog(), currentUser()]);
  const title = catalog.byId.get(Number(id));
  if (!title) notFound();

  const ratings = await ratingsOf(user.id);
  const picks = await recommendWithEmbeddings(catalog, ratings);
  const matchOf = new Map(picks.map((p) => [p.title.id, p.match]));
  const pick = picks.find((p) => p.title.id === title.id);
  const taste = tasteOf(catalog, ratings);
  const likedMoods = new Set(taste.moods.map((m) => m.item.id));
  const likedGenres = new Set(taste.genres.map((g) => g.item.id));
  const people = [...title.cast, ...title.creators].slice(0, 5);

  const reasons = [
    { label: "좋아하는 분위기", value: moodsOf(title).filter((m) => likedMoods.has(m.id)).map(label) },
    { label: "자주 본 장르", value: title.genres.filter((g) => likedGenres.has(g.id)).map(label) },
    { label: "좋아한 작품과 닮았어요", value: (pick?.because ?? []).map(nameOf) },
  ];
  const similars = title.similar_ids.map((s) => catalog.byId.get(s)).filter((t) => !!t).slice(0, 5);

  return (
    <>
      <Link href="/" className="flex w-fit items-center gap-1 text-[15px] text-secondary-foreground hover:text-foreground">
        <ChevronLeft className="size-[18px]" />
        추천 목록으로
      </Link>

      <Panel className="flex-row gap-10">
        <Poster title={title} className="w-[280px]" sizes="280px" />
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="h-8">{pick && <Tag variant="highlight">취향과 {pick.match}% 맞아요</Tag>}</div>
          <h1 className="truncate text-[32px] font-bold leading-[42px]">{nameOf(title)}</h1>
          <p className="truncate text-[13px] text-subtle">
            {title.title_en}, {detailMetaOf(title)}
          </p>
          <p className="line-clamp-3 text-[15px] leading-[23px] text-secondary-foreground">{synopsisOf(title)}</p>
          <div className="flex h-8 gap-1.5 overflow-hidden">
            {title.genres.slice(0, 4).map((g) => (
              <Tag key={g.id}>{label(g)}</Tag>
            ))}
          </div>
          <div className="pt-2">
            <p className="text-[13px] text-subtle">출연</p>
            <p className="truncate text-[15px]">{people.length ? people.map(label).join(", ") : "출연 정보가 없어요"}</p>
          </div>
          <div className="mt-auto flex flex-col gap-2.5">
            <p className="text-[15px] font-bold">이 작품 어땠어요?</p>
            <RatingSegment initial={ratings.get(title.id)} titleId={title.id} />
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelTitle title="이런 점이 잘 맞아요" />
        <div className="grid grid-cols-3 gap-4">
          {reasons.map((r) => (
            <div key={r.label} className="flex h-[72px] items-center gap-3 rounded-2xl bg-muted px-4">
              <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-weak">
                <Check className="size-4 text-primary" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] text-subtle">{r.label}</p>
                <p className="truncate text-[15px] font-bold">{r.value.length ? r.value.slice(0, 3).join(", ") : "아직 겹치는 게 없어요"}</p>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      {similars.length > 0 && (
        <Panel>
          <PanelTitle title="비슷한 작품" />
          <div className="grid grid-cols-5 gap-4">
            {similars.map((t) => (
              <TitleCard key={t.id} title={t} match={matchOf.get(t.id)} />
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

// URL 값(params, searchParams)을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page(props: PageProps<"/titles/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <TitlePage {...props} />
    </Suspense>
  );
}
