// @vitest-environment jsdom
import { renderStrict as render } from "@/test/render";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeTitle } from "@/test/fixtures";

const { finishOnboarding } = vi.hoisted(() => ({ finishOnboarding: vi.fn() }));
vi.mock("@/app/actions", () => ({ finishOnboarding }));
vi.mock("next/image", async () => ({ default: (await import("@/test/mocks")).FakeImage }));

import { StartFlow } from "@/app/start/start-flow";

// 작품 3 은 로맨스와 추리·스릴러 두 장르에 모두 들어 있다
const t = (id: number) => makeTitle(id, { title_ko: `작품 ${id}` });
const groups = [
  { key: "romance", label: "로맨스", titles: [t(1), t(2), t(3)] },
  { key: "thriller", label: "추리·스릴러", titles: [t(3), t(4), t(5), t(6)] },
  { key: "anime", label: "애니메이션", titles: [t(7), t(8)] },
];

beforeEach(() => vi.clearAllMocks());

const tab = (name: string) => screen.getByRole("tab", { name });
const poster = (name: string) => screen.getByRole("button", { name });
const isPicked = (name: string) => poster(name).getAttribute("aria-pressed") === "true";
const finish = () => screen.getByRole("button", { name: "추천 받기" });

describe("취향 시작하기: 장르별로 본 작품 고르기", () => {
  it("장르 탭을 보여주고, 첫 장르의 작품부터 보인다", () => {
    render(<StartFlow groups={groups} />);
    expect(screen.getAllByRole("tab").map((x) => x.textContent)).toEqual(["로맨스", "추리·스릴러", "애니메이션"]);
    expect(tab("로맨스")).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual(["작품 1", "작품 2", "작품 3"]);
  });

  it("포스터를 누르면 고르고(좋아요), 다시 누르면 해제된다", async () => {
    const user = userEvent.setup();
    render(<StartFlow groups={groups} />);
    await user.click(poster("작품 1"));
    await user.click(poster("작품 2"));
    expect([isPicked("작품 1"), isPicked("작품 2")]).toEqual([true, true]);
    expect(screen.getByText("2편 골랐어요")).toBeInTheDocument();
    await user.click(poster("작품 1"));
    expect(isPicked("작품 1")).toBe(false);
    expect(screen.getByText("1편 골랐어요")).toBeInTheDocument();
  });

  it("탭을 바꿔도 고른 작품은 그대로이고, 두 장르에 있는 작품은 양쪽에서 같이 선택돼 보인다", async () => {
    const user = userEvent.setup();
    render(<StartFlow groups={groups} />);
    await user.click(poster("작품 3"));
    await user.click(tab("추리·스릴러"));
    expect(tab("추리·스릴러")).toHaveAttribute("aria-selected", "true");
    expect(isPicked("작품 3")).toBe(true);
    await user.click(poster("작품 4"));
    await user.click(tab("로맨스"));
    expect(isPicked("작품 3")).toBe(true);
    expect(screen.getByText("2편 골랐어요")).toBeInTheDocument();
  });

  it("5편을 고르기 전에는 '추천 받기'를 누를 수 없고, 남은 수를 알려준다", async () => {
    const user = userEvent.setup();
    render(<StartFlow groups={groups} />);
    expect(finish()).toBeDisabled();
    for (const n of [1, 2, 3]) await user.click(poster(`작품 ${n}`));
    expect(screen.getByText("2편 더 고르면 추천을 볼 수 있어요")).toBeInTheDocument();
    await user.click(tab("애니메이션"));
    await user.click(poster("작품 7"));
    await user.click(poster("작품 8"));
    expect(finish()).toBeEnabled();
  });

  it("'추천 받기'를 누르면 고른 작품 ID 를 한 번에 저장한다", async () => {
    const user = userEvent.setup();
    render(<StartFlow groups={groups} />);
    for (const n of [1, 2, 3]) await user.click(poster(`작품 ${n}`));
    await user.click(tab("애니메이션"));
    for (const n of [7, 8]) await user.click(poster(`작품 ${n}`));
    await user.click(finish());
    expect(finishOnboarding).toHaveBeenCalledTimes(1);
    expect([...finishOnboarding.mock.calls[0][0]].sort((a: number, b: number) => a - b)).toEqual([1, 2, 3, 7, 8]);
  });

  it("긴 작품 제목도 카드 크기를 바꾸지 않는다(말줄임)", () => {
    const long = "아주 길고 긴 작품 제목이 들어와도 카드 크기는 그대로 유지돼야 해요";
    render(<StartFlow groups={[{ key: "romance", label: "로맨스", titles: [makeTitle(1, { title_ko: long })] }]} />);
    // 이미지가 없으면 포스터 자리와 카드 아래 두 곳에 제목이 나온다. 둘 다 말줄임이어야 한다.
    const texts = within(poster(long)).getAllByText(long);
    expect(texts.length).toBeGreaterThan(0);
    for (const el of texts) expect(el).toHaveClass("truncate");
  });

  describe("한 장르에 작품이 많을 때(10편씩 페이지)", () => {
    const big = [
      { key: "romance", label: "로맨스", titles: Array.from({ length: 25 }, (_, i) => t(100 + i)) },
      { key: "anime", label: "애니메이션", titles: Array.from({ length: 12 }, (_, i) => t(200 + i)) },
    ];
    const shown = () => within(screen.getByRole("tabpanel")).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    const page = (n: number) => screen.getByRole("button", { name: `${n}쪽` });

    it("한 번에 10편만 보여주고, 쪽 번호로 넘긴다", async () => {
      const user = userEvent.setup();
      render(<StartFlow groups={big} />);
      expect(shown()).toHaveLength(10);
      expect(shown()[0]).toBe("작품 100");
      expect(screen.getAllByRole("button", { name: /^\d+쪽$/ }).map((b) => b.textContent)).toEqual(["1", "2", "3"]);
      expect(page(1)).toHaveAttribute("aria-current", "page");
      await user.click(page(3));
      expect(shown()).toEqual(["작품 120", "작품 121", "작품 122", "작품 123", "작품 124"]);
      expect(page(3)).toHaveAttribute("aria-current", "page");
    });

    it("마지막 쪽에 작품이 10편보다 적어도 빈 자리를 채워 높이가 바뀌지 않는다", async () => {
      const user = userEvent.setup();
      render(<StartFlow groups={big} />);
      await user.click(page(3));
      const panel = screen.getByRole("tabpanel");
      expect(shown()).toHaveLength(5);
      expect(panel.querySelectorAll("[data-slot=empty-card]")).toHaveLength(5);
    });

    it("장르 탭을 바꾸면 1쪽부터 보인다", async () => {
      const user = userEvent.setup();
      render(<StartFlow groups={big} />);
      await user.click(page(2));
      await user.click(tab("애니메이션"));
      expect(shown()[0]).toBe("작품 200");
      expect(page(1)).toHaveAttribute("aria-current", "page");
    });

    it("쪽을 넘겨도 고른 작품은 유지되고, 고를 수 있는 개수에 제한이 없다", async () => {
      const user = userEvent.setup();
      render(<StartFlow groups={big} />);
      for (const n of [100, 101, 102, 103, 104, 105, 106, 107, 108, 109]) await user.click(poster(`작품 ${n}`));
      await user.click(page(2));
      for (const n of [110, 111]) await user.click(poster(`작품 ${n}`));
      await user.click(page(1));
      expect(isPicked("작품 100")).toBe(true);
      expect(screen.getByText("12편 골랐어요")).toBeInTheDocument();
    });
  });

  it("작품이 많아 스크롤해도 고른 수와 '추천 받기'는 화면 아래에 붙어 있다", () => {
    render(<StartFlow groups={groups} />);
    const bar = finish().closest("[data-slot=start-footer]");
    expect(bar).toHaveClass("sticky", "bottom-0");
  });

  it("마우스를 올리면 고르지 않은 포스터에 옅은 테두리와 체크 색이 보인다", () => {
    render(<StartFlow groups={groups} />);
    const card = poster("작품 1");
    expect(card.querySelector(".aspect-\\[2\\/3\\]")).toHaveClass("group-hover:ring-2", "group-hover:ring-primary/40");
    // 체크 배지(오른쪽 위). 이미지가 없을 때 나오는 제목 글자도 absolute 라서 위치 클래스로 집는다
    expect(card.querySelector("span.top-2.right-2")).toHaveClass("group-hover:bg-primary/70");
    // 탭도 마우스를 올리면 배경이 바뀐다(선택 안 된 탭)
    expect(tab("추리·스릴러")).toHaveClass("hover:bg-primary-weak");
  });
});
