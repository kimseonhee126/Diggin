import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeCatalog, makeTitle } from "@/test/fixtures";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@/lib/db", () => ({ query }));

import { MAX_QUERY_LENGTH, SearchUnavailableError, searchTitles } from "@/lib/search";

const catalog = makeCatalog([makeTitle(1), makeTitle(2), makeTitle(3)]);
const fetchMock = vi.fn();

beforeEach(() => {
  query.mockReset();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const ollamaReturns = (v: number[]) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ embeddings: [v] }), { status: 200 }));

describe("searchTitles: 문장으로 작품 찾기", () => {
  it("검색어를 임베딩으로 바꿔, 코사인 거리가 가까운 작품을 순서대로 돌려준다", async () => {
    ollamaReturns([0.1, 0.2]);
    query.mockResolvedValueOnce([
      { title_id: 3, similarity: 0.62 },
      { title_id: 1, similarity: 0.55 },
    ]);
    const results = await searchTitles(catalog, "  비 오는 날 보기 좋은 잔잔한 영화  ");
    expect(results.map((r) => [r.title.id, r.similarity])).toEqual([
      [3, 0.62],
      [1, 0.55],
    ]);
    // 앞뒤 공백은 빼고 보낸다. 모델을 30분 동안 띄워 둬서 다음 검색이 느려지지 않게 한다.
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({ model: "bge-m3", input: "비 오는 날 보기 좋은 잔잔한 영화", keep_alive: "30m" });
    expect(query.mock.calls[0][1]).toEqual(["[0.1,0.2]", "bge-m3", 40]);
  });

  it("모은 작품에 없는 ID 는 건너뛴다", async () => {
    ollamaReturns([1]);
    query.mockResolvedValueOnce([{ title_id: 999, similarity: 0.9 }, { title_id: 2, similarity: 0.5 }]);
    expect((await searchTitles(catalog, "아무거나")).map((r) => r.title.id)).toEqual([2]);
  });

  it("검색어가 비어 있으면 임베딩도 DB 도 부르지 않는다", async () => {
    expect(await searchTitles(catalog, "   ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it(`검색어는 ${200}자까지만 쓴다`, async () => {
    ollamaReturns([1]);
    query.mockResolvedValueOnce([]);
    await searchTitles(catalog, "가".repeat(500));
    expect(MAX_QUERY_LENGTH).toBe(200);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).input).toHaveLength(200);
  });

  it("임베딩 서버(Ollama)가 꺼져 있거나 오류면 SearchUnavailableError 를 던진다", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(searchTitles(catalog, "스릴러")).rejects.toBeInstanceOf(SearchUnavailableError);
    fetchMock.mockResolvedValueOnce(new Response("model not found", { status: 404 }));
    await expect(searchTitles(catalog, "스릴러")).rejects.toBeInstanceOf(SearchUnavailableError);
    expect(query).not.toHaveBeenCalled();
  });
});
