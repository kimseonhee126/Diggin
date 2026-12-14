"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Poster } from "@/components/kit";
import { finishOnboarding } from "@/app/actions";
import { metaOf, nameOf, type Title } from "@/lib/title";

const NEED = 5;
const PAGE_SIZE = 10;
type Group = { key: string; label: string; titles: Title[] };

// 장르 탭을 오가며 본 작품을 누르면 좋아요로 고른다. 고른 목록은 탭을 바꿔도 유지된다.
export function StartFlow({ groups }: { groups: Group[] }) {
  const [active, setActive] = useState(groups[0]?.key);
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [saving, startSaving] = useTransition();
  const group = groups.find((g) => g.key === active) ?? groups[0];
  const left = Math.max(0, NEED - picked.size);
  const pages = Math.ceil((group?.titles.length ?? 0) / PAGE_SIZE);
  const shown = group?.titles.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE) ?? [];

  // 기존 Set 을 고치지 않고 새 Set 을 만든다(개발 모드에서 두 번 실행돼도 결과가 같게)
  const toggle = (id: number) =>
    setPicked((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="flex w-[1120px] flex-col gap-7 rounded-3xl bg-card p-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-[26px] font-bold leading-9">본 작품 중에 좋았던 걸 골라 주세요</h1>
        <p className="text-[15px] text-muted-foreground">장르를 오가며 {NEED}편 이상 고르면 첫 추천을 만들어요. 안 본 작품은 넘어가도 돼요.</p>
      </div>

      <div role="tablist" aria-label="장르" className="flex flex-wrap gap-2">
        {groups.map((g) => {
          const on = g.key === group?.key;
          return (
            <button
              key={g.key}
              role="tab"
              id={`tab-${g.key}`}
              aria-selected={on}
              aria-controls="genre-panel"
              onClick={() => {
                setActive(g.key);
                setPage(0); // 장르를 바꾸면 1쪽부터
              }}
              className={cn(
                "h-10 shrink-0 rounded-full px-4 text-[15px] whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                on ? "bg-foreground font-bold text-card" : "bg-muted text-secondary-foreground hover:bg-primary-weak",
              )}
            >
              {g.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="genre-panel" aria-labelledby={`tab-${group?.key}`} className="grid grid-cols-5 gap-4">
        {shown.map((t) => {
          const on = picked.has(t.id);
          return (
            <button
              key={t.id}
              aria-label={nameOf(t)}
              aria-pressed={on}
              onClick={() => toggle(t.id)}
              className="group flex min-w-0 flex-col gap-1.5 rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:outline-none"
            >
              <div className="relative w-full">
                {/* 선택하면 진한 테두리, 고르기 전 마우스를 올리면 옅은 테두리. ring 은 카드 크기를 바꾸지 않는다 */}
                <Poster title={t} className={cn("transition-shadow", on ? "ring-4 ring-primary" : "group-hover:ring-2 group-hover:ring-primary/40")} />
                {/* 선택 표시는 포스터 위에 겹쳐서 카드 크기가 바뀌지 않게 한다 */}
                <span
                  className={cn(
                    "absolute top-2 right-2 grid size-8 place-items-center rounded-full transition-colors",
                    on ? "bg-primary text-primary-foreground" : "bg-black/30 text-white/80 group-hover:bg-primary/70 group-hover:text-white",
                  )}
                >
                  <Check className="size-5" aria-hidden />
                </span>
              </div>
              <span className="mt-1 truncate text-[15px] font-bold">{nameOf(t)}</span>
              <span className="truncate text-[13px] text-subtle">{metaOf(t)}</span>
            </button>
          );
        })}
        {/* 마지막 쪽에 10편보다 적으면 빈 자리를 채워 그리드 높이(와 쪽 번호 위치)를 고정한다 */}
        {pages > 1 &&
          Array.from({ length: PAGE_SIZE - shown.length }, (_, k) => (
            <div key={`empty-${k}`} data-slot="empty-card" aria-hidden className="invisible flex flex-col gap-1.5">
              <div className="aspect-[2/3] w-full" />
              <span className="mt-1 text-[15px]">&nbsp;</span>
              <span className="text-[13px]">&nbsp;</span>
            </div>
          ))}
      </div>

      {pages > 1 && (
        <nav aria-label="쪽" className="flex justify-center gap-1">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              aria-label={`${i + 1}쪽`}
              aria-current={i === page ? "page" : undefined}
              onClick={() => setPage(i)}
              className={cn(
                "size-10 rounded-full text-[15px] tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                i === page ? "bg-foreground font-bold text-card" : "text-secondary-foreground hover:bg-primary-weak",
              )}
            >
              {i + 1}
            </button>
          ))}
        </nav>
      )}

      {/* 작품이 많아 스크롤이 길어도 고른 수와 버튼은 화면 아래에 붙어 있게 한다 */}
      <div data-slot="start-footer" className="sticky bottom-0 -mx-10 -mb-10 flex items-center justify-between rounded-b-3xl border-t bg-card px-10 py-5">
        <div className="flex w-[360px] flex-col gap-2">
          <p className="text-sm text-secondary-foreground">
            <span className="font-bold">{picked.size}편 골랐어요</span>
            <span className="ml-2">{left > 0 ? `${left}편 더 고르면 추천을 볼 수 있어요` : "이제 추천을 볼 수 있어요"}</span>
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (100 * picked.size) / NEED)}%` }} />
          </div>
        </div>
        <Button size="lg" className="w-[140px]" disabled={left > 0 || saving} onClick={() => startSaving(() => finishOnboarding([...picked]))}>
          {saving ? "저장 중" : "추천 받기"}
        </Button>
      </div>
    </div>
  );
}
