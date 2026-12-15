// @vitest-environment jsdom
import { renderStrict as render } from "@/test/render";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeTitle, mood } from "@/test/fixtures";

vi.mock("next/image", async () => ({ default: (await import("@/test/mocks")).FakeImage }));

import { EXAMPLES, SearchView } from "@/app/(user)/search/search-view";

const results = [
  { title: makeTitle(1, { title_ko: "태풍이 지나가고", tags: [mood(1, "진심 어린")] }), similarity: 0.59 },
  { title: makeTitle(2, { title_ko: "퍼펙트 데이즈" }), similarity: 0.55 },
];

describe("SearchView (찾기 화면)", () => {
  it("검색창은 검색어를 담은 GET 폼이라, 자바스크립트 없이도 주소(?q=)로 검색된다", () => {
    render(<SearchView q="비 오는 날" results={results} error={false} />);
    const input = screen.getByRole("searchbox", { name: "보고 싶은 분위기" });
    expect(input).toHaveValue("비 오는 날");
    expect(input).toHaveAttribute("name", "q");
    expect(input.closest("form")).toHaveAttribute("action", "/search");
  });

  it("검색어 예시를 누르면 그 문장으로 검색한다", () => {
    render(<SearchView q="" results={[]} error={false} />);
    const first = screen.getByRole("link", { name: EXAMPLES[0] });
    expect(first).toHaveAttribute("href", `/search?q=${encodeURIComponent(EXAMPLES[0])}`);
  });

  it("검색어가 없으면 결과 대신 안내만 보여준다", () => {
    render(<SearchView q="" results={[]} error={false} />);
    expect(screen.queryByRole("heading", { name: /가까운 작품/ })).toBeNull();
  });

  it("결과는 검색어와 가까운 순서로 보여주고, 분위기 태그를 배지로 단다", () => {
    render(<SearchView q="비 오는 날" results={results} error={false} />);
    expect(screen.getByRole("heading", { name: "‘비 오는 날’에 가까운 작품" })).toBeInTheDocument();
    expect(screen.getByText("2편")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /태풍이 지나가고|퍼펙트 데이즈/ }).map((a) => a.getAttribute("href"))).toEqual(["/titles/1", "/titles/2"]);
    expect(screen.getByText("진심 어린")).toBeInTheDocument();
  });

  it("결과가 없으면 다른 표현을 써 보라고 안내한다", () => {
    render(<SearchView q="없는 말" results={[]} error={false} />);
    expect(screen.getByText("가까운 작품을 찾지 못했어요. 다른 표현으로 적어 보세요")).toBeInTheDocument();
  });

  it("검색 엔진이 꺼져 있으면 무엇을 하면 되는지 알려준다", () => {
    render(<SearchView q="스릴러" results={[]} error />);
    expect(screen.getByRole("alert")).toHaveTextContent("지금은 검색할 수 없어요");
  });
});
