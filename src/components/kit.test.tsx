// @vitest-environment jsdom
import { renderStrict as render } from "@/test/render";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeTitle } from "@/test/fixtures";

vi.mock("next/image", async () => ({ default: (await import("@/test/mocks")).FakeImage }));

import { Poster, ShareBar, Tag, TitleCard, TitleRow } from "@/components/kit";

const LONG = "제목이 아주아주아주아주아주아주아주아주 길어서 한 줄에 다 들어가지 않는 작품";

describe("글자 길이가 달라도 크기가 변하지 않게", () => {
  it("Tag: 높이와 최대 너비가 고정이고 글자는 말줄임된다", () => {
    render(<Tag>{LONG}</Tag>);
    const text = screen.getByText(LONG);
    expect(text).toHaveClass("truncate");
    expect(text.parentElement).toHaveClass("h-8", "max-w-48");
  });

  it("Poster: 2:3 비율 고정이고, 이미지가 없으면 제목으로 자리를 채운다", () => {
    const { container, rerender } = render(<Poster title={makeTitle(1, { title_ko: LONG })} />);
    expect(container.firstChild).toHaveClass("aspect-[2/3]", "w-full", "shrink-0");
    expect(screen.getByText(LONG)).toHaveClass("truncate");

    rerender(<Poster title={makeTitle(1, { boxart_url: "https://example.com/a.webp" })} />);
    expect(screen.getByRole("img", { name: "작품 1" })).toHaveAttribute("src", "https://example.com/a.webp");
  });

  it("TitleCard: 제목과 메타는 한 줄 말줄임, 배지 자리는 높이를 미리 잡아 둔다", () => {
    const { container } = render(<TitleCard title={makeTitle(5, { title_ko: LONG })} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "/titles/5");
    const name = container.querySelectorAll("p")[0];
    expect(name).toHaveTextContent(LONG);
    expect(name).toHaveClass("truncate");
    // 매칭률이 없어도 배지 자리(h-8)는 남아 카드 높이가 같다
    expect(container.querySelector(".h-8")).toBeEmptyDOMElement();
  });

  it("TitleCard: 마우스를 올리면 포스터 테두리와 제목 색이 바뀐다", () => {
    const { container } = render(<TitleCard title={makeTitle(5)} />);
    expect(container.querySelector(".aspect-\\[2\\/3\\]")).toHaveClass("group-hover:ring-2", "group-hover:ring-primary/40");
    expect(container.querySelectorAll("p")[0]).toHaveClass("group-hover:text-primary-strong");
  });

  it("TitleCard: 매칭률을 주황 배지로 보여준다", () => {
    render(<TitleCard title={makeTitle(5)} match={91} />);
    expect(screen.getByText("취향과 91%")).toBeInTheDocument();
  });

  it("TitleRow: 값 칸 너비가 고정이라 값 글자 수가 달라도 정렬이 유지된다", () => {
    render(<TitleRow title={LONG} sub="2020년 시리즈" value="최고예요" />);
    expect(screen.getByText(LONG)).toHaveClass("truncate");
    expect(screen.getByText("최고예요")).toHaveClass("w-20", "shrink-0");
  });

  it("ShareBar: 비율만큼 막대를 채우고, 숫자 칸 너비는 고정이다", () => {
    const { container } = render(<ShareBar label="긴장감 넘치는" share={36} />);
    expect(screen.getByText("36%")).toHaveClass("w-12", "shrink-0");
    expect(container.querySelector("[style]")).toHaveStyle({ width: "36%" });
  });
});
