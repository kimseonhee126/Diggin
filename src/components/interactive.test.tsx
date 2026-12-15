// @vitest-environment jsdom
import { renderStrict as render } from "@/test/render";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rateTitle, path, refresh } = vi.hoisted(() => ({ rateTitle: vi.fn(), path: { current: "/" }, refresh: vi.fn() }));
vi.mock("@/app/actions", () => ({ rateTitle, logout: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => path.current, useRouter: () => ({ refresh }) }));

import { AdminNav, RatingSegment, TopNav } from "@/components/interactive";

beforeEach(() => {
  vi.clearAllMocks();
  rateTitle.mockResolvedValue(undefined);
});

const option = (name: string) => screen.getByRole("radio", { name });
const checked = () => screen.getAllByRole("radio").filter((r) => r.getAttribute("aria-checked") === "true").map((r) => r.textContent);

describe("RatingSegment", () => {
  it("세 칸이 같은 너비(3열 그리드)라 무엇을 골라도 버튼 크기가 같다", () => {
    render(<RatingSegment />);
    expect(screen.getByRole("radiogroup", { name: "이 작품 평가" })).toHaveClass("grid", "grid-cols-3");
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["별로예요", "좋아요", "최고예요"]);
  });

  it("처음 값이 있으면 그 칸이 선택돼 있다", () => {
    render(<RatingSegment initial={2} />);
    expect(checked()).toEqual(["최고예요"]);
  });

  it("고르면 바로 저장하고, 다시 누르면 평가를 지운다", async () => {
    const user = userEvent.setup();
    render(<RatingSegment titleId={100} />);
    await user.click(option("좋아요"));
    expect(checked()).toEqual(["좋아요"]);
    await waitFor(() => expect(rateTitle).toHaveBeenLastCalledWith(100, 1, undefined));
    await user.click(option("좋아요"));
    await waitFor(() => expect(rateTitle).toHaveBeenLastCalledWith(100, null, undefined));
    expect(checked()).toEqual([]);
  });

  it("관리자가 가상 유저 평가를 고칠 때는 userId 를 함께 보낸다", async () => {
    const user = userEvent.setup();
    render(<RatingSegment titleId={100} userId={3} />);
    await user.click(option("별로예요"));
    await waitFor(() => expect(rateTitle).toHaveBeenLastCalledWith(100, -1, 3));
  });

  it("저장에 실패하면 이전 선택으로 되돌린다", async () => {
    rateTitle.mockRejectedValueOnce(new Error("DB 오류"));
    const user = userEvent.setup();
    render(<RatingSegment titleId={100} initial={1} />);
    await user.click(option("최고예요"));
    await waitFor(() => expect(checked()).toEqual(["좋아요"]));
  });

  it("refreshOnSave 면 저장에 성공한 뒤 화면을 다시 불러온다(추천과 %가 바로 바뀜)", async () => {
    const user = userEvent.setup();
    render(<RatingSegment titleId={100} refreshOnSave />);
    await user.click(option("최고예요"));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(rateTitle.mock.invocationCallOrder[0]).toBeLessThan(refresh.mock.invocationCallOrder[0]);
  });

  it("저장에 실패하면 화면을 다시 불러오지 않는다", async () => {
    rateTitle.mockRejectedValueOnce(new Error("DB 오류"));
    const user = userEvent.setup();
    render(<RatingSegment titleId={100} refreshOnSave />);
    await user.click(option("좋아요"));
    await waitFor(() => expect(checked()).toEqual([]));
    expect(refresh).not.toHaveBeenCalled();
  });

  it("refreshOnSave 가 없으면 저장만 하고 화면은 그대로 둔다(평가하기 화면에서 다음 작품이 밀리지 않게)", async () => {
    const user = userEvent.setup();
    render(<RatingSegment titleId={100} />);
    await user.click(option("좋아요"));
    await waitFor(() => expect(rateTitle).toHaveBeenCalled());
    expect(refresh).not.toHaveBeenCalled();
  });

  it("titleId 가 없으면 저장하지 않고 onChange 만 알린다(취향 시작하기용)", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<RatingSegment onChange={onChange} />);
    await user.click(option("최고예요"));
    expect(onChange).toHaveBeenCalledWith(2);
    expect(rateTitle).not.toHaveBeenCalled();
  });
});

describe("TopNav", () => {
  it("메뉴는 홈, 찾기, 평가하기, 내 취향 순서다", () => {
    path.current = "/search";
    render(<TopNav user={{ name: "범죄극 마니아", image: null, admin: false, actingAs: false }} />);
    const menu = screen.getAllByRole("listitem").map((li) => li.querySelector("a")!);
    expect(menu.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["홈", "/"],
      ["찾기", "/search"],
      ["평가하기", "/rate"],
      ["내 취향", "/me"],
    ]);
    expect(screen.getByRole("link", { name: "찾기" })).toHaveClass("font-bold");
  });

  const base = { name: "범죄극 마니아", image: null, admin: false, actingAs: false };

  it("지금 화면의 메뉴만 굵게 표시한다", () => {
    path.current = "/rate";
    render(<TopNav user={base} />);
    expect(screen.getByRole("link", { name: "평가하기" })).toHaveClass("font-bold");
    expect(screen.getByRole("link", { name: "홈" })).not.toHaveClass("font-bold");
  });

  it("일반 유저는 이름을 눌러도 가상 유저 고르기로 가지 않는다", () => {
    render(<TopNav user={base} />);
    expect(screen.queryByRole("link", { name: /범죄극 마니아/ })).toBeNull();
    expect(screen.getByRole("button", { name: "로그아웃" })).toBeInTheDocument();
  });

  it("관리자는 이름을 눌러 가상 유저 고르기로 가고, 가상 유저로 보는 중이면 표시한다", () => {
    render(<TopNav user={{ ...base, admin: true, actingAs: true }} />);
    expect(screen.getByRole("link", { name: /범죄극 마니아/ })).toHaveAttribute("href", "/users");
    expect(screen.getByText("가상 유저")).toBeInTheDocument();
  });

  it("긴 이름은 잘라서 보여주도록 최대 너비와 말줄임이 걸려 있다", () => {
    render(<TopNav user={{ ...base, name: "아주아주아주아주아주아주 긴 카카오 닉네임" }} />);
    const nameEl = screen.getByText("아주아주아주아주아주아주 긴 카카오 닉네임");
    expect(nameEl).toHaveClass("truncate");
    expect(nameEl.parentElement).toHaveClass("max-w-64");
  });

  it("프로필 사진이 없으면 이름 첫 글자를 보여준다", () => {
    render(<TopNav user={base} />);
    expect(screen.getByText("범")).toBeInTheDocument();
  });
});

describe("AdminNav", () => {
  it("메뉴는 수집 현황, 작품 데이터, 가상 유저, 추천 점검, 중간검증 순서다", () => {
    path.current = "/admin";
    render(<AdminNav />);
    expect(screen.getAllByRole("link").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["수집 현황", "/admin"],
      ["작품 데이터", "/admin/titles"],
      ["가상 유저", "/admin/users"],
      ["추천 점검", "/admin/recommendations"],
      ["중간검증", "/admin/validation"],
    ]);
  });

  it("지금 화면의 메뉴만 강조한다", () => {
    path.current = "/admin/titles";
    render(<AdminNav />);
    expect(screen.getByRole("link", { name: "작품 데이터" })).toHaveClass("font-bold");
    expect(screen.getByRole("link", { name: "수집 현황" })).not.toHaveClass("font-bold");
  });
});
