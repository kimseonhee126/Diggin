import { Suspense } from "react";
import Loading from "@/app/admin/loading";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { requireAdmin } from "@/lib/users";
import { AdminHead, Panel, PanelTitle } from "@/components/kit";
import { getCatalog, nameOf, type Title } from "@/lib/catalog";
import { nearestToTitle } from "@/lib/embedding";

function Ranked({ title, list, both }: { title: string; list: Title[]; both: Set<number> }) {
  return (
    <Panel className="gap-1">
      <PanelTitle title={title} />
      <ol>
        {list.map((t, i) => {
          const hit = both.has(t.id);
          return (
            <li key={t.id} className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] ${hit ? "bg-primary-weak text-primary-strong" : ""}`}>
              <span className="w-5 shrink-0 text-right text-sm text-subtle">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-bold">{nameOf(t)}</span>
              <span className="w-10 shrink-0 text-right text-[13px] font-bold">{hit ? "둘 다" : ""}</span>
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

async function RecommendationsPage({ searchParams }: PageProps<"/admin/recommendations">) {
  await requireAdmin();
  const [sp, catalog] = await Promise.all([searchParams, getCatalog()]);
  const q = (typeof sp.q === "string" ? sp.q : "시그널").trim();
  const base = catalog.titles.find((t) => t.title_ko === q) ?? catalog.titles.find((t) => nameOf(t).includes(q)) ?? catalog.popular[0];

  // diggin: 기준 작품과 임베딩(코사인 유사도)이 가까운 10편
  const ours = await nearestToTitle(catalog, base.id, 10);
  const netflix = base.similar_ids.map((id) => catalog.byId.get(id)).filter((t) => !!t).slice(0, 10);
  const both = new Set(ours.filter((t) => netflix.some((n) => n.id === t.id)).map((t) => t.id));

  return (
    <>
      <AdminHead title="추천 점검" sub="diggin 추천 10편과 넷플릭스가 꼽은 비슷한 작품 10편을 비교해요" />

      <div className="grid grid-cols-[340px_1fr] gap-4">
        <Panel className="gap-3">
          <p className="text-sm font-medium text-muted-foreground">기준 작품</p>
          <form className="relative">
            <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle" />
            <Input name="q" defaultValue={nameOf(base)} aria-label="기준 작품 찾기" className="h-12 rounded-xl border-0 bg-muted pl-11 text-[15px] font-bold" />
          </form>
        </Panel>
        <Panel className="gap-3">
          <p className="text-sm font-medium text-muted-foreground">둘 다 고른 작품</p>
          <p className="flex items-baseline gap-2">
            <span className="text-[32px] font-bold">{both.size}편</span>
            <span className="text-[13px] text-subtle">{netflix.length}편 중</span>
          </p>
          <Progress value={(100 * both.size) / (netflix.length || 1)} className="h-2" />
        </Panel>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Ranked title="diggin 추천 (임베딩)" list={ours} both={both} />
        <Ranked title="넷플릭스가 꼽은 비슷한 작품" list={netflix} both={both} />
      </div>
    </>
  );
}

// URL 값(params, searchParams)을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page(props: PageProps<"/admin/recommendations">) {
  return (
    <Suspense fallback={<Loading />}>
      <RecommendationsPage {...props} />
    </Suspense>
  );
}
