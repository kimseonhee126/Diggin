import Link from "next/link";
import { Search } from "lucide-react";
import { Panel, PanelTitle, Tag, TitleCard } from "@/components/kit";
import { label, moodsOf, type Title } from "@/lib/title";

export const EXAMPLES = ["반전이 있는 한국 스릴러", "가족과 함께 볼 따뜻한 애니메이션", "실화 바탕 스포츠 다큐", "혼자 보기 좋은 무서운 영화"];

// 찾기 화면. 검색은 GET 폼(?q=)이라 자바스크립트 없이도 동작하고, 주소로 검색 결과를 공유할 수 있다.
export function SearchView({ q, results, error }: { q: string; results: { title: Title; similarity: number }[]; error: boolean }) {
  return (
    <>
      <div className="flex flex-col gap-2 pb-2">
        <h1 className="text-[32px] font-bold leading-[42px]">어떤 작품을 찾고 있나요?</h1>
        <p className="text-[15px] text-muted-foreground">장르나 제목 대신, 보고 싶은 분위기를 문장으로 적어 보세요</p>
      </div>

      <form action="/search" role="search" className="flex h-16 items-center gap-3 rounded-[20px] border-2 border-primary bg-card px-5 focus-within:ring-4 focus-within:ring-primary/20">
        <Search className="size-[22px] shrink-0 text-subtle" aria-hidden />
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={200}
          aria-label="보고 싶은 분위기"
          placeholder="예: 비 오는 날 보기 좋은 잔잔한 영화"
          className="h-full min-w-0 flex-1 bg-transparent text-[17px] font-bold outline-none placeholder:font-normal placeholder:text-subtle"
        />
      </form>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-subtle">이렇게 찾아보세요</span>
        {EXAMPLES.map((e) => (
          <Link key={e} href={`/search?q=${encodeURIComponent(e)}`} className="flex h-8 items-center rounded-full bg-card px-3 text-[13px] font-medium text-secondary-foreground hover:bg-primary-weak">
            {e}
          </Link>
        ))}
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-highlight-weak px-5 py-4 text-[15px] text-highlight">
          지금은 검색할 수 없어요. 임베딩 서버(Ollama)가 켜져 있는지 확인한 뒤 다시 시도해 주세요.
        </p>
      )}

      {q && !error && (
        <Panel>
          <PanelTitle title={`‘${q}’에 가까운 작품`} action={<span className="text-sm font-bold text-subtle">{results.length}편</span>} />
          {results.length ? (
            <div className="grid grid-cols-5 gap-4">
              {results.map(({ title }) => {
                const m = moodsOf(title)[0];
                return <TitleCard key={title.id} title={title} badge={m ? <Tag>{label(m)}</Tag> : undefined} />;
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-[15px] text-muted-foreground">가까운 작품을 찾지 못했어요. 다른 표현으로 적어 보세요</p>
          )}
        </Panel>
      )}
    </>
  );
}
