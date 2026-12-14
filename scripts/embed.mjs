// 작품 임베딩을 만들어 title_embeddings 에 저장한다(Ollama bge-m3).
// 이미 같은 설명으로 만든 작품은 건너뛰므로 여러 번 실행해도 된다. 작품을 더 모으고 seed 한 뒤 다시 실행하면 새 작품만 만든다.
// 실행: node --env-file=.env.local scripts/embed.mjs   (Ollama 가 켜져 있어야 한다: brew services start ollama)
import pg from "pg";
import { embeddingText } from "./embedding-text.mjs";

const MODEL = "bge-m3";
const BATCH = 32;
const OLLAMA = process.env.OLLAMA_URL ?? "http://localhost:11434";
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgres://diggin:diggin@localhost:5433/diggin" });

const names = (from, where = "") => `coalesce((SELECT array_agg(coalesce(x.name_ko, x.name_en) ORDER BY l.sort_order) FROM ${from} WHERE l.title_id = t.id ${where}), '{}')`;

await db.connect();
try {
  const { rows } = await db.query(
    `SELECT t.id, t.title_ko, t.title_en, t.type, t.latest_year, t.synopsis_ko, t.synopsis_en,
       ${names("title_genres l JOIN genres x ON x.id = l.genre_id")} AS genres,
       ${names("title_tags l JOIN tags x ON x.id = l.tag_id", "AND x.is_mood")} AS moods,
       ${names("title_people l JOIN people x ON x.id = l.person_id", "AND l.role = 'CAST'")} AS cast_names,
       e.source_text AS old_text
     FROM titles t LEFT JOIN title_embeddings e ON e.title_id = t.id AND e.model = $1
     ORDER BY t.id`,
    [MODEL],
  );
  // 설명이 바뀌지 않은 작품은 건너뛴다
  const todo = rows
    .map((r) => ({ id: r.id, text: embeddingText({ ...r, cast: r.cast_names }), old: r.old_text }))
    .filter((r) => r.text !== r.old);
  console.log(`작품 ${rows.length}편 중 임베딩을 만들 작품 ${todo.length}편`);

  const started = Date.now();
  for (let i = 0; i < todo.length; i += BATCH) {
    const chunk = todo.slice(i, i + BATCH);
    const res = await fetch(`${OLLAMA}/api/embed`, { method: "POST", body: JSON.stringify({ model: MODEL, input: chunk.map((c) => c.text) }) });
    if (!res.ok) throw new Error(`Ollama 응답 오류 ${res.status}: ${await res.text()}`);
    const { embeddings } = await res.json();
    await db.query(
      `INSERT INTO title_embeddings (title_id, model, source_text, embedding)
       SELECT x.id, $1, x.text, x.vec::vector FROM json_to_recordset($2) AS x(id bigint, text text, vec text)
       ON CONFLICT (title_id, model) DO UPDATE SET source_text = EXCLUDED.source_text, embedding = EXCLUDED.embedding`,
      [MODEL, JSON.stringify(chunk.map((c, k) => ({ id: c.id, text: c.text, vec: `[${embeddings[k].join(",")}]` })))],
    );
    process.stdout.write(`\r${Math.min(i + BATCH, todo.length)}/${todo.length}편 (${Math.round((Date.now() - started) / 1000)}초)`);
  }
  if (todo.length) process.stdout.write("\n");
  const { rows: [c] } = await db.query("SELECT count(*)::int AS n FROM title_embeddings WHERE model = $1", [MODEL]);
  console.log(`완료: 임베딩 ${c.n}편`);
} finally {
  await db.end();
}
