// Paste into a logged-in netflix.com tab (DevTools console) while scripts/collect-server.mjs runs.
// Crawls title details (en + ko) via Netflix's internal GraphQL, following "similars" BFS.
// Progress: window.__crawl. Stop: window.__crawl.stop = true.
(() => {
  const MAX = window.__CRAWL_MAX ?? 2000;
  const DELAY_MS = 1000; // per title (2 requests: en + ko)
  const BATCH = 25;
  const SINK = 'http://127.0.0.1:4949';

  // Captured from the web app's DetailModal request. Persisted query id changes when Netflix ships a new build;
  // if requests start failing with PersistedQueryNotFound, recapture it from a DetailModal request.
  const TEMPLATE = {
    operationName: 'DetailModal',
    variables: {
      provideCanonicalEntityView: true, loceEnabled: true, includeUnlockButton: false, minimizeUnlockButtonEvidence: false,
      opaqueImageFormat: 'WEBP', transparentImageFormat: 'WEBP', videoMerchEnabled: true, fetchPromoVideoOverride: false,
      hasPromoVideoOverride: false, promoVideoId: 0, videoMerchContext: 'BROWSE', isLiveEpisodic: false,
      includeCroppedLogo: false, artworkContext: {}, textEvidenceUiContext: 'ODP', unifiedEntityId: '',
    },
    extensions: { persistedQuery: { id: 'cd8d121e-2997-4cfa-acf7-8e569fbde276', version: 102 } },
  };

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  async function detail(id, locale) {
    const body = structuredClone(TEMPLATE);
    body.variables.unifiedEntityId = `Video:${id}`;
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch('/graphql', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-netflix.context.locales': locale, 'x-netflix.context.operation-name': 'DetailModal' },
        body: JSON.stringify(body),
      });
      if (r.ok) {
        const j = await r.json();
        if (j.errors?.some(e => /PersistedQuery/i.test(e.message))) throw new Error('PersistedQueryNotFound: recapture TEMPLATE');
        return j.data?.unifiedEntities?.[0] ?? null;
      }
      await sleep(5000 * (attempt + 1)); // 429 / 5xx backoff
    }
    return null;
  }

  // Merge two localized lists by id into [{id, name_en, name_ko, ...extra}]
  const merge = (en = [], ko = [], extra = () => ({})) => {
    const koName = new Map(ko.map(x => [x.id, x.name]));
    return en.map(x => ({ id: x.id, name_en: x.name, name_ko: koName.get(x.id) ?? null, ...extra(x) }));
  };
  const people = e => (e?.edges ?? []).map(x => ({ id: x.node.personId, name: x.node.name }));
  const genres = e => (e?.genreTags?.edges ?? []).map(x => ({ id: x.node.genreId, name: x.node.name }));
  const tags = e => (e?.moodTags ?? []).map(x => ({ id: x.id, name: x.displayName, isMood: x.isMood }));

  function toRecord(en, ko) {
    return {
      id: en.videoId,
      type: en.__typename, // Show | Movie
      title_en: en.title,
      title_ko: ko?.title ?? null,
      synopsis_en: en.contextualSynopsis?.text ?? null,
      synopsis_ko: ko?.contextualSynopsis?.text ?? null,
      year: en.latestYear ?? en.releaseYear ?? null,
      release_date: en.broadcastInfo?.releaseDate ?? null,
      runtime_sec: en.runtimeSec ?? null,
      season_count: en.seasons?.totalCount ?? null,
      maturity_level: en.contentAdvisory?.maturityLevel ?? null,
      certification: en.contentAdvisory?.certificationValue ?? null,
      genres: merge(genres(en), genres(ko)),
      tags: merge(tags(en), tags(ko), x => ({ is_mood: x.isMood })),
      cast: merge(people(en.cast), people(ko?.cast)),
      creators: merge(people(en.creators), people(ko?.creators)),
      directors: merge(people(en.directors), people(ko?.directors)),
      writers: merge(people(en.writers), people(ko?.writers)),
      similar_ids: (en.similars ?? []).map(s => s.videoId),
      boxart_url: en.boxartHighRes?.url ?? en.boxart?.url ?? null,
      story_art_url: en.storyArt?.url ?? null,
      collected_at: new Date().toISOString(),
    };
  }

  async function flush(buf) {
    if (!buf.length) return;
    await fetch(SINK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(buf.splice(0)) });
  }

  async function run() {
    const state = (window.__crawl = { done: 0, skipped: 0, queued: 0, error: null, stop: false, finished: false });
    const seen = new Set();
    const queue = [];
    const enqueue = id => { if (id && !seen.has(id)) { seen.add(id); queue.push(id); } };

    // resume: skip already collected, continue from their similars
    const existing = await (await fetch(SINK)).json();
    for (const t of existing) seen.add(t.id);
    for (const t of existing) t.similar_ids?.forEach(enqueue);
    state.done = existing.length;

    // seeds: every Show/Movie in the page's GraphQL cache
    for (const k of Object.keys(netflix.reactContext.models.graphql.data)) {
      const m = k.match(/^(Show|Movie):\{"videoId":(\d+)\}$/);
      if (m) enqueue(Number(m[2]));
    }

    const buf = [];
    try {
      while (queue.length && state.done < MAX && !state.stop) {
        const id = queue.shift();
        state.queued = queue.length;
        const en = await detail(id, 'en-US');
        const ko = en && (await detail(id, 'ko-KR'));
        if (en?.title) {
          const rec = toRecord(en, ko);
          rec.similar_ids.forEach(enqueue);
          buf.push(rec);
          state.done++;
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
  }

  run();
})();
