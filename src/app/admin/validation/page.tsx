import { Suspense } from "react";
import Loading from "@/app/admin/loading";
import { AdminHead, Panel, PanelTitle } from "@/components/kit";
import { SubmitButton } from "@/components/interactive";
import { runValidation } from "@/app/actions";
import { query } from "@/lib/db";
import { requireAdmin } from "@/lib/users";
import { overlapAt } from "@/lib/validation";

type Run = { id: number; name: string; weight_embedding: number; weight_similar: number; hit_rate_20: number | null; hit_rate_100: number | null; evaluated_users: number; holdouts: number; created_at: string };
const pct = (v: number | null) => (v === null ? "-" : `${Math.round(v * 100)}%`);

async function ValidationPage() {
  await requireAdmin();
  // 가장 최근 검증에서 만든 방식들(같은 검증은 1분 안에 저장된다)
  const runs = await query<Run>(
    `SELECT *, to_char(created_at AT TIME ZONE 'Asia/Seoul', 'MM월 DD일 HH24:MI') AS created_at FROM recommendation_runs
     WHERE created_at >= (SELECT max(created_at) FROM recommendation_runs) - interval '1 minute' ORDER BY id`,
  );
  const rows = runs.length
    ? await query<{ run_id: number; user_id: number; name: string; title_id: number }>(
        `SELECT r.run_id, r.user_id, u.name, r.title_id FROM recommendation_results r JOIN users u ON u.id = r.user_id
         WHERE r.run_id = ANY($1) ORDER BY r.run_id, r.user_id, r.rank`,
        [runs.map((r) => r.id)],
      )
    : [];
  const listOf = (runId: number, userId: number) => rows.filter((r) => r.run_id === runId && r.user_id === userId).map((r) => r.title_id);
  const users = [...new Map(rows.map((r) => [r.user_id, r.name])).entries()];

  return (
    <>
      <AdminHead
        title="중간검증"
        sub="좋아한 작품을 한 편씩 숨기고, 추천 안에서 다시 찾아내는지로 두 방식을 비교해요"
        action={
          <form action={runValidation}>
            <SubmitButton pendingText="검증 중이에요" className="w-[150px]">지금 검증하기</SubmitButton>
          </form>
        }
      />

      {runs.length < 2 ? (
        <Panel className="items-start">
          <PanelTitle title="아직 검증 결과가 없어요" sub="'지금 검증하기'를 누르면 평가가 있는 유저 모두로 두 방식을 비교해요. 1~2분 걸려요." />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            {runs.map((r) => (
              <Panel key={r.id} className="gap-3">
                <p className="truncate text-sm font-medium text-muted-foreground">{r.name}</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[13px] text-subtle">상위 20편 안에서 다시 찾음</p>
                    <p className="text-[32px] font-bold">{pct(r.hit_rate_20)}</p>
                  </div>
                  <div>
                    <p className="text-[13px] text-subtle">상위 100편 안에서 다시 찾음</p>
                    <p className="text-[32px] font-bold">{pct(r.hit_rate_100)}</p>
                  </div>
                </div>
                <p className="truncate text-[13px] text-muted-foreground">
                  가중치 a {Number(r.weight_embedding)} / c {Number(r.weight_similar)}, 유저 {r.evaluated_users}명, 숨겨 본 작품 {r.holdouts}편, {r.created_at}
                </p>
              </Panel>
            ))}
          </div>

          <Panel className="gap-2">
            <PanelTitle title="c 방식과 상위 20편이 얼마나 겹치나요" sub="겹친 수가 적을수록 c 방식(비슷한 작품)과 추천이 많이 달라진 거예요" />
            <div className="grid gap-x-4 border-b pb-2 text-[13px] text-subtle" style={{ gridTemplateColumns: `1fr repeat(${runs.length - 1}, 200px)` }}>
              <span>유저</span>
              {runs.slice(1).map((r) => (
                <span key={r.id} className="truncate text-right">{r.name}</span>
              ))}
            </div>
            {users.map(([id, name]) => {
              const [c, ...others] = runs.map((r) => listOf(r.id, id));
              return (
                <div key={id} className="grid h-12 items-center gap-x-4 text-[15px]" style={{ gridTemplateColumns: `1fr repeat(${others.length}, 200px)` }}>
                  <span className="truncate font-bold">{name}</span>
                  {others.map((o, i) => (
                    <span key={i} className="text-right">{overlapAt(c, o, 20)}편</span>
                  ))}
                </div>
              );
            })}
          </Panel>
        </>
      )}
    </>
  );
}

// 세션을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <ValidationPage />
    </Suspense>
  );
}
