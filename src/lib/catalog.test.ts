import { describe, expect, it } from "vitest";
import { makeCatalog, makeTitle, mood, named } from "@/test/fixtures";
import { MIN_RECOMMENDATIONS, recommend, recommendAtLeast, tasteOf, topCounts, type Rating } from "@/lib/catalog";

const ratings = (entries: [number, Rating][]) => new Map(entries);

describe("recommend (추천 c: 비슷한 작품 투표)", () => {
  // 1, 2 는 좋아한 작품. 10 은 두 작품 모두의 비슷한 작품, 11 은 1 에만, 12 는 2 에만 있다.
  const catalog = makeCatalog([
    makeTitle(1, { similar_ids: [10, 11] }),
    makeTitle(2, { similar_ids: [10, 12] }),
    makeTitle(3, { similar_ids: [12, 13] }),
    makeTitle(10),
    makeTitle(11),
    makeTitle(12),
    makeTitle(13),
  ]);

  it("여러 좋아한 작품이 함께 가리키는 작품이 1등이고 100% 로 맞춘다", () => {
    const picks = recommend(catalog, ratings([[1, 2], [2, 1]]));
    expect(picks.map((p) => p.title.id)).toEqual([10, 11, 12]);
    // 최고예요 3점 + 좋아요 2점 = 5점이 최고점, 11 은 3/5, 12 는 2/5
    expect(picks.map((p) => p.match)).toEqual([100, 60, 40]);
    expect(picks[0].because.map((t) => t.id)).toEqual([1, 2]);
  });

  it("이미 평가한 작품과 수집하지 않은 작품은 추천하지 않는다", () => {
    const c = makeCatalog([makeTitle(1, { similar_ids: [2, 999] }), makeTitle(2)]);
    expect(recommend(c, ratings([[1, 1], [2, 1]]))).toEqual([]);
  });

  it("별로예요 작품의 비슷한 작품은 점수가 깎이고, 0 이하면 빠진다", () => {
    // 12 는 2(좋아요 +2) 와 3(별로예요 -2) 이 같이 가리켜 0점, 13 은 -2 점
    const picks = recommend(catalog, ratings([[2, 1], [3, -1]]));
    expect(picks.map((p) => p.title.id)).toEqual([10]);
  });

  it("평가가 없으면 추천도 없다", () => {
    expect(recommend(catalog, new Map())).toEqual([]);
  });
});

describe("topCounts", () => {
  it("많이 나온 순서로 자르고, 그 안에서의 비율을 계산한다", () => {
    const a = named(1, "어두운");
    const b = named(2, "범죄");
    const c = named(3, "로맨틱");
    const top = topCounts([a, b, a, c, a, b], 2);
    expect(top.map((x) => [x.item.id, x.count, x.share])).toEqual([
      [1, 3, 60],
      [2, 2, 40],
    ]);
  });

  it("빈 목록이어도 0 으로 나누지 않는다", () => {
    expect(topCounts([], 3)).toEqual([]);
  });
});

describe("tasteOf", () => {
  it("좋아요 이상 준 작품만으로 분위기, 장르, 인물을 센다", () => {
    const dark = mood(1, "어두운");
    const catalog = makeCatalog([
      makeTitle(1, { tags: [dark], genres: [named(10, "범죄")], cast: [named(100, "조진웅")] }),
      makeTitle(2, { tags: [dark], genres: [named(10, "범죄")], cast: [named(100, "조진웅")] }),
      makeTitle(3, { tags: [mood(2, "힐링")], genres: [named(11, "로맨스")] }),
    ]);
    const taste = tasteOf(catalog, ratings([[1, 2], [2, 1], [3, -1]]));
    expect(taste.liked.map((t) => t.id)).toEqual([1, 2]);
    expect(taste.moods.map((m) => [m.item.name_ko, m.count])).toEqual([["어두운", 2]]);
    expect(taste.genres.map((g) => g.item.name_ko)).toEqual(["범죄"]);
    expect(taste.people.map((p) => [p.item.name_ko, p.count])).toEqual([["조진웅", 2]]);
  });
});

describe("recommendAtLeast (추천이 적을 때 채워서 최소 개수 맞추기)", () => {
  // 1 을 좋아함. 1 의 비슷한 작품은 10 뿐이라 c 방식 추천은 1편.
  // 10 의 비슷한 작품 20, 21 로 한 단계 넓히고, 그래도 모자라면 좋아한 장르(로맨스)의 인기 작품 30, 31 로 채운다.
  const romance = [named(500, "로맨틱한 영화")];
  const catalog = makeCatalog([
    makeTitle(1, { similar_ids: [10], genres: romance }),
    makeTitle(10, { similar_ids: [1, 20, 21] }),
    makeTitle(20),
    makeTitle(21, { similar_ids: [10] }),
    makeTitle(30, { genres: romance }),
    makeTitle(31, { genres: romance }),
    makeTitle(40, { genres: [named(501, "호러 영화")] }),
  ]);
  const liked = ratings([[1, 2]]);

  it("c 방식 추천이 먼저, 그다음 한 단계 넓힌 작품, 마지막에 좋아한 장르 작품 순서로 최소 개수를 채운다", () => {
    const picks = recommendAtLeast(catalog, liked, 4);
    expect(picks.map((p) => [p.title.id, p.source])).toEqual([
      [10, "similar"],
      [20, "near"],
      [21, "near"],
      [30, "genre"],
    ]);
  });

  it("넓힌 작품의 매칭률은 c 방식 추천보다 항상 낮고, 어떤 작품을 거쳐 왔는지 알려준다", () => {
    const picks = recommendAtLeast(catalog, liked, 4);
    const direct = picks.filter((p) => p.source === "similar");
    const near = picks.filter((p) => p.source === "near");
    for (const n of near) expect(n.match).toBeLessThan(Math.min(...direct.map((d) => d.match)));
    expect(near[0].because.map((t) => t.id)).toEqual([10]);
  });

  it("이미 평가한 작품과 같은 작품은 두 번 나오지 않는다", () => {
    const picks = recommendAtLeast(catalog, ratings([[1, 2], [20, 1]]), 10);
    const ids = picks.map((p) => p.title.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain(1);
    expect(ids).not.toContain(20);
    // 좋아하지 않은 장르(공포)의 작품으로는 채우지 않는다
    expect(ids).not.toContain(40);
  });

  it("c 방식만으로 충분하면 채우지 않는다", () => {
    expect(recommendAtLeast(catalog, liked, 1).map((p) => p.source)).toEqual(["similar"]);
  });

  it("좋아요 이상 준 작품이 없으면 추천도 없다", () => {
    expect(recommendAtLeast(catalog, ratings([[1, -1]]), 4)).toEqual([]);
    expect(recommendAtLeast(catalog, new Map(), 4)).toEqual([]);
  });

  it("기본 최소 개수는 100편이다", () => {
    expect(MIN_RECOMMENDATIONS).toBe(100);
  });
});
