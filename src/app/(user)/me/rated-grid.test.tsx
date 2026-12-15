// @vitest-environment jsdom
import { renderStrict as render } from "@/test/render";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeTitle } from "@/test/fixtures";

vi.mock("next/image", async () => ({ default: (await import("@/test/mocks")).FakeImage }));

import { RatedGrid } from "@/app/(user)/me/rated-grid";

// 최고예요 3편, 좋아요 7편, 별로예요 2편 = 12편
const rated = [
  ...[1, 2, 3].map((id) => ({ title: makeTitle(id), rating: 2 as const })),
  ...[4, 5, 6, 7, 8, 9, 10].map((id) => ({ title: makeTitle(id), rating: 1 as const })),
  ...[11, 12].map((id) => ({ title: makeTitle(id), rating: -1 as const })),
];
const cards = () => screen.queryAllByRole("link");

describe("RatedGrid (내가 평가한 작품)", () => {
  it("'더 보기' 버튼에 아래 화살표가 있다", () => {
    render(<RatedGrid rated={rated} />);
    expect(screen.getByRole("button", { name: "2편 더 보기" }).querySelector("svg.lucide-chevron-down")).not.toBeNull();
  });

  it("처음엔 10편만 보여주고, '더 보기'로 나머지를 연다", async () => {
    const user = userEvent.setup();
    render(<RatedGrid rated={rated} />);
    expect(screen.getByText("내가 평가한 작품 12편")).toBeInTheDocument();
    expect(cards()).toHaveLength(10);
    await user.click(screen.getByRole("button", { name: "2편 더 보기" }));
    expect(cards()).toHaveLength(12);
    expect(screen.queryByRole("button", { name: /더 보기/ })).toBeNull();
  });

  it("평가별로 거르면 그 평가를 준 작품만 남고 배지도 맞게 붙는다", async () => {
    const user = userEvent.setup();
    render(<RatedGrid rated={rated} />);
    await user.click(screen.getByRole("radio", { name: "최고예요" }));
    expect(cards().map((a) => a.getAttribute("href"))).toEqual(["/titles/1", "/titles/2", "/titles/3"]);
    await user.click(screen.getByRole("radio", { name: "별로예요" }));
    expect(cards()).toHaveLength(2);
    expect(screen.getAllByText("별로예요").length).toBeGreaterThanOrEqual(2);
  });

  it("해당 평가가 하나도 없으면 안내 문장을 보여준다", async () => {
    const user = userEvent.setup();
    render(<RatedGrid rated={rated.filter((r) => r.rating !== -1)} />);
    await user.click(screen.getByRole("radio", { name: "별로예요" }));
    expect(screen.getByText("이 평가를 준 작품이 아직 없어요")).toBeInTheDocument();
  });

  it("거르기 버튼은 4칸 고정 그리드라 고른 항목이 바뀌어도 너비가 같다", () => {
    render(<RatedGrid rated={rated} />);
    expect(screen.getByRole("radiogroup")).toHaveClass("grid", "grid-cols-4", "w-[340px]");
  });
});
