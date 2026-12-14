import type { Catalog } from "@/lib/catalog";
import type { Named, Title } from "@/lib/title";

// 테스트용 작품. 필요한 값만 덮어쓴다.
export function makeTitle(id: number, over: Partial<Title> = {}): Title {
  return {
    id,
    type: "Show",
    title_en: `Title ${id}`,
    title_ko: `작품 ${id}`,
    synopsis_en: `Synopsis ${id}`,
    synopsis_ko: `줄거리 ${id}`,
    year: 2020,
    runtime_sec: null,
    season_count: 1,
    certification: "15",
    genres: [],
    tags: [],
    cast: [],
    creators: [],
    directors: [],
    writers: [],
    similar_ids: [],
    boxart_url: null,
    collected_at: "2026-12-14T00:00:00.000Z",
    ...over,
  };
}

export const named = (id: number, name_ko: string | null, name_en = `en-${id}`): Named => ({ id, name_en, name_ko });
export const mood = (id: number, name_ko: string) => ({ ...named(id, name_ko), is_mood: true });

// getCatalog() 와 같은 모양을 메모리에서 만든다(DB 없이)
export function makeCatalog(titles: Title[]): Catalog {
  return { titles, byId: new Map(titles.map((t) => [t.id, t])), popular: titles };
}
