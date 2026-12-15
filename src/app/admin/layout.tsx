import Link from "next/link";
import { AdminNav } from "@/components/interactive";
import { logout } from "@/app/actions";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="grid min-h-screen grid-cols-[248px_1fr]">
      <aside className="flex flex-col gap-6 bg-card px-4 py-7">
        <div className="flex items-center gap-2 px-3">
          <Link href="/" className="text-[19px] font-bold text-primary">diggin</Link>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-secondary-foreground">관리자</span>
        </div>
        <AdminNav />
        <form action={logout} className="mt-auto px-3">
          <button className="text-sm text-subtle hover:text-foreground">로그아웃</button>
        </form>
      </aside>
      <main className="flex min-w-0 flex-col gap-6 px-12 pt-10 pb-20">{children}</main>
    </div>
  );
}
