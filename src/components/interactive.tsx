"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { logout, rateTitle } from "@/app/actions";

const MENU = [
  { href: "/", label: "홈" },
  { href: "/search", label: "찾기" },
  { href: "/rate", label: "평가하기" },
  { href: "/me", label: "내 취향" },
];

export function TopNav({ user }: { user: { name: string; image: string | null; admin: boolean; actingAs: boolean } }) {
  const path = usePathname();
  const avatar = user.image ? (
    // eslint-disable-next-line @next/next/no-img-element -- 카카오 프로필 이미지는 크기가 작아 최적화 없이 그대로 쓴다
    <img src={user.image} alt="" className="size-8 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-weak text-[13px] text-primary-strong">{user.name[0]}</span>
  );
  const who = (
    <>
      {avatar}
      <span className="truncate">{user.name}</span>
      {user.actingAs && <span className="shrink-0 rounded-full bg-highlight-weak px-2 py-0.5 text-xs text-highlight">가상 유저</span>}
    </>
  );
  return (
    <header className="sticky top-0 z-10 bg-card">
      <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-6 px-4">
        <nav className="flex items-center gap-10">
          <Link href="/" className="text-[19px] font-bold text-primary">diggin</Link>
          <ul className="flex gap-7">
            {MENU.map((m) => (
              <li key={m.href}>
                <Link href={m.href} className={cn("text-[15px]", path === m.href ? "font-bold text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {m.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 items-center gap-4">
          {/* 관리자만 가상 유저 고르기로 들어간다 */}
          {user.admin ? (
            <Link href="/users" className="flex max-w-64 items-center gap-2 text-[15px] font-bold">
              {who}
              <ChevronRight className="size-4 shrink-0 text-subtle" />
            </Link>
          ) : (
            <span className="flex max-w-64 items-center gap-2 text-[15px] font-bold">{who}</span>
          )}
          <form action={logout}>
            <button className="shrink-0 text-sm text-subtle hover:text-foreground">로그아웃</button>
          </form>
        </div>
      </div>
    </header>
  );
}

const ADMIN_MENU = [
  { href: "/admin", label: "수집 현황" },
  { href: "/admin/titles", label: "작품 데이터" },
  { href: "/admin/users", label: "가상 유저" },
  { href: "/admin/recommendations", label: "추천 점검" },
  { href: "/admin/validation", label: "중간검증" },
];

export function AdminNav() {
  const path = usePathname();
  return (
    <ul className="flex flex-col gap-1">
      {ADMIN_MENU.map((m) => (
        <li key={m.href}>
          <Link
            href={m.href}
            className={cn("flex h-11 items-center rounded-xl px-3 text-[15px]", path === m.href ? "bg-muted font-bold" : "text-secondary-foreground hover:bg-muted")}
          >
            {m.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export const RATINGS = [
  { value: "-1", label: "별로예요" },
  { value: "1", label: "좋아요" },
  { value: "2", label: "최고예요" },
];

// 세 칸 너비가 같고 고정이라, 무엇을 고르든 버튼 크기가 변하지 않는다.
// titleId 를 주면 고르는 즉시 DB 에 저장하고, 저장에 실패하면 이전 선택으로 되돌린다.
// refreshOnSave 면 저장에 성공한 뒤 화면을 다시 불러와 추천과 매칭률을 새 평가로 다시 계산한다(홈, 작품 상세).
export function RatingSegment({ initial, className, onChange, titleId, userId, refreshOnSave = false }: { initial?: number; className?: string; onChange?: (v: number | undefined) => void; titleId?: number; userId?: number; refreshOnSave?: boolean }) {
  const [value, setValue] = useState(initial ? String(initial) : "");
  const [, startTransition] = useTransition();
  const router = useRouter();
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => {
        const prev = value;
        setValue(v);
        onChange?.(v ? Number(v) : undefined);
        if (titleId !== undefined)
          startTransition(async () => {
            try {
              await rateTitle(titleId, v ? Number(v) : null, userId);
              if (refreshOnSave) router.refresh();
            } catch {
              setValue(prev);
            }
          });
      }}
      spacing={1}
      className={cn("grid h-12 w-[264px] grid-cols-3 rounded-2xl bg-muted p-1", className)}
      aria-label="이 작품 평가"
    >
      {RATINGS.map((r) => (
        <ToggleGroupItem
          key={r.value}
          value={r.value}
          className="h-full w-full rounded-xl text-sm text-muted-foreground hover:bg-card/60 data-[state=on]:bg-card data-[state=on]:font-bold data-[state=on]:text-foreground data-[state=on]:shadow-sm"
        >
          {r.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}

// 서버 액션 폼의 제출 버튼. 처리 중에는 문구를 바꾸고 다시 누르지 못하게 한다.
export function SubmitButton({ children, pendingText, className }: { children: React.ReactNode; pendingText: string; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className={className}>
      {pending ? pendingText : children}
    </Button>
  );
}
