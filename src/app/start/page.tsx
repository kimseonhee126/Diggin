import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCatalog, toCard } from "@/lib/catalog";
import { titlesByGroup } from "@/lib/genres";
import { skipOnboarding } from "@/app/actions";
import { StartFlow } from "./start-flow";

export default async function StartPage() {
  const catalog = await getCatalog();
  // 장르마다 많이 언급되는(인기) 작품 40편씩. 브라우저에는 카드에 필요한 값만 보낸다.
  const groups = titlesByGroup(catalog.popular).map((g) => ({ ...g, titles: g.titles.map(toCard) }));

  return (
    <>
      <header className="bg-card">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-4">
          <Link href="/" className="text-[19px] font-bold text-primary">diggin</Link>
          <form action={skipOnboarding}>
            <Button variant="link">나중에 할게요</Button>
          </form>
        </div>
      </header>
      <main className="flex justify-center px-4 pt-14 pb-24">
        <StartFlow groups={groups} />
      </main>
    </>
  );
}
