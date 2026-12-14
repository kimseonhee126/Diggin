// @vitest-environment jsdom
import { renderStrict as render } from "@/test/render";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const { adminLogin } = vi.hoisted(() => ({ adminLogin: vi.fn() }));
vi.mock("@/app/actions", () => ({ adminLogin }));

import { AdminLoginForm } from "@/app/login/admin-form";

describe("AdminLoginForm", () => {
  it("입력한 아이디와 비밀번호를 보내고, 실패 문장을 보여준다", async () => {
    adminLogin.mockResolvedValue("아이디나 비밀번호가 맞지 않아요. 다시 확인해 주세요");
    const user = userEvent.setup();
    render(<AdminLoginForm />);
    const alert = screen.getByRole("alert");
    expect(alert).toBeEmptyDOMElement();
    // 오류 문장 자리를 미리 잡아 두어 버튼이 밀리지 않는다
    expect(alert).toHaveClass("h-5", "truncate");

    await user.type(screen.getByLabelText("아이디"), "admin");
    await user.type(screen.getByLabelText("비밀번호"), "secret");
    await user.click(screen.getByRole("button", { name: "관리자로 로그인" }));

    expect(await screen.findByText("아이디나 비밀번호가 맞지 않아요. 다시 확인해 주세요")).toBeInTheDocument();
    const form: FormData = adminLogin.mock.calls[0][1];
    expect([form.get("loginId"), form.get("password")]).toEqual(["admin", "secret"]);
  });

  it("비밀번호 칸은 가려서 입력받고, 두 칸 모두 필수다", () => {
    render(<AdminLoginForm />);
    expect(screen.getByLabelText("비밀번호")).toHaveAttribute("type", "password");
    expect(screen.getByLabelText("아이디")).toBeRequired();
    expect(screen.getByLabelText("비밀번호")).toBeRequired();
  });
});
