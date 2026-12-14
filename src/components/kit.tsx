import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { metaOf, nameOf, type Title } from "@/lib/title";

// 흰 카드. 안쪽 여백은 내용 길이와 상관없이 항상 28px.
export function Panel({ className, ...props }: React.ComponentProps<"section">) {
  return <section className={cn("flex min-w-0 flex-col gap-5 rounded-3xl bg-card p-7", className)} {...props} />;
}

export function PanelTitle({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 className="truncate text-[19px] font-bold leading-7">{title}</h2>
        {sub && <p className="truncate text-[13px] text-subtle">{sub}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

// 글자 길이가 달라도 칩 높이와 최대 너비가 고정되고, 넘치면 말줄임.
export function Tag({ children, variant = "default", className }: { children: React.ReactNode; variant?: "default" | "selected" | "primary" | "highlight"; className?: string }) {
  return (
    <Badge variant={variant} className={cn("max-w-48", className)}>
      <span className="truncate">{children}</span>
    </Badge>
  );
}

// 2:3 비율 고정. 이미지가 없거나 깨져도 크기는 그대로.
export function Poster({ title, className, sizes = "200px" }: { title: Title; className?: string; sizes?: string }) {
  return (
    <div className={cn("relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-xl bg-thumb", className)}>
      {title.boxart_url ? (
        // ponytail: 넷플릭스 CDN 이미지를 그대로 쓴다(최적화 서버를 거치지 않음)
        <Image src={title.boxart_url} alt={nameOf(title)} fill sizes={sizes} unoptimized className="object-cover" />
      ) : (
        <span className="absolute inset-x-2 bottom-2 truncate text-xs font-medium text-secondary-foreground">{nameOf(title)}</span>
      )}
    </div>
  );
}

export function TitleCard({ title, match, badge }: { title: Title; match?: number; badge?: React.ReactNode }) {
  return (
    <Link href={`/titles/${title.id}`} className="group flex min-w-0 flex-col gap-1.5 rounded-xl outline-offset-4">
      {/* 마우스를 올리면 옅은 테두리. ring 은 바깥 그림자라 카드 크기를 바꾸지 않는다 */}
      <Poster title={title} className="transition-shadow group-hover:ring-2 group-hover:ring-primary/40" />
      <p className="mt-1 truncate text-[15px] font-bold group-hover:text-primary-strong">{nameOf(title)}</p>
      <p className="truncate text-[13px] text-subtle">{metaOf(title)}</p>
      <div className="h-8">{badge ?? (match !== undefined && <Tag variant="highlight">취향과 {match}%</Tag>)}</div>
    </Link>
  );
}

export function ShareBar({ label, share, tone = "primary" }: { label: string; share: number; tone?: "primary" | "highlight" | "subtle" }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3 text-[15px]">
        <span className="truncate font-bold">{label}</span>
        <span className="w-12 shrink-0 text-right font-bold text-primary">{share}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full", tone === "primary" && "bg-primary", tone === "highlight" && "bg-highlight", tone === "subtle" && "bg-subtle")}
          style={{ width: `${share}%` }}
        />
      </div>
    </div>
  );
}

// 작은 포스터 + 두 줄 글 + 오른쪽 값. 값 칸은 폭이 고정이라 글자 수가 달라도 정렬이 유지된다.
export function TitleRow({ title, sub, value, href, poster, lead }: { title: string; sub: string; value?: React.ReactNode; href?: string; poster?: Title; lead?: React.ReactNode }) {
  const body = (
    <>
      <div className="grid w-11 shrink-0 place-items-center">{poster ? <Poster title={poster} sizes="44px" className="rounded-lg" /> : lead}</div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-bold">{title}</p>
        <p className="truncate text-[13px] text-subtle">{sub}</p>
      </div>
      {value !== undefined && <div className="w-20 shrink-0 text-right text-sm font-bold text-highlight">{value}</div>}
    </>
  );
  const cls = "flex h-[78px] items-center gap-3 rounded-xl px-1";
  return href ? <Link href={href} className={cn(cls, "hover:bg-muted")}>{body}</Link> : <div className={cls}>{body}</div>;
}

export function Initial({ name, className }: { name: string; className?: string }) {
  return <span className={cn("grid size-10 shrink-0 place-items-center rounded-full bg-primary-weak text-sm font-bold text-primary-strong", className)}>{name[0]}</span>;
}

export function AdminHead({ title, sub, action }: { title: string; sub: string; action?: React.ReactNode }) {
  return (
    <div className="flex min-h-[74px] items-end justify-between gap-6">
      <div className="min-w-0">
        <h1 className="text-[26px] font-bold leading-9">{title}</h1>
        <p className="truncate text-[15px] text-muted-foreground">{sub}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
