// @vitest-environment jsdom
import { renderStrict as render } from "@/test/render";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeTitle } from "@/test/fixtures";

vi.mock("next/image", async () => ({ default: (await import("@/test/mocks")).FakeImage }));

import { HomeGrid } from "@/app/(user)/home-grid";

const picks = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ title: makeTitle(i + 1), match: 90 - (i % 50), source: (i < n - 3 ? "similar" : "genre") as "similar" | "genre" }));
const cards = () => screen.queryAllByRole("link");

describe("HomeGrid (이런 작품도 잘 맞아요)", () => {
  it("처음엔 20편을 보여주고, '20편 더 보기'로 20편씩 늘린다", async () => {
    const user = userEvent.setup();
    render(<HomeGrid picks={picks(45)} />);
    expect(cards()).toHaveLength(20);
    await user.click(screen.getByRole("button", { name: "20편 더 보기" }));
    expect(cards()).toHaveLength(40);
    // 남은 수가 20편보다 적으면 남은 만큼만 적는다
    await user.click(screen.getByRole("button", { name: "5편 더 보기" }));
    expect(cards()).toHaveLength(45);
    expect(screen.queryByRole("button", { name: /더 보기/ })).toBeNull();
  });

  it("'더 보기' 버튼에 아래 화살표가 있다(글자는 버튼 이름에서 빠진다)", () => {
    render(<HomeGrid picks={picks(45)} />);
    const button = screen.getByRole("button", { name: "20편 더 보기" });
    const icon = button.querySelector("svg.lucide-chevron-down");
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });

  it("전체 개수를 제목에 보여준다", () => {
    render(<HomeGrid picks={picks(120)} />);
    expect(screen.getByText("이런 작품도 잘 맞아요")).toBeInTheDocument();
    expect(screen.getByText("120편")).toBeInTheDocument();
  });

  it("비슷한 작품으로 찾은 건 매칭률, 장르로 채운 건 '좋아한 장르' 배지를 단다", async () => {
    const user = userEvent.setup();
    render(<HomeGrid picks={picks(23)} />);
    expect(screen.getByText("취향과 90%")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "3편 더 보기" }));
    expect(screen.getAllByText("좋아한 장르")).toHaveLength(3);
  });
});
