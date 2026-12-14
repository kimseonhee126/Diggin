import type { Title } from "@/lib/title";

// 넷플릭스 장르는 "로맨틱한 영화", "로맨틱한 드라마"처럼 유형(영화, 시리즈)이 섞여 있다.
// 이름에 들어간 단어로 묶어서 유형 구분 없이 장르만 남긴다. 나라, "드라마"처럼 넓은 장르, 출처(도서 원작)는 넣지 않는다.
export const GENRE_GROUPS = [
  { key: "romance", label: "로맨스", words: ["로맨"] },
  { key: "action", label: "액션", words: ["액션"] },
  { key: "sf", label: "SF·판타지", words: ["SF", "판타지"] },
  { key: "thriller", label: "추리·스릴러", words: ["미스터리", "스릴러", "범죄"] },
  { key: "comedy", label: "코미디", words: ["코미디"] },
  { key: "horror", label: "공포", words: ["호러"] },
  { key: "docu", label: "다큐멘터리", words: ["다큐"] },
  { key: "reality", label: "예능", words: ["리얼리티"] },
  { key: "anime", label: "애니메이션", words: ["애니"] },
] as const;

export type GenreKey = (typeof GENRE_GROUPS)[number]["key"];

// 애니메이션은 다른 장르(액션 애니, SF & 판타지 애니)와 상관없이 애니메이션에만 넣는다
export function groupsOf(title: Title): GenreKey[] {
  const names = title.genres.map((g) => g.name_ko ?? "");
  const has = (words: readonly string[]) => names.some((n) => words.some((w) => n.includes(w)));
  if (has(["애니"])) return ["anime"];
  return GENRE_GROUPS.filter((g) => g.key !== "anime" && has(g.words)).map((g) => g.key);
}

export const TITLES_PER_GROUP = 100;

// popular 는 인기순으로 정렬된 작품 목록. 장르마다 앞에서부터 perGroup 편씩 담는다.
export function titlesByGroup(popular: Title[], perGroup = TITLES_PER_GROUP) {
  const buckets = new Map<GenreKey, Title[]>(GENRE_GROUPS.map((g) => [g.key, []]));
  for (const t of popular) {
    for (const key of groupsOf(t)) {
      const list = buckets.get(key)!;
      if (list.length < perGroup) list.push(t);
    }
  }
  return GENRE_GROUPS.map((g) => ({ key: g.key as string, label: g.label as string, titles: buckets.get(g.key)! })).filter((g) => g.titles.length > 0);
}
