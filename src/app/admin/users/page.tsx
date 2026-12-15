import { Suspense } from "react";
import Loading from "@/app/admin/loading";
import Link from "next/link";
import { AdminHead, Initial, Panel, PanelTitle, Poster, ShareBar } from "@/components/kit";
import { RatingSegment } from "@/components/interactive";
import { getCatalog, label, metaOf, nameOf, tasteOf } from "@/lib/catalog";
import { ratingsOf, requireAdmin, virtualUsers } from "@/lib/users";

async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  await requireAdmin();
  const [sp, catalog, users] = await Promise.all([searchParams, getCatalog(), virtualUsers()]);
  const user = users.find((u) => String(u.id) === sp.u) ?? users[0];
  if (!user) return <AdminHead title="가상 유저" sub="가상 유저가 없어요. ./db/init.sh 로 seed 를 넣어 주세요" />;
  const ratings = await ratingsOf(user.id);
  const taste = tasteOf(catalog, ratings);

  return (
    <>
      <AdminHead title="가상 유저" sub="취향을 정해 둔 가상 유저로 추천을 시험해요" />

      <div className="grid grid-cols-[340px_1fr] items-start gap-4">
        <Panel className="gap-1 p-3">
          {users.map((u) => {
            const n = u.rated;
            return (
              <Link key={u.id} href={`?u=${u.id}`} className={`flex h-[60px] items-center gap-3 rounded-xl px-3 ${u.id === user.id ? "bg-muted" : "hover:bg-muted"}`}>
                <Initial name={u.name} />
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-bold">{u.name}</span>
                  <span className="block truncate text-[13px] text-subtle">{n ? `평가 ${n}편` : "아직 평가가 없어요"}</span>
                </span>
              </Link>
            );
          })}
        </Panel>

        <div className="flex min-w-0 flex-col gap-4">
          <Panel>
            <div className="flex items-center gap-4">
              <Initial name={user.name} className="size-12 text-base" />
              <div className="min-w-0">
                <h2 className="truncate text-[22px] font-bold">{user.name}</h2>
                <p className="truncate text-[13px] text-subtle">평가 {ratings.size}편</p>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <p className="text-[13px] text-subtle">취향 설명</p>
              <p className="min-h-12 rounded-xl bg-muted px-4 py-3 text-[15px]">{user.persona}</p>
            </div>
          </Panel>

          <Panel>
            <PanelTitle title="취향" />
            {taste.moods.length ? (
              <div className="grid grid-cols-4 gap-4">
                {taste.moods.slice(0, 4).map((m) => (
                  <ShareBar key={m.item.id} label={label(m.item)} share={m.share} />
                ))}
              </div>
            ) : (
              <p className="text-[15px] text-muted-foreground">평가가 쌓이면 취향이 보여요</p>
            )}
          </Panel>

          <Panel className="gap-2">
            <PanelTitle title={`평가 기록 ${ratings.size}편`} />
            {[...ratings].map(([id, r]) => {
              const t = catalog.byId.get(id)!;
              return (
                <div key={id} className="flex h-[68px] items-center gap-3">
                  <Poster title={t} className="w-9 rounded-md" sizes="36px" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-bold">{nameOf(t)}</p>
                    <p className="truncate text-[13px] text-subtle">
                      {t.title_en}, {metaOf(t)}
                    </p>
                  </div>
                  <RatingSegment initial={r} titleId={id} userId={user.id} className="h-10" />
                </div>
              );
            })}
          </Panel>
        </div>
      </div>
    </>
  );
}

// URL 값(params, searchParams)을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page(props: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<Loading />}>
      <AdminUsersPage {...props} />
    </Suspense>
  );
}
