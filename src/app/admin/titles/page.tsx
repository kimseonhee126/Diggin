import { Suspense } from "react";
import Loading from "@/app/admin/loading";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/users";
import { AdminHead, Poster, Tag } from "@/components/kit";
import { getCatalog, kindOf, label, moodsOf, nameOf, type Title } from "@/lib/catalog";

const PAGE = 20;
const needsCheck = (t: Title) => !t.synopsis_ko || !t.cast.length || t.tags.some((x) => !x.name_ko);

async function TitlesPage({ searchParams }: PageProps<"/admin/titles">) {
  await requireAdmin();
  const [sp, { titles }] = await Promise.all([searchParams, getCatalog()]);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(sp.q).trim().toLowerCase();
  const type = one(sp.type);
  const check = one(sp.check) === "1";
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const searched = q
    ? titles.filter((t) => [t.title_ko, t.title_en, ...t.cast.map(label)].some((s) => s?.toLowerCase().includes(q)))
    : titles;
  const list = searched.filter((t) => (!type || t.type === type) && (!check || needsCheck(t)));
  const rows = list.slice((page - 1) * PAGE, page * PAGE);
  const href = (p: Record<string, string | number>) => `?${new URLSearchParams({ ...(q && { q }), ...(type && { type }), ...(check && { check: "1" }), ...p } as Record<string, string>)}`;

  const tabs = [
    { label: "전체", value: "", n: searched.length },
    { label: "시리즈", value: "Show", n: searched.filter((t) => t.type === "Show").length },
    { label: "영화", value: "Movie", n: searched.filter((t) => t.type === "Movie").length },
  ];

  return (
    <>
      <AdminHead title="작품 데이터" sub={`작품 ${titles.length.toLocaleString()}편을 모았어요`} />

      <div className="flex items-center gap-3">
        <form className="relative flex-1">
          <Search className="absolute top-1/2 left-4 size-4 -translate-y-1/2 text-subtle" />
          <Input name="q" defaultValue={one(sp.q)} placeholder="제목이나 출연자로 찾기" className="h-12 rounded-2xl border-0 bg-card pl-11 text-[15px]" />
          {type && <input type="hidden" name="type" value={type} />}
        </form>
        <div className="grid h-12 w-[330px] grid-cols-3 gap-1 rounded-2xl bg-card p-1">
          {tabs.map((t) => (
            <Link key={t.label} href={href({ type: t.value, page: 1 })} className={`flex items-center justify-center rounded-xl text-sm ${type === t.value ? "bg-muted font-bold" : "text-muted-foreground"}`}>
              <span className="truncate">
                {t.label} {t.n.toLocaleString()}
              </span>
            </Link>
          ))}
        </div>
        <Button asChild variant={check ? "default" : "white"} className="h-12 w-[150px]">
          <Link href={href({ check: check ? "" : "1", page: 1 })}>확인 필요만 보기</Link>
        </Button>
      </div>

      <div className="rounded-3xl bg-card px-7 py-3">
        {/* table-fixed + 열 너비 고정: 제목이나 태그가 길어도 열이 밀리지 않는다 */}
        <Table className="table-fixed">
          <colgroup>
            <col />
            <col className="w-20" />
            <col className="w-20" />
            <col className="w-20" />
            <col className="w-[280px]" />
            <col className="w-20" />
          </colgroup>
          <TableHeader>
            <TableRow className="text-[13px]">
              <TableHead>작품</TableHead>
              <TableHead>유형</TableHead>
              <TableHead>연도</TableHead>
              <TableHead>등급</TableHead>
              <TableHead>분위기</TableHead>
              <TableHead className="text-right">출연</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t) => (
              <TableRow key={t.id} className="h-16 text-sm">
                <TableCell>
                  <Link href={`/titles/${t.id}`} className="flex items-center gap-3">
                    <Poster title={t} className="w-7 rounded-md" sizes="28px" />
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{nameOf(t)}</span>
                      <span className="block truncate text-xs text-subtle">{t.title_en}</span>
                    </span>
                  </Link>
                </TableCell>
                <TableCell>{kindOf(t)}</TableCell>
                <TableCell>{t.year ?? "-"}</TableCell>
                <TableCell>{t.certification ?? "-"}</TableCell>
                <TableCell>
                  <div className="flex gap-1.5 overflow-hidden">
                    {moodsOf(t).slice(0, 2).map((m) => (
                      <Tag key={m.id} className="max-w-32">{label(m)}</Tag>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-right">{t.cast.length}명</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {rows.length === 0 && <p className="py-12 text-center text-[15px] text-muted-foreground">조건에 맞는 작품이 없어요. 검색어나 필터를 바꿔 보세요</p>}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[13px] text-muted-foreground">
          {list.length.toLocaleString()}편 중 {rows.length ? `${(page - 1) * PAGE + 1}-${(page - 1) * PAGE + rows.length}번째` : "0편"}
        </p>
        <div className="flex gap-2">
          <Button asChild variant="white" className="w-16" aria-disabled={page <= 1}>
            <Link href={href({ page: Math.max(1, page - 1) })}>이전</Link>
          </Button>
          <Button asChild variant="white" className="w-16" aria-disabled={page * PAGE >= list.length}>
            <Link href={href({ page: page * PAGE >= list.length ? page : page + 1 })}>다음</Link>
          </Button>
        </div>
      </div>
    </>
  );
}

// URL 값(params, searchParams)을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page(props: PageProps<"/admin/titles">) {
  return (
    <Suspense fallback={<Loading />}>
      <TitlesPage {...props} />
    </Suspense>
  );
}
