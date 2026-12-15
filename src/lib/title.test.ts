import { describe, expect, it } from "vitest";
import { makeTitle, mood, named } from "@/test/fixtures";
import { detailMetaOf, kindOf, label, metaOf, moodsOf, nameOf, synopsisOf, toCard } from "@/lib/title";

describe("작품 표시용 함수", () => {
  it("한국어 제목이 없으면 영어 제목을 보여준다", () => {
    expect(nameOf(makeTitle(1))).toBe("작품 1");
    expect(nameOf(makeTitle(1, { title_ko: null }))).toBe("Title 1");
  });

  it("한국어 이름이 없으면 영어 이름을 보여준다", () => {
    expect(label(named(1, "범죄"))).toBe("범죄");
    expect(label(named(1, null, "Crime"))).toBe("Crime");
  });

  it("줄거리는 한국어, 영어, 빈 문자열 순서로 고른다", () => {
    expect(synopsisOf(makeTitle(1))).toBe("줄거리 1");
    expect(synopsisOf(makeTitle(1, { synopsis_ko: null }))).toBe("Synopsis 1");
    expect(synopsisOf(makeTitle(1, { synopsis_ko: null, synopsis_en: null }))).toBe("");
  });

  it("유형과 연도를 한 줄로 만든다", () => {
    expect(kindOf(makeTitle(1, { type: "Movie" }))).toBe("영화");
    expect(metaOf(makeTitle(1, { year: 2016 }))).toBe("2016년 시리즈");
    expect(metaOf(makeTitle(1, { year: null }))).toBe("연도 미상년 시리즈");
  });

  it("상세 정보는 시즌 수 또는 상영 시간과 관람 등급을 붙인다", () => {
    expect(detailMetaOf(makeTitle(1, { season_count: 2, certification: "19" }))).toBe("2020년 시리즈, 시즌 2개, 19세 이상");
    expect(detailMetaOf(makeTitle(1, { type: "Movie", season_count: null, runtime_sec: 7260, certification: "ALL" }))).toBe("2020년 영화, 121분, 전체 관람가");
    expect(detailMetaOf(makeTitle(1, { season_count: null, certification: null }))).toBe("2020년 시리즈");
  });

  it("toCard: 카드에 필요한 값(제목, 유형, 연도, 포스터)만 남겨 브라우저로 보내는 양을 줄인다", () => {
    const full = makeTitle(1, { type: "Movie", year: 2016, boxart_url: "https://x/a.webp", cast: [named(1, "배우")], tags: [mood(1, "어두운")], similar_ids: [2, 3] });
    const card = toCard(full);
    expect([nameOf(card), metaOf(card), card.boxart_url]).toEqual(["작품 1", "2016년 영화", "https://x/a.webp"]);
    expect([card.cast, card.tags, card.similar_ids, card.synopsis_ko, card.synopsis_en]).toEqual([[], [], [], null, null]);
  });

  it("분위기 태그만 골라낸다", () => {
    const t = makeTitle(1, { tags: [mood(1, "어두운"), { ...named(2, "도서 원작"), is_mood: false }] });
    expect(moodsOf(t).map(label)).toEqual(["어두운"]);
  });
});
