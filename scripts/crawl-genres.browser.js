// 특정 장르만 더 모으는 크롤러. 로그인된 netflix.com 탭(개발자 도구 콘솔)에 붙여 넣는다. scripts/collect-server.mjs 가 켜져 있어야 한다.
// 이미 모은 작품 중 목표 장르 작품의 "비슷한 작품"을 따라가며, 목표 장르에 해당하는 작품만 저장하고 그 작품의 비슷한 작품만 다시 따라간다.
// 설정: window.__CRAWL_TARGETS = ["sf", "horror", "docu", "anime"], window.__CRAWL_GOAL = 600 (장르별 목표 작품 수)
// 진행 상황: window.__crawlGenres, 멈추기: window.__crawlGenres.stop = true

// src/lib/genres.ts 의 GENRE_GROUPS 와 같은 규칙(scripts/crawl-genres.test.ts 가 둘이 같은지 확인한다)
const GENRE_WORDS = {
  romance: ["로맨"],
  action: ["액션"],
  sf: ["SF", "판타지"],
  thriller: ["미스터리", "스릴러", "범죄"],
  comedy: ["코미디"],
  horror: ["호러"],
  docu: ["다큐"],
  reality: ["리얼리티"],
  anime: ["애니"],
};

// 한국어 장르 이름 목록이 목표 장르 중 어디에 해당하는지. 애니메이션은 다른 장르보다 먼저 판단한다.
function targetGroupsOf(genreNames, targets) {
  const has = (words) => genreNames.some((n) => words.some((w) => n.includes(w)));
  if (has(GENRE_WORDS.anime)) return targets.includes("anime") ? ["anime"] : [];
  return targets.filter((k) => k !== "anime" && has(GENRE_WORDS[k]));
}

if (typeof module !== "undefined") module.exports = { GENRE_WORDS, targetGroupsOf };

if (typeof window !== "undefined" && window.netflix) {
  (async () => {
    const TARGETS = window.__CRAWL_TARGETS ?? ["sf", "horror", "docu", "anime"];
    const GOAL = window.__CRAWL_GOAL ?? 600;
    const DELAY_MS = 1000;
    const BATCH = 25;
    const SINK = "http://127.0.0.1:4949";
    const TEMPLATE = {
      operationName: "DetailModal",
      variables: {
        provideCanonicalEntityView: true, loceEnabled: true, includeUnlockButton: false, minimizeUnlockButtonEvidence: false,
        opaqueImageFormat: "WEBP", transparentImageFormat: "WEBP", videoMerchEnabled: true, fetchPromoVideoOverride: false,
        hasPromoVideoOverride: false, promoVideoId: 0, videoMerchContext: "BROWSE", isLiveEpisodic: false,
        includeCroppedLogo: false, artworkContext: {}, textEvidenceUiContext: "ODP", unifiedEntityId: "",
      },
      extensions: { persistedQuery: { id: "cd8d121e-2997-4cfa-acf7-8e569fbde276", version: 102 } },
    };
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    // 네트워크 오류는 잠깐 기다렸다 다시 시도한다(한 번 끊겨도 수집 전체가 멈추지 않게)
    const safeFetch = async (url, opts) => {
      for (let a = 0; ; a++) {
        try { return await fetch(url, opts); } catch (e) { if (a >= 5) throw e; await sleep(10000 * (a + 1)); }
      }
    };
    async function detail(id, locale) {
      const body = structuredClone(TEMPLATE);
      body.variables.unifiedEntityId = `Video:${id}`;
      for (let attempt = 0; attempt < 3; attempt++) {
        const r = await safeFetch("/graphql", {
          method: "POST", credentials: "include",
          headers: { "content-type": "application/json", "x-netflix.context.locales": locale, "x-netflix.context.operation-name": "DetailModal" },
          body: JSON.stringify(body),
        });
        if (r.ok) {
          const j = await r.json();
          if (j.errors?.some((e) => /PersistedQuery/i.test(e.message))) throw new Error("PersistedQueryNotFound: TEMPLATE 을 다시 잡아야 해요");
          return j.data?.unifiedEntities?.[0] ?? null;
        }
        await sleep(5000 * (attempt + 1));
      }
      return null;
    }
    const merge = (en = [], ko = [], extra = () => ({})) => {
      const koName = new Map(ko.map((x) => [x.id, x.name]));
      return en.map((x) => ({ id: x.id, name_en: x.name, name_ko: koName.get(x.id) ?? null, ...extra(x) }));
    };
    const people = (e) => (e?.edges ?? []).map((x) => ({ id: x.node.personId, name: x.node.name }));
    const genres = (e) => (e?.genreTags?.edges ?? []).map((x) => ({ id: x.node.genreId, name: x.node.name }));
    const tags = (e) => (e?.moodTags ?? []).map((x) => ({ id: x.id, name: x.displayName, isMood: x.isMood }));
    const toRecord = (en, ko) => ({
      id: en.videoId, type: en.__typename, title_en: en.title, title_ko: ko?.title ?? null,
      synopsis_en: en.contextualSynopsis?.text ?? null, synopsis_ko: ko?.contextualSynopsis?.text ?? null,
      year: en.latestYear ?? en.releaseYear ?? null, release_date: en.broadcastInfo?.releaseDate ?? null,
      runtime_sec: en.runtimeSec ?? null, season_count: en.seasons?.totalCount ?? null,
      maturity_level: en.contentAdvisory?.maturityLevel ?? null, certification: en.contentAdvisory?.certificationValue ?? null,
      genres: merge(genres(en), genres(ko)), tags: merge(tags(en), tags(ko), (x) => ({ is_mood: x.isMood })),
      cast: merge(people(en.cast), people(ko?.cast)), creators: merge(people(en.creators), people(ko?.creators)),
      directors: merge(people(en.directors), people(ko?.directors)), writers: merge(people(en.writers), people(ko?.writers)),
      similar_ids: (en.similars ?? []).map((s) => s.videoId),
      boxart_url: en.boxartHighRes?.url ?? en.boxart?.url ?? null, story_art_url: en.storyArt?.url ?? null,
      collected_at: new Date().toISOString(),
    });
    const flush = async (buf) => {
      if (buf.length) await safeFetch(SINK, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(buf.splice(0)) });
    };

    const state = (window.__crawlGenres = { counts: {}, saved: 0, skipped: 0, queued: 0, error: null, stop: false, finished: false });
    const seen = new Set();
    const queue = [];
    const enqueue = (id) => { if (id && !seen.has(id)) { seen.add(id); queue.push(id); } };

    // 이미 모은 작품: 목표 장르별 개수를 세고, 목표 장르 작품의 비슷한 작품부터 따라간다
    const existing = await (await safeFetch(SINK)).json();
    for (const k of TARGETS) state.counts[k] = 0;
    for (const t of existing) seen.add(t.id);
    for (const t of existing) {
      const groups = targetGroupsOf(t.genres ?? [], TARGETS);
      for (const g of groups) state.counts[g]++;
      if (groups.length) t.similar_ids?.forEach(enqueue);
    }
    const need = () => TARGETS.filter((k) => state.counts[k] < GOAL);

    const buf = [];
    try {
      while (queue.length && need().length && !state.stop) {
        const id = queue.shift();
        state.queued = queue.length;
        const en = await detail(id, "en-US");
        const ko = en && (await detail(id, "ko-KR"));
        const rec = en?.title ? toRecord(en, ko) : null;
        // 아직 목표에 못 미친 장르에 해당하는 작품만 저장하고, 그 작품의 비슷한 작품만 따라간다
        const groups = rec ? targetGroupsOf(rec.genres.map((g) => g.name_ko ?? ""), need()) : [];
        if (groups.length) {
          for (const g of targetGroupsOf(rec.genres.map((x) => x.name_ko ?? ""), TARGETS)) state.counts[g]++;
          rec.similar_ids.forEach(enqueue);
          buf.push(rec);
          state.saved++;
          if (buf.length >= BATCH) await flush(buf);
        } else state.skipped++;
        await sleep(DELAY_MS);
      }
    } catch (e) {
      state.error = String(e);
    } finally {
      await flush(buf);
      state.finished = true;
    }
  })();
}
