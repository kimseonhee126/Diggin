import { query } from "@/lib/db";
import { MIN_RECOMMENDATIONS, recommend, recommendAtLeast, type Catalog, type Pick } from "@/lib/catalog";
import type { Rating, Title } from "@/lib/title";

// 추천 a: 작품 임베딩(bge-m3, 1024 차원)과 코사인 유사도.
export const EMBEDDING_MODEL = "bge-m3";
// 최종 점수 = a(임베딩) × 0.6 + c(넷플릭스 비슷한 작품) × 0.4. b(태그 취향)는 아직 없어 둘로 나눴다.
export const WEIGHTS = { a: 0.6, c: 0.4 } as const;
const RATING_WEIGHT: Record<Rating, number> = { 2: 3, 1: 2, [-1]: -2 };
const NEAREST_LIMIT = 300;

export const parseVector = (text: string) => text.slice(1, -1).split(",").map(Number);
export const toVectorLiteral = (v: number[]) => `[${v.join(",")}]`;

// 평가 무게로 더한 뒤 길이를 1 로 맞춘다. 좋아요 이상 준 작품의 벡터가 하나도 없으면 null.
export function tasteVector(vectors: Map<number, number[]>, ratings: Map<number, Rating>): number[] | null {
  let sum: number[] | null = null;
  let liked = 0;
  for (const [id, r] of ratings) {
    const v = vectors.get(id);
    if (!v) continue;
    if (r > 0) liked++;
    sum ??= new Array(v.length).fill(0);
    for (let i = 0; i < v.length; i++) sum[i] += RATING_WEIGHT[r] * v[i];
  }
  if (!sum || liked === 0) return null;
  const len = Math.hypot(...sum);
  return len === 0 ? null : sum.map((x) => x / len);
}

// a 는 가까운 작품들 안에서 최저~최고 유사도를 0~1 로, c 는 매칭률/100 으로 맞춘 뒤 섞는다.
export function blendPicks(cPicks: Pick[], hits: { title: Title; similarity: number }[]): Pick[] {
  const sims = hits.map((h) => h.similarity);
  const lo = Math.min(...sims);
  const span = Math.max(...sims) - lo;
  const rows = new Map<number, { title: Title; a: number; c: number; because: Title[] }>();
  for (const h of hits) rows.set(h.title.id, { title: h.title, a: span > 0 ? (h.similarity - lo) / span : 1, c: 0, because: [] });
  for (const p of cPicks) {
    const row = rows.get(p.title.id) ?? { title: p.title, a: 0, c: 0, because: [] };
    row.c = p.match / 100;
    row.because = p.because;
    rows.set(p.title.id, row);
  }
  return [...rows.values()]
    .map((r) => ({ ...r, score: WEIGHTS.a * r.a + WEIGHTS.c * r.c }))
    .sort((x, y) => y.score - x.score)
    .map((r) => ({ title: r.title, match: Math.round(100 * r.score), because: r.because, source: r.c > 0 ? ("similar" as const) : ("embedding" as const), scores: { a: r.a, c: r.c } }));
}

// 평가한 작품 벡터 → 취향 벡터 → DB 에서 코사인 거리가 가까운 작품 → c 방식 추천과 섞기.
// 임베딩이 아직 없으면(scripts/embed.mjs 를 안 돌린 경우) 기존 방식으로 돌아간다.
export async function recommendWithEmbeddings(catalog: Catalog, ratings: Map<number, Rating>, min = MIN_RECOMMENDATIONS): Promise<Pick[]> {
  const ratedIds = [...ratings.keys()];
  const rows = await query<{ title_id: number; v: string }>(
    "SELECT title_id, embedding::text AS v FROM title_embeddings WHERE model = $1 AND title_id = ANY($2)",
    [EMBEDDING_MODEL, ratedIds],
  );
  const taste = tasteVector(new Map(rows.map((r) => [r.title_id, parseVector(r.v)])), ratings);
  if (!taste) return recommendAtLeast(catalog, ratings, min);

  const near = await query<{ title_id: number; similarity: number }>(
    `SELECT title_id, 1 - (embedding <=> $1::vector) AS similarity FROM title_embeddings
     WHERE model = $2 AND NOT (title_id = ANY($3)) ORDER BY embedding <=> $1::vector LIMIT $4`,
    [toVectorLiteral(taste), EMBEDDING_MODEL, ratedIds, NEAREST_LIMIT],
  );
  const hits = near.flatMap((n) => {
    const title = catalog.byId.get(n.title_id);
    return title ? [{ title, similarity: n.similarity }] : [];
  });
  const picks = blendPicks(recommend(catalog, ratings), hits);
  if (picks.length >= min) return picks;
  // 그래도 모자라면 기존 채우기 결과에서 아직 없는 작품을 뒤에 붙인다
  const have = new Set(picks.map((p) => p.title.id));
  return [...picks, ...recommendAtLeast(catalog, ratings, min).filter((p) => !have.has(p.title.id))].slice(0, Math.max(min, picks.length));
}

// 관리자 추천 점검용: 기준 작품의 임베딩과 코사인 거리가 가까운 작품(기준 작품 제외, 모은 작품만)
export async function nearestToTitle(catalog: Catalog, titleId: number, limit = 10): Promise<Title[]> {
  const rows = await query<{ title_id: number }>(
    `SELECT e.title_id FROM title_embeddings e, title_embeddings b
     WHERE b.title_id = $1 AND b.model = $2 AND e.model = $2 AND e.title_id <> $1
     ORDER BY e.embedding <=> b.embedding LIMIT $3`,
    [titleId, EMBEDDING_MODEL, limit],
  );
  return rows.flatMap((r) => catalog.byId.get(r.title_id) ?? []);
}
