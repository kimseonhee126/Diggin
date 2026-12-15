"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { PanelTitle, Tag, TitleCard } from "@/components/kit";
import type { Title } from "@/lib/title";

const FILTERS = [
  { value: "all", label: "전체" },
  { value: "2", label: "최고예요" },
  { value: "1", label: "좋아요" },
  { value: "-1", label: "별로예요" },
];
const BADGE = { 2: ["highlight", "최고예요"], 1: ["primary", "좋아요"], [-1]: ["default", "별로예요"] } as const;
const PAGE = 10;

export function RatedGrid({ rated }: { rated: { title: Title; rating: 2 | 1 | -1 }[] }) {
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const list = filter === "all" ? rated : rated.filter((r) => String(r.rating) === filter);

  return (
    <>
      <PanelTitle
        title={`내가 평가한 작품 ${rated.length}편`}
        action={
          <ToggleGroup
            type="single"
            value={filter}
            onValueChange={(v) => v && (setFilter(v), setShown(PAGE))}
            spacing={1}
            className="grid h-11 w-[340px] grid-cols-4 rounded-2xl bg-muted p-1"
          >
            {FILTERS.map((f) => (
              <ToggleGroupItem key={f.value} value={f.value} className="h-full rounded-xl text-sm text-muted-foreground data-[state=on]:bg-card data-[state=on]:font-bold data-[state=on]:text-foreground">
                {f.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        }
      />
      {list.length ? (
        <div className="grid grid-cols-5 gap-4">
          {list.slice(0, shown).map(({ title, rating }) => {
            const [variant, text] = BADGE[rating];
            return <TitleCard key={title.id} title={title} badge={<Tag variant={variant}>{text}</Tag>} />;
          })}
        </div>
      ) : (
        <p className="py-10 text-center text-[15px] text-muted-foreground">이 평가를 준 작품이 아직 없어요</p>
      )}
      {list.length > shown && (
        <Button variant="secondary" className="mx-auto w-[140px]" onClick={() => setShown((n) => n + PAGE)}>
          {list.length - shown}편 더 보기
          <ChevronDown aria-hidden data-icon="inline-end" />
        </Button>
      )}
    </>
  );
}
