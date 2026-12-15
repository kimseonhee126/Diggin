import { Suspense } from "react";
import Loading from "@/app/admin/loading";
import { ChevronRight } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { requireAdmin } from "@/lib/users";
import { AdminHead, Panel, PanelTitle, Tag, TitleRow } from "@/components/kit";
import { getCatalog, kindOf, nameOf } from "@/lib/catalog";

const TARGET = 5100; // ponytail: 지금 수집 목표. 목표가 바뀌면 여기만 고친다.
const time = (iso: string) => new Date(iso).toLocaleTimeString("ko-KR", { timeZone: "Asia/Seoul", hour: "2-digit", minute: "2-digit", hour12: false });

async function CollectPage() {
  await requireAdmin();
  const { titles } = await getCatalog();
  const recent = [...titles].sort((a, b) => b.collected_at.localeCompare(a.collected_at));
  const shows = titles.filter((t) => t.type === "Show").length;
  const percent = Math.min(100, Math.round((100 * titles.length) / TARGET));
  const tagsWithoutKo = new Set(titles.flatMap((t) => t.tags.filter((x) => !x.name_ko).map((x) => x.id))).size;

  const stats = [
    { label: "시리즈", value: `${shows.toLocaleString()}편` },
    { label: "영화", value: `${(titles.length - shows).toLocaleString()}편` },
  ];
  const issues = [
    { title: "한국어 줄거리가 없어요", sub: "영어 줄거리로 대신 보여줘요", value: `${titles.filter((t) => !t.synopsis_ko).length}편` },
    { title: "출연 정보가 없어요", sub: "리얼리티와 다큐멘터리에 많아요", value: `${titles.filter((t) => !t.cast.length).length}편` },
    { title: "한국어 이름이 없는 태그", sub: "직접 이름을 붙여 주세요", value: `${tagsWithoutKo}개` },
  ];

  return (
    <>
      <AdminHead title="수집 현황" sub="넷플릭스 탭에서 작품을 모으고 있어요. 25편마다 저장해요." />

      <div className="grid grid-cols-[2fr_1fr_1fr] gap-4">
        <Panel className="gap-3">
          <p className="text-sm font-medium text-muted-foreground">모은 작품</p>
          <p className="flex items-baseline gap-2">
            <span className="text-[32px] font-bold">{titles.length.toLocaleString()}편</span>
            <span className="text-[13px] text-subtle">목표 {TARGET.toLocaleString()}편</span>
          </p>
          <Progress value={percent} className="h-2" />
          <p className="text-[13px] text-muted-foreground">
            {percent}% 모았어요. 마지막 저장은 {recent[0] ? time(recent[0].collected_at) : "-"}이에요
          </p>
        </Panel>
        {stats.map((s) => (
          <Panel key={s.label} className="gap-3">
            <p className="text-sm font-medium text-muted-foreground">{s.label}</p>
            <p className="text-[26px] font-bold">{s.value}</p>
          </Panel>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Panel className="gap-2">
          <PanelTitle title="확인이 필요해요" />
          {issues.map((i) => (
            <div key={i.title} className="flex h-[72px] items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold">{i.title}</p>
                <p className="truncate text-[13px] text-subtle">{i.sub}</p>
              </div>
              <Tag variant="highlight" className="w-20 justify-center">{i.value}</Tag>
              <ChevronRight className="size-4 text-subtle" />
            </div>
          ))}
        </Panel>
        <Panel className="gap-1">
          <PanelTitle title="방금 모은 작품" />
          {recent.slice(0, 5).map((t) => (
            <TitleRow key={t.id} poster={t} title={nameOf(t)} sub={`${t.title_en}, ${kindOf(t)}`} value={<span className="font-normal text-subtle">{time(t.collected_at)}</span>} />
          ))}
        </Panel>
      </div>
    </>
  );
}

// 세션을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <CollectPage />
    </Suspense>
  );
}
