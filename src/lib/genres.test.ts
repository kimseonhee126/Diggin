import { describe, expect, it } from "vitest";
import { makeTitle, named } from "@/test/fixtures";
import { GENRE_GROUPS, groupsOf, titlesByGroup } from "@/lib/genres";

const withGenres = (id: number, ...names: string[]) => makeTitle(id, { genres: names.map((n, i) => named(id * 100 + i, n)) });

describe("GENRE_GROUPS", () => {
  it("유형(영화, 시리즈) 없이 장르만으로 9개를 둔다", () => {
    expect(GENRE_GROUPS.map((g) => g.label)).toEqual(["로맨스", "액션", "SF·판타지", "추리·스릴러", "코미디", "공포", "다큐멘터리", "예능", "애니메이션"]);
  });
});

describe("groupsOf: 넷플릭스 장르를 우리 장르로 묶기", () => {
  it("영화와 시리즈로 나뉜 같은 장르를 하나로 묶는다", () => {
    expect(groupsOf(withGenres(1, "로맨틱한 영화"))).toEqual(["romance"]);
    expect(groupsOf(withGenres(2, "로맨틱한 드라마"))).toEqual(["romance"]);
    expect(groupsOf(withGenres(3, "스릴러 시리즈"))).toEqual(["thriller"]);
    expect(groupsOf(withGenres(4, "미스터리 영화"))).toEqual(["thriller"]);
    expect(groupsOf(withGenres(5, "범죄 사건을 다루는 콘텐츠"))).toEqual(["thriller"]);
    expect(groupsOf(withGenres(6, "SF 영화"))).toEqual(["sf"]);
    expect(groupsOf(withGenres(7, "판타지 시리즈"))).toEqual(["sf"]);
    expect(groupsOf(withGenres(8, "호러 시리즈"))).toEqual(["horror"]);
    expect(groupsOf(withGenres(9, "경쟁 리얼리티 시리즈"))).toEqual(["reality"]);
    expect(groupsOf(withGenres(10, "다큐멘터리 영화"))).toEqual(["docu"]);
  });

  it("여러 장르를 가진 작품은 여러 장르에 들어간다(중복 없이, 정해진 순서로)", () => {
    expect(groupsOf(withGenres(1, "코미디 영화", "로맨틱 코미디 영화", "액션 & 어드벤처 영화"))).toEqual(["romance", "action", "comedy"]);
  });

  it("애니메이션은 다른 장르와 상관없이 애니메이션에만 들어간다(하이큐, 귀멸의 칼날)", () => {
    expect(groupsOf(withGenres(1, "액션 애니", "SF & 판타지 애니", "스포츠"))).toEqual(["anime"]);
    expect(groupsOf(withGenres(2, "애니 시리즈", "코미디 시리즈"))).toEqual(["anime"]);
  });

  it("나라, 너무 넓은 장르, 출처만 있으면 어디에도 넣지 않는다", () => {
    expect(groupsOf(withGenres(1, "미국 작품", "드라마", "도서 원작 영화", "한국 드라마"))).toEqual([]);
  });

  it("한국어 장르 이름이 없어도 오류 없이 건너뛴다", () => {
    expect(groupsOf(makeTitle(1, { genres: [named(1, null, "Romantic Movies")] }))).toEqual([]);
  });
});

describe("titlesByGroup: 장르별로 보여줄 작품", () => {
  const popular = [withGenres(1, "로맨틱한 영화"), withGenres(2, "액션 애니"), withGenres(3, "로맨틱한 드라마", "스릴러 영화"), withGenres(4, "로맨틱한 영화")];

  it("받은 순서(인기순)를 지키고 장르마다 최대 개수만큼 자른다", () => {
    const romance = titlesByGroup(popular, 2).find((g) => g.key === "romance")!;
    expect(romance.titles.map((t) => t.id)).toEqual([1, 3]);
  });

  it("개수를 정하지 않으면 장르마다 100편까지 담는다", () => {
    const many = Array.from({ length: 120 }, (_, i) => withGenres(i + 1, "로맨틱한 영화"));
    expect(titlesByGroup(many).find((g) => g.key === "romance")!.titles).toHaveLength(100);
  });

  it("작품이 하나도 없는 장르는 빼고, 장르 순서는 GENRE_GROUPS 를 따른다", () => {
    expect(titlesByGroup(popular, 10).map((g) => g.key)).toEqual(["romance", "thriller", "anime"]);
  });
});
