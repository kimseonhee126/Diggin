import { describe, expect, it } from "vitest";
import { embeddingText } from "./embedding-text.mjs";

const base = {
  title_ko: "시그널",
  title_en: "Signal",
  type: "SHOW",
  latest_year: 2016,
  genres: ["드라마", "범죄 사건을 다루는 콘텐츠"],
  moods: ["긴장감 넘치는", "어두운"],
  cast: ["김혜수", "이제훈", "조진웅", "a", "b", "c"],
  synopsis_ko: "무전기로 과거와 연결된 형사들이 미제 사건을 푼다.",
  synopsis_en: "Detectives solve cold cases.",
};

describe("embeddingText: 임베딩에 넣을 작품 설명 만들기", () => {
  it("제목, 유형과 연도, 장르, 분위기, 출연(최대 5명), 줄거리를 줄마다 적는다", () => {
    expect(embeddingText(base)).toBe(
      [
        "제목: 시그널 (Signal)",
        "유형: 시리즈, 2016년",
        "장르: 드라마, 범죄 사건을 다루는 콘텐츠",
        "분위기: 긴장감 넘치는, 어두운",
        "출연: 김혜수, 이제훈, 조진웅, a, b",
        "줄거리: 무전기로 과거와 연결된 형사들이 미제 사건을 푼다.",
      ].join("\n"),
    );
  });

  it("한국어가 없으면 영어 제목과 영어 줄거리를 쓴다", () => {
    const text = embeddingText({ ...base, title_ko: null, synopsis_ko: null });
    expect(text).toContain("제목: Signal\n");
    expect(text).toContain("줄거리: Detectives solve cold cases.");
  });

  it("비어 있는 항목은 줄째 뺀다", () => {
    const text = embeddingText({ ...base, type: "MOVIE", latest_year: null, moods: [], cast: [], synopsis_ko: null, synopsis_en: null });
    expect(text).toBe(["제목: 시그널 (Signal)", "유형: 영화", "장르: 드라마, 범죄 사건을 다루는 콘텐츠"].join("\n"));
  });
});
