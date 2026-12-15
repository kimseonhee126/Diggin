import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import { GENRE_GROUPS } from "@/lib/genres";

// 브라우저에 붙여 넣는 스크립트라 import 를 못 쓴다. 대신 같은 규칙을 갖고 있는지 테스트로 묶어 둔다.
const require = createRequire(import.meta.url);
const { GENRE_WORDS, targetGroupsOf } = require("./crawl-genres.browser.js") as {
  GENRE_WORDS: Record<string, string[]>;
  targetGroupsOf: (genreNames: string[], targets: string[]) => string[];
};

describe("crawl-genres.browser.js 장르 규칙", () => {
  it("앱의 GENRE_GROUPS 와 같은 단어 규칙을 쓴다(한쪽만 바뀌면 실패)", () => {
    expect(GENRE_WORDS).toEqual(Object.fromEntries(GENRE_GROUPS.map((g) => [g.key, [...g.words]])));
  });

  const targets = ["sf", "horror", "docu", "anime"];

  it("모으려는 장르(SF·판타지, 공포, 다큐, 애니)에 해당하면 그 장르를 돌려준다", () => {
    expect(targetGroupsOf(["SF 영화", "미국 작품"], targets)).toEqual(["sf"]);
    expect(targetGroupsOf(["호러 시리즈", "스릴러 시리즈"], targets)).toEqual(["horror"]);
    expect(targetGroupsOf(["다큐멘터리 영화"], targets)).toEqual(["docu"]);
  });

  it("애니메이션은 다른 장르와 상관없이 애니메이션으로만 센다", () => {
    expect(targetGroupsOf(["액션 애니", "SF & 판타지 애니"], targets)).toEqual(["anime"]);
  });

  it("모으려는 장르가 아니면 빈 배열(저장하지 않음)", () => {
    expect(targetGroupsOf(["로맨틱한 영화", "코미디 시리즈"], targets)).toEqual([]);
    expect(targetGroupsOf([], targets)).toEqual([]);
  });
});
