import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeTitle } from "@/test/fixtures";
import type { Pick } from "@/lib/catalog";
import type { Rating } from "@/lib/title";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/db", () => ({ query }));

import { evaluate, hitRate, leaveOneOut, overlapAt, saveRun } from "@/lib/validation";

describe("overlapAt: 두 추천 목록의 상위 k 편 중 겹치는 수", () => {
  it("상위 k 편만 보고 겹치는 작품 수를 센다", () => {
    expect(overlapAt([1, 2, 3, 4], [3, 9, 1, 8], 2)).toBe(0);
    expect(overlapAt([1, 2, 3, 4], [3, 9, 1, 8], 3)).toBe(2);
    expect(overlapAt([], [1], 20)).toBe(0);
  });
});

describe("leaveOneOut: 좋아한 작품을 한 편씩 숨기고 다시 찾아내는지", () => {
  const ratings = new Map<number, Rating>([[1, 2], [2, 1], [3, 1], [9, -1]]);

  it("좋아요 이상 준 작품만 하나씩 숨겨 추천을 만들고, 숨긴 작품의 순위(못 찾으면 null)를 돌려준다", async () => {
    // 가짜 추천기: 숨긴 작품이 1 이면 [7, 1], 2 면 [2], 3 이면 못 찾음
    const seen: number[][] = [];
    const recommender = async (r: Map<number, Rating>) => {
      seen.push([...r.keys()]);
      if (!r.has(1)) return [7, 1];
      if (!r.has(2)) return [2];
      return [5, 6];
    };
    const ranks = await leaveOneOut(ratings, recommender);
    expect(ranks).toEqual([2, 1, null]);
    // 별로예요(9)는 숨기지 않고 남겨 둔다
    expect(seen).toEqual([[2, 3, 9], [1, 3, 9], [1, 2, 9]]);
  });

  it("좋아한 작품이 한 편뿐이면 숨기면 남는 게 없어 평가하지 않는다", async () => {
    expect(await leaveOneOut(new Map<number, Rating>([[1, 2]]), async () => [1])).toEqual([]);
  });

  it("hitRate: 순위가 k 안에 든 비율(0~1), 평가할 게 없으면 null", () => {
    expect(hitRate([1, 25, null, 3], 20)).toBe(0.5);
    expect(hitRate([1, 25, null, 3], 100)).toBe(0.75);
    expect(hitRate([], 20)).toBeNull();
  });
});

describe("saveRun: 검증 결과를 recommendation_runs, recommendation_results 에 저장", () => {
  beforeEach(() => query.mockReset());
  const pick = (id: number, match: number, scores?: { a: number; c: number }): Pick => ({
    title: makeTitle(id),
    match,
    because: [makeTitle(1, { title_ko: "비밀의 숲" })],
    source: "similar",
    scores,
  });

  it("실행 한 건을 만들고, 유저별 추천을 순위대로 저장한다", async () => {
    query.mockResolvedValueOnce([{ id: 42 }]).mockResolvedValueOnce([]);
    const id = await saveRun({
      name: "a+c 섞기",
      weights: { a: 0.6, c: 0.4 },
      model: "bge-m3",
      metrics: { hit20: 0.5, hit100: 0.75, users: 3, holdouts: 20 },
      results: [{ userId: 7, picks: [pick(10, 80, { a: 1, c: 0.5 }), pick(11, 40)] }],
    });
    expect(id).toBe(42);
    const [runSql, runParams] = query.mock.calls[0];
    expect(String(runSql)).toContain("INSERT INTO recommendation_runs");
    expect(runParams).toEqual(["a+c 섞기", 0.6, 0, 0.4, "bge-m3", 0.5, 0.75, 3, 20]);
    const rows = JSON.parse(query.mock.calls[1][1][1]);
    expect(rows).toEqual([
      { user_id: 7, title_id: 10, rank: 1, score: 0.8, score_embedding: 1, score_similar: 0.5, reason: "비밀의 숲" },
      { user_id: 7, title_id: 11, rank: 2, score: 0.4, score_embedding: null, score_similar: null, reason: "비밀의 숲" },
    ]);
  });
});

describe("evaluate: 방식마다 추천 저장 + 맞힌 비율 계산", () => {
  beforeEach(() => query.mockReset());

  it("유저마다 상위 100편을 저장하고, 숨긴 작품 재발견 비율을 실행 정보에 담는다", async () => {
    query.mockImplementation(async (sql: string) => (String(sql).includes("INSERT INTO recommendation_runs") ? [{ id: 1 }] : []));
    const p = (id: number): Pick => ({ title: makeTitle(id), match: 50, because: [], source: "similar" });
    // 좋아한 작품 1, 2. 이 가짜 방식은 숨긴 작품을 항상 1위로 다시 찾는다.
    const users = [{ id: 7, ratings: new Map<number, Rating>([[1, 2], [2, 1]]) }];
    const perfect = async (r: Map<number, Rating>) => [1, 2].filter((id) => !r.has(id)).concat(Array.from({ length: 150 }, (_, i) => 100 + i)).map(p);

    const [summary] = await evaluate(users, [{ name: "완벽한 방식", weights: { a: 0, c: 1 }, model: null, recommend: perfect }]);
    expect(summary).toEqual({ runId: 1, name: "완벽한 방식", metrics: { hit20: 1, hit100: 1, users: 1, holdouts: 2 } });
    const saved = JSON.parse(query.mock.calls.at(-1)![1][1]);
    expect(saved).toHaveLength(100);
  });
});
