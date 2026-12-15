import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeCatalog, makeTitle } from "@/test/fixtures";
import type { Pick } from "@/lib/catalog";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/db", () => ({ query }));

import { blendPicks, mmr, multiInterestScores, nearestToTitle, parseVector, recommendDiverse, recommendWithEmbeddings, tasteVector, toVectorLiteral, WEIGHTS } from "@/lib/embedding";

const norm = (v: number[]) => Math.hypot(...v);

describe("벡터 문자열 변환(pgvector)", () => {
  it("'[0.1,0.2]' 를 숫자 배열로, 숫자 배열을 '[0.1,0.2]' 로 바꾼다", () => {
    expect(parseVector("[0.1,-0.25,3]")).toEqual([0.1, -0.25, 3]);
    expect(toVectorLiteral([0.1, -0.25, 3])).toBe("[0.1,-0.25,3]");
  });
});

describe("tasteVector: 평가 무게로 평균 낸 취향 벡터", () => {
  const vectors = new Map([
    [1, [1, 0]],
    [2, [0, 1]],
  ]);

  it("좋아한 작품 쪽을 향하고, 길이는 1 로 맞춘다", () => {
    const v = tasteVector(vectors, new Map([[1, 2]]))!;
    expect(v[0]).toBeCloseTo(1);
    expect(v[1]).toBeCloseTo(0);
    expect(norm(v)).toBeCloseTo(1);
  });

  it("별로예요 작품 쪽에서는 멀어진다(최고예요 3, 별로예요 -2)", () => {
    const v = tasteVector(vectors, new Map<number, -1 | 1 | 2>([[1, 2], [2, -1]]))!;
    expect(v[0]).toBeCloseTo(3 / Math.hypot(3, 2));
    expect(v[1]).toBeCloseTo(-2 / Math.hypot(3, 2));
  });

  it("좋아요 이상 준 작품의 벡터가 없으면 null", () => {
    expect(tasteVector(vectors, new Map([[2, -1]]))).toBeNull();
    expect(tasteVector(vectors, new Map([[99, 2]]))).toBeNull();
  });
});

describe("blendPicks: a(임베딩) 와 c(비슷한 작품) 점수 섞기", () => {
  const t = (id: number) => makeTitle(id);
  const c = (id: number, match: number): Pick => ({ title: t(id), match, because: [t(1)], source: "similar" });

  it("두 점수를 0~1 로 맞춘 뒤 a 0.6, c 0.4 로 섞고 높은 순으로 정렬한다", () => {
    expect(WEIGHTS).toEqual({ a: 0.6, c: 0.4 });
    // 임베딩 유사도 0.9(최고) ~ 0.5(최저)
    const hits = [
      { title: t(10), similarity: 0.9 },
      { title: t(20), similarity: 0.7 },
      { title: t(30), similarity: 0.5 },
    ];
    const picks = blendPicks([c(20, 100), c(40, 50)], hits);
    // 20: a 0.5*0.6 + c 1.0*0.4 = 0.70, 10: a 1.0*0.6 = 0.60, 40: c 0.5*0.4 = 0.20, 30: a 0 = 0
    expect(picks.map((p) => [p.title.id, p.match])).toEqual([
      [20, 70],
      [10, 60],
      [40, 20],
      [30, 0],
    ]);
  });

  it("비슷한 작품 목록에 있던 건 이유(because)를 유지하고, 임베딩으로만 찾은 건 source 가 embedding 이다", () => {
    const picks = blendPicks([c(20, 100)], [{ title: t(10), similarity: 0.9 }, { title: t(20), similarity: 0.8 }]);
    const byId = new Map(picks.map((p) => [p.title.id, p]));
    expect(byId.get(20)!.source).toBe("similar");
    expect(byId.get(20)!.because.map((x) => x.id)).toEqual([1]);
    expect(byId.get(10)!.source).toBe("embedding");
    expect(byId.get(10)!.because).toEqual([]);
  });

  it("검증 저장용으로 a, c 점수를 따로 담는다", () => {
    const picks = blendPicks([c(20, 100)], [{ title: t(10), similarity: 0.9 }, { title: t(20), similarity: 0.5 }]);
    expect(picks.map((p) => [p.title.id, p.scores])).toEqual([
      [10, { a: 1, c: 0 }],
      [20, { a: 0, c: 1 }],
    ]);
  });

  it("임베딩 결과가 하나뿐이어도(최고=최저) 0 으로 나누지 않는다", () => {
    expect(blendPicks([], [{ title: t(10), similarity: 0.8 }])[0].match).toBe(60);
  });
});

describe("recommendWithEmbeddings: DB 의 임베딩으로 추천 만들기", () => {
  const catalog = makeCatalog([makeTitle(1, { similar_ids: [2] }), makeTitle(2), makeTitle(3), makeTitle(4)]);
  beforeEach(() => query.mockReset());

  it("평가한 작품 벡터로 취향 벡터를 만들고, 평가한 작품을 뺀 가까운 작품을 섞어 돌려준다", async () => {
    query
      .mockResolvedValueOnce([{ title_id: 1, v: "[1,0]" }]) // 평가한 작품의 벡터
      .mockResolvedValueOnce([
        { title_id: 3, similarity: 0.9 },
        { title_id: 2, similarity: 0.6 },
      ]); // 가까운 작품
    const picks = await recommendWithEmbeddings(catalog, new Map([[1, 2]]), 1);
    // 3: a 1.0×0.6 = 0.6 / 2: a 0(가까운 작품 중 가장 멂) + c 1.0×0.4 = 0.4
    expect(picks.map((p) => p.title.id)).toEqual([3, 2]);
    const [, nearestParams] = query.mock.calls[1];
    expect(nearestParams[0]).toBe("[1,0]"); // 취향 벡터
    expect(nearestParams[2]).toEqual([1]); // 평가한 작품은 제외
  });

  it("임베딩이 아직 없으면 기존 방식(c + 채우기)으로 돌아간다", async () => {
    query.mockResolvedValueOnce([]);
    const picks = await recommendWithEmbeddings(catalog, new Map([[1, 2]]), 1);
    expect(picks.map((p) => [p.title.id, p.source])).toEqual([[2, "similar"]]);
    expect(query).toHaveBeenCalledTimes(1);
  });
});

describe("nearestToTitle: 기준 작품과 임베딩이 가까운 작품(관리자 추천 점검)", () => {
  const catalog = makeCatalog([makeTitle(1), makeTitle(2), makeTitle(3)]);
  beforeEach(() => query.mockReset());

  it("기준 작품을 빼고 가까운 순서로, 모은 작품만 돌려준다", async () => {
    query.mockResolvedValueOnce([{ title_id: 3 }, { title_id: 999 }, { title_id: 2 }]);
    const list = await nearestToTitle(catalog, 1, 10);
    expect(list.map((t) => t.id)).toEqual([3, 2]);
    expect(query.mock.calls[0][1]).toEqual([1, "bge-m3", 10]);
  });
});

describe("multiInterestScores: 좋아한 작품마다 따로 찾은 가까운 작품 점수", () => {
  it("후보마다 가장 잘 맞는 좋아한 작품 하나로 점수를 매긴다(최고예요 1, 좋아요 2/3 무게)", () => {
    const ratings = new Map<number, -1 | 1 | 2>([[1, 2], [2, 1]]);
    const rows = [
      { liked: 1, title_id: 10, similarity: 0.6 }, // 0.6 × 1
      { liked: 2, title_id: 10, similarity: 0.9 }, // 0.9 × 2/3 = 0.6
      { liked: 2, title_id: 20, similarity: 0.75 }, // 0.75 × 2/3 = 0.5
    ];
    const scores = multiInterestScores(rows, ratings);
    expect(scores.get(10)!.score).toBeCloseTo(0.6);
    expect(scores.get(20)!.score).toBeCloseTo(0.5);
    expect(scores.get(20)!.because).toBe(2);
  });

  it("로맨스와 공포를 둘 다 좋아하면 두 쪽 작품이 모두 높은 점수를 받는다(평균으로 흐려지지 않음)", () => {
    const ratings = new Map<number, -1 | 1 | 2>([[1, 2], [2, 2]]);
    const rows = [
      { liked: 1, title_id: 100, similarity: 0.8 }, // 로맨스 쪽
      { liked: 2, title_id: 200, similarity: 0.8 }, // 공포 쪽
    ];
    const scores = multiInterestScores(rows, ratings);
    expect(scores.get(100)!.score).toBeCloseTo(scores.get(200)!.score);
  });
});

describe("mmr: 다양성 섞기", () => {
  it("점수가 높아도 이미 고른 작품과 거의 같은 작품은 뒤로 미룬다", () => {
    const items = [
      { id: 1, score: 1.0 },
      { id: 2, score: 0.95 }, // 1 과 거의 같은 방향
      { id: 3, score: 0.7 }, // 다른 방향
    ];
    const vectors = new Map([
      [1, [1, 0]],
      [2, [0.99, 0.14]],
      [3, [0, 1]],
    ]);
    expect(mmr(items, vectors, 0.7)).toEqual([1, 3, 2]);
  });

  it("lambda 가 1 이면 점수 순서 그대로다", () => {
    const items = [{ id: 1, score: 1 }, { id: 2, score: 0.9 }, { id: 3, score: 0.5 }];
    const vectors = new Map([[1, [1, 0]], [2, [1, 0]], [3, [0, 1]]]);
    expect(mmr(items, vectors, 1)).toEqual([1, 2, 3]);
  });

  it("벡터가 없는 작품은 다양성 계산 없이 점수만으로 넣는다", () => {
    expect(mmr([{ id: 1, score: 1 }, { id: 2, score: 0.5 }], new Map(), 0.7)).toEqual([1, 2]);
  });
});

describe("recommendDiverse: 여러 취향 + 다양성으로 추천", () => {
  const catalog = makeCatalog([makeTitle(1, { similar_ids: [2] }), makeTitle(2), makeTitle(3), makeTitle(4)]);
  beforeEach(() => query.mockReset());

  it("좋아한 작품마다 가까운 작품을 찾고, 평가한 작품은 빼고, c 방식과 섞은 뒤 다양성 순서로 돌려준다", async () => {
    query
      .mockResolvedValueOnce([
        { liked: 1, title_id: 3, similarity: 0.9 },
        { liked: 1, title_id: 4, similarity: 0.8 },
        { liked: 1, title_id: 2, similarity: 0.5 },
      ]) // 좋아한 작품마다 가까운 작품
      .mockResolvedValueOnce([
        { title_id: 3, v: "[1,0]" },
        { title_id: 4, v: "[0.99,0.14]" },
        { title_id: 2, v: "[0,1]" },
      ]); // 다양성 계산용 벡터
    const picks = await recommendDiverse(catalog, new Map([[1, 2]]), 1);
    const [, knnParams] = query.mock.calls[0];
    expect(knnParams).toEqual(["bge-m3", [1], [1], 60]);
    // 섞은 점수: 3(a 1.0) 0.6, 2(c 1.0) 0.4, 4(a 0.75) 0.45 → 다양성 때문에 4 는 3 과 거의 같아 2 보다 뒤로
    expect(picks.map((p) => p.title.id)).toEqual([3, 2, 4]);
    expect(picks.find((p) => p.title.id === 3)!.because.map((t) => t.id)).toEqual([1]);
  });

  it("좋아요 이상 준 작품의 임베딩이 없으면 기존 방식으로 돌아간다", async () => {
    query.mockResolvedValueOnce([]);
    const picks = await recommendDiverse(catalog, new Map([[1, 2]]), 1);
    expect(picks.map((p) => p.source)).toEqual(["similar"]);
  });
});
