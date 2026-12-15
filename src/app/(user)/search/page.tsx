import { Suspense } from "react";
import Loading from "@/app/(user)/loading";
import { getCatalog } from "@/lib/catalog";
import { SearchUnavailableError, searchTitles } from "@/lib/search";
import { currentUser } from "@/lib/users";
import { SearchView } from "./search-view";

async function SearchPage({ searchParams }: PageProps<"/search">) {
  const [sp, catalog] = await Promise.all([searchParams, getCatalog(), currentUser()]);
  const q = (typeof sp.q === "string" ? sp.q : "").trim();
  let results: Awaited<ReturnType<typeof searchTitles>> = [];
  let error = false;
  try {
    results = await searchTitles(catalog, q);
  } catch (e) {
    if (!(e instanceof SearchUnavailableError)) throw e;
    error = true;
  }
  return <SearchView q={q} results={results} error={error} />;
}

// URL 값(searchParams)과 세션을 읽는 부분은 Suspense 안에서 기다린다(Next 16 즉시 이동 규칙)
export default function Page(props: PageProps<"/search">) {
  return (
    <Suspense fallback={<Loading />}>
      <SearchPage {...props} />
    </Suspense>
  );
}
