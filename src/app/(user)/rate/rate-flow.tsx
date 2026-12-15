"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Panel, PanelTitle, Poster, Tag, TitleRow } from "@/components/kit";
import { RATINGS, RatingSegment } from "@/components/interactive";
import { detailMetaOf, label, metaOf, moodsOf, nameOf, synopsisOf, type Title } from "@/lib/title";

type Rated = { title: Title; rating: number };
const ratingLabel = (r: number) => RATINGS.find((x) => Number(x.value) === r)?.label;

export function RateFlow({ queue, recent }: { queue: Title[]; recent: Rated[] }) {
  const [index, setIndex] = useState(0);
  const [rated, setRated] = useState(recent);
  const title = queue[index];

  return (
    <div className="grid grid-cols-[1fr_340px] gap-6">
      <Panel className="flex-row gap-9 p-8">
        {title ? (
          <>
            <Poster title={title} className="w-[280px]" sizes="280px" />
            <div className="flex min-w-0 flex-1 flex-col gap-3.5">
              <p className="text-[13px] font-bold text-primary">
                {index + 1} / {queue.length}
              </p>
              <h2 className="truncate text-[26px] font-bold leading-9">{nameOf(title)}</h2>
              <p className="truncate text-[13px] text-subtle">{detailMetaOf(title)}</p>
              <p className="line-clamp-3 h-[69px] text-[15px] leading-[23px] text-secondary-foreground">{synopsisOf(title)}</p>
              <div className="flex h-8 gap-1.5 overflow-hidden">
                {[...moodsOf(title), ...title.genres].slice(0, 3).map((t) => (
                  <Tag key={t.id}>{label(t)}</Tag>
                ))}
              </div>
              <div className="mt-auto flex flex-col gap-3">
                <p className="text-[17px] font-bold">이 작품 어땠어요?</p>
                {/* key 로 작품이 바뀔 때마다 선택을 비운다 */}
                <RatingSegment
                  key={title.id}
                  titleId={title.id}
                  className="w-full"
                  onChange={(v) => {
                    if (!v) return;
                    setRated((r) => [{ title, rating: v }, ...r]);
                    setIndex((i) => i + 1);
                  }}
                />
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => setIndex((i) => i + 1)}>
                    안 봤어요
                  </Button>
                  <Button variant="link" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
                    이전 작품
                  </Button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-start justify-center gap-3 py-16">
            <h2 className="text-[26px] font-bold">오늘 준비한 작품을 다 봤어요</h2>
            <p className="text-[15px] text-muted-foreground">홈에서 새로 바뀐 추천을 확인해 보세요</p>
          </div>
        )}
      </Panel>

      <Panel className="gap-2">
        <PanelTitle title="방금 평가한 작품" sub="누르면 작품 정보를 볼 수 있어요" />
        {rated.slice(0, 5).map((r) => (
          <TitleRow key={r.title.id} poster={r.title} title={nameOf(r.title)} sub={metaOf(r.title)} value={ratingLabel(r.rating)} href={`/titles/${r.title.id}`} />
        ))}
      </Panel>
    </div>
  );
}
