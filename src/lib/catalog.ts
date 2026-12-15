import { cacheLife } from "next/cache";
import { query } from "@/lib/db";
import { groupsOf } from "@/lib/genres";
import { moodsOf, type Named, type Rating, type Title } from "@/lib/title";

export * from "@/lib/title";

export type Catalog = Awaited<ReturnType<typeof getCatalog>>;

const named = (from: string, where: string, extra = "") => `coalesce((
  SELECT json_agg(json_build_object('id', x.id, 'name_en', x.name_en, 'name_ko', x.name_ko${extra}) ORDER BY l.sort_order)
  FROM ${from} WHERE l.title_id = t.id ${where}), '[]')`;
const person = (role: string) => named("title_people l JOIN people x ON x.id = l.person_id", `AND l.role = '${role}'`);

// 작품 하나를 화면에서 쓰는 모양(Title) 그대로 만들어 온다
async function readTitles(): Promise<Title[]> {
  "use cache";
  cacheLife("minutes");
  return query<Title>(`
    SELECT t.id, CASE t.type WHEN 'SHOW' THEN 'Show' ELSE 'Movie' END AS type,
      t.title_en, t.title_ko, t.synopsis_en, t.synopsis_ko, t.latest_year AS year, t.runtime_sec, t.season_count,
      t.certification, t.boxart_url, to_json(t.collected_at) #>> '{}' AS collected_at,
      ${named("title_genres l JOIN genres x ON x.id = l.genre_id", "")} AS genres,
      ${named("title_tags l JOIN tags x ON x.id = l.tag_id", "", ", 'is_mood', x.is_mood")} AS tags,
      ${person("CAST")} AS "cast", ${person("CREATOR")} AS creators, ${person("DIRECTOR")} AS directors, ${person("WRITER")} AS writers,
      array(SELECT s.similar_title_id FROM title_similars s WHERE s.title_id = t.id ORDER BY s.sort_order) AS similar_ids
    FROM titles t`);
}

export async function getCatalog() {
  const titles = await readTitles();
  const byId = new Map(titles.map((t) => [t.id, t]));
  // 넷플릭스 "비슷한 작품"에 몇 번 등장하는지 = 인기도 대용
  const popularity = new Map<number, number>();
  for (const t of titles) for (const s of t.similar_ids) popularity.set(s, (popularity.get(s) ?? 0) + 1);
  const popular = [...titles].sort((a, b) => (popularity.get(b.id) ?? 0) - (popularity.get(a.id) ?? 0));
  return { titles, byId, popular };
}

// ---------------------------------------------------------------------
// 추천 c: 좋아한 작품의 넷플릭스 "비슷한 작품" 목록에 평가 무게만큼 표를 던진다.
// ---------------------------------------------------------------------
const WEIGHT: Record<Rating, number> = { 2: 3, 1: 2, [-1]: -2 };

// source: similar(좋아한 작품의 비슷한 작품, c 방식) / near(비슷한 작품의 비슷한 작품) / genre(좋아한 장르의 인기 작품)
// scores: 섞기 전 점수(0~1). a = 임베딩, c = 비슷한 작품. 검증 결과 저장에 쓴다.
export type Pick = { title: Title; match: number; because: Title[]; source: "similar" | "near" | "genre" | "embedding"; scores?: { a: number; c: number } };

export function recommend(catalog: Catalog, ratings: Map<number, Rating>): Pick[] {
  const votes = new Map<number, { score: number; because: Title[] }>();
  for (const [id, r] of ratings) {
    const source = catalog.byId.get(id);
    for (const s of source?.similar_ids ?? []) {
      if (ratings.has(s) || !catalog.byId.has(s)) continue;
      const v = votes.get(s) ?? { score: 0, because: [] };
      v.score += WEIGHT[r];
      if (r > 0) v.because.push(source!);
      votes.set(s, v);
    }
  }
  const ranked = [...votes].filter(([, v]) => v.score > 0).sort((a, b) => b[1].score - a[1].score);
  const max = ranked[0]?.[1].score ?? 1;
  // match 는 최고점 대비 비율(0~100). 임베딩(a)을 붙이면 여기서 섞는다.
  return ranked.map(([id, v]) => ({ title: catalog.byId.get(id)!, match: Math.round((100 * v.score) / max), because: v.because, source: "similar" as const }));
}

export const MIN_RECOMMENDATIONS = 100;

// c 방식 추천이 min 편보다 적으면 두 단계로 채운다. 순서는 항상 c 방식 → 넓힌 작품 → 좋아한 장르.
//  1) near: c 방식 추천 작품들의 "비슷한 작품". 부모의 매칭률만큼 표를 받고, 매칭률은 c 방식 최저보다 낮게 맞춘다.
//  2) genre: 좋아요 이상 준 작품의 장르(우리 장르 9개 기준)에 속한 인기 작품. 매칭률은 0 (화면에서 "좋아한 장르"로 표시).
export function recommendAtLeast(catalog: Catalog, ratings: Map<number, Rating>, min = MIN_RECOMMENDATIONS): Pick[] {
  const direct = recommend(catalog, ratings);
  if (direct.length >= min || direct.length === 0) return direct;
  const taken = new Set<number>([...ratings.keys(), ...direct.map((p) => p.title.id)]);

  const votes = new Map<number, { score: number; because: Title[] }>();
  for (const p of direct) {
    for (const s of p.title.similar_ids) {
      if (taken.has(s) || !catalog.byId.has(s)) continue;
      const v = votes.get(s) ?? { score: 0, because: [] };
      v.score += p.match;
      v.because.push(p.title);
      votes.set(s, v);
    }
  }
  const floor = Math.min(...direct.map((p) => p.match)) - 1; // c 방식 최저 매칭률보다 낮게
  const ranked = [...votes].sort((a, b) => b[1].score - a[1].score);
  const top = ranked[0]?.[1].score ?? 1;
  const near: Pick[] = ranked.slice(0, min - direct.length).map(([id, v]) => {
    taken.add(id);
    return { title: catalog.byId.get(id)!, match: Math.max(1, Math.round((floor * v.score) / top)), because: v.because, source: "near" };
  });

  const result = [...direct, ...near];
  if (result.length >= min) return result;
  const liked = [...ratings].filter(([, r]) => r > 0).map(([id]) => catalog.byId.get(id)).filter((t): t is Title => !!t);
  const likedGroups = new Set(liked.flatMap(groupsOf));
  for (const t of catalog.popular) {
    if (result.length >= min) break;
    if (taken.has(t.id) || !groupsOf(t).some((g) => likedGroups.has(g))) continue;
    taken.add(t.id);
    result.push({ title: t, match: 0, because: [], source: "genre" });
  }
  return result;
}

// 좋아요 이상 준 작품에서 많이 나온 항목 순서. share 는 상위 limit 개 안에서의 비율(%).
export function topCounts(items: Named[], limit: number) {
  const counts = new Map<number, { item: Named; count: number }>();
  for (const it of items) {
    const c = counts.get(it.id) ?? { item: it, count: 0 };
    c.count++;
    counts.set(it.id, c);
  }
  const top = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, limit);
  const sum = top.reduce((s, x) => s + x.count, 0) || 1;
  return top.map((x) => ({ ...x, share: Math.round((100 * x.count) / sum) }));
}

export function tasteOf(catalog: Catalog, ratings: Map<number, Rating>) {
  const liked = [...ratings].filter(([, r]) => r > 0).map(([id]) => catalog.byId.get(id)).filter((t): t is Title => !!t);
  return {
    liked,
    moods: topCounts(liked.flatMap(moodsOf), 7),
    genres: topCounts(liked.flatMap((t) => t.genres), 7),
    people: topCounts(liked.flatMap((t) => [...t.cast.slice(0, 5), ...t.directors, ...t.creators]), 4),
  };
}
