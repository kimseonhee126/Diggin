import pg from "pg";
import { describe, expect, it } from "vitest";
import { INT8_ARRAY } from "@/lib/db"; // 불러오면 타입 변환 설정이 등록된다(연결은 하지 않음)

describe("DB 값 변환", () => {
  it("BIGINT 는 숫자로 받는다", () => {
    expect(pg.types.getTypeParser(20)("81234567")).toBe(81234567);
  });

  it("BIGINT 배열(similar_ids)도 숫자 배열로 받는다 (문자열이면 추천이 전부 비는 버그 회귀 테스트)", () => {
    expect(pg.types.getTypeParser(INT8_ARRAY)("{81234567,70195800}")).toEqual([81234567, 70195800]);
    expect(pg.types.getTypeParser(INT8_ARRAY)("{}")).toEqual([]);
  });
});
