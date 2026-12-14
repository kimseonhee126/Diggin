import { query } from "@/lib/db";
import type { Pick } from "@/lib/catalog";
import type { Rating } from "@/lib/title";

// 중간검증: 추천 방식 두 개(c 만, a+c 섞기)를 같은 유저로 비교한다.

export const overlapAt = (a: number[], b: number[], k: number) => {
  const top = new Set(b.slice(0, k));
  return a.slice(0, k).filter((id) => top.has(id)).length;
};

// 좋아요 이상 준 작품을 한 편씩 숨기고 추천을 만들어, 숨긴 작품이 몇 위에 다시 나오는지(못 찾으면 null).
// 별로예요는 숨기지 않는다. 숨기면 좋아한 작품이 하나도 안 남는 경우는 평가하지 않는다.
export async function leaveOneOut(ratings: Map<number, Rating>, recommender: (r: Map<number, Rating>) => Promise<number[]>) {
  const liked = [...ratings].filter(([, r]) => r > 0).map(([id]) => id);
  if (liked.length < 2) return [];
  const ranks: (number | null)[] = [];
  for (const hidden of liked) {
    const rest = new Map([...ratings].filter(([id]) => id !== hidden));
    const ids = await recommender(rest);
    const at = ids.indexOf(hidden);
    ranks.push(at === -1 ? null : at + 1);
  }
  return ranks;
}

export const hitRate = (ranks: (number | null)[], k: number) =>
  ranks.length ? ranks.filter((r) => r !== null && r <= k).length / ranks.length : null;

type RunInput = {
  name: string;
  weights: { a: number; c: number };
  model: string | null;
  metrics: { hit20: number | null; hit100: number | null; users: number; holdouts: number };
  results: { userId: number; picks: Pick[] }[];
};

// 실행 1건 + 유저별 추천(순위, 점수, 이유)을 저장하고 실행 ID 를 돌려준다. b(태그) 가중치는 아직 0.
export async function saveRun({ name, weights, model, metrics, results }: RunInput) {
  const [run] = await query<{ id: number }>(
    `INSERT INTO recommendation_runs (name, weight_embedding, weight_tag, weight_similar, embedding_model, hit_rate_20, hit_rate_100, evaluated_users, holdouts)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
    [name, weights.a, 0, weights.c, model, metrics.hit20, metrics.hit100, metrics.users, metrics.holdouts],
  );
  const rows = results.flatMap(({ userId, picks }) =>
    picks.map((p, i) => ({
      user_id: userId,
      title_id: p.title.id,
      rank: i + 1,
      score: p.match / 100,
      score_embedding: p.scores?.a ?? null,
      score_similar: p.scores?.c ?? null,
      reason: p.because.map((t) => t.title_ko ?? t.title_en).slice(0, 2).join(", ") || null,
    })),
  );
  await query(
    `INSERT INTO recommendation_results (run_id, user_id, title_id, rank, score, score_embedding, score_similar, reason)
     SELECT $1, x.user_id, x.title_id, x.rank, x.score, x.score_embedding, x.score_similar, x.reason
     FROM json_to_recordset($2) AS x(user_id bigint, title_id bigint, rank smallint, score real, score_embedding real, score_similar real, reason text)`,
    [run.id, JSON.stringify(rows)],
  );
  return run.id;
}

const TOP = 100;
type Method = { name: string; weights: { a: number; c: number }; model: string | null; recommend: (r: Map<number, Rating>) => Promise<Pick[]> };

// 방식마다: 유저별 상위 100편 저장 + 좋아한 작품을 하나씩 숨겨 다시 찾는 비율(상위 20, 100편 기준) 계산
export async function evaluate(users: { id: number; ratings: Map<number, Rating> }[], methods: Method[]) {
  const summaries = [];
  for (const m of methods) {
    const results = [];
    const ranks: (number | null)[] = [];
    for (const u of users) {
      results.push({ userId: u.id, picks: (await m.recommend(u.ratings)).slice(0, TOP) });
      ranks.push(...(await leaveOneOut(u.ratings, async (r) => (await m.recommend(r)).slice(0, TOP).map((p) => p.title.id))));
    }
    const metrics = { hit20: hitRate(ranks, 20), hit100: hitRate(ranks, TOP), users: users.length, holdouts: ranks.length };
    const runId = await saveRun({ name: m.name, weights: m.weights, model: m.model, metrics, results });
    summaries.push({ runId, name: m.name, metrics });
  }
  return summaries;
}
