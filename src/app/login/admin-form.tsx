"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminLogin } from "@/app/actions";

// 관리자 앱(5001)의 로그인 화면에서만 쓴다
export function AdminLoginForm() {
  const [error, action, pending] = useActionState(adminLogin, undefined);
  return (
    <form action={action} className="flex flex-col gap-2">
      <Input name="loginId" autoComplete="username" placeholder="아이디" aria-label="아이디" required className="h-11 rounded-xl" />
      <Input name="password" type="password" autoComplete="current-password" placeholder="비밀번호" aria-label="비밀번호" required className="h-11 rounded-xl" />
      {/* 오류 문장 자리를 미리 잡아 두어 문장이 나타나도 버튼이 밀리지 않는다 */}
      <p role="alert" className="h-5 truncate text-[13px] text-destructive">{error}</p>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "확인 중" : "관리자로 로그인"}
      </Button>
    </form>
  );
}
