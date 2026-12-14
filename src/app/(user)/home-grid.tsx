"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Panel, PanelTitle, Tag, TitleCard } from "@/components/kit";
import type { Title } from "@/lib/title";

const STEP = 20;
type GridPick = { title: Title; match: number; source: "similar" | "near" | "genre" | "embedding" };

// 홈 "이런 작품도 잘 맞아요". 20편씩 보여주고 '더 보기'로 늘린다.
export function HomeGrid({ picks }: { picks: GridPick[] }) {
  const [shown, setShown] = useState(STEP);
  const more = Math.min(STEP, picks.length - shown);

  return (
    <Panel>
      <PanelTitle title="이런 작품도 잘 맞아요" action={<span className="text-sm font-bold text-subtle">{picks.length}편</span>} />
      <div className="grid grid-cols-5 gap-4">
        {picks.slice(0, shown).map((p) => (
          <TitleCard
            key={p.title.id}
            title={p.title}
            // 장르로 채운 작품은 매칭률 대신 "좋아한 장르"로 표시한다
            badge={p.source === "genre" ? <Tag>좋아한 장르</Tag> : <Tag variant="highlight">취향과 {p.match}%</Tag>}
          />
        ))}
      </div>
      {more > 0 && (
        <Button variant="secondary" className="mx-auto w-[160px]" onClick={() => setShown((n) => n + STEP)}>
          {more}편 더 보기
          <ChevronDown aria-hidden data-icon="inline-end" />
        </Button>
      )}
    </Panel>
  );
}
