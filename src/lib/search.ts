import { query } from "@/lib/db";
import { EMBEDDING_MODEL, toVectorLiteral } from "@/lib/embedding";
import type { Catalog } from "@/lib/catalog";

// 자연어로 찾기: 검색 문장을 작품과 같은 모델(bge-m3)로 임베딩해, 코사인 거리가 가까운 작품을 찾는다.
export const MAX_QUERY_LENGTH = 200;
const LIMIT = 40;
const OLLAMA = process.env.OLLAMA_URL ?? "http://localhost:11434";

export class SearchUnavailableError extends Error {}

async function embedQuery(text: string): Promise<number[]> {
  let res: Response;
  try {
    // keep_alive: 모델을 30분 띄워 둔다. 내려가 있으면 첫 검색이 몇 초 걸린다.
    res = await fetch(`${OLLAMA}/api/embed`, { method: "POST", body: JSON.stringify({ model: EMBEDDING_MODEL, input: text, keep_alive: "30m" }) });
  } catch (e) {
    throw new SearchUnavailableError("임베딩 서버에 연결할 수 없어요", { cause: e });
  }
  if (!res.ok) throw new SearchUnavailableError(`임베딩 서버 오류 ${res.status}`);
  return (await res.json()).embeddings[0];
}

export async function searchTitles(catalog: Catalog, raw: string) {
  const text = raw.trim().slice(0, MAX_QUERY_LENGTH);
  if (!text) return [];
  const vector = await embedQuery(text);
  const rows = await query<{ title_id: number; similarity: number }>(
    `SELECT title_id, 1 - (embedding <=> $1::vector) AS similarity FROM title_embeddings
     WHERE model = $2 ORDER BY embedding <=> $1::vector LIMIT $3`,
    [toVectorLiteral(vector), EMBEDDING_MODEL, LIMIT],
  );
  return rows.flatMap((r) => {
    const title = catalog.byId.get(r.title_id);
    return title ? [{ title, similarity: r.similarity }] : [];
  });
}
