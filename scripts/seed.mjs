// data/titles.json 과 가상 유저를 DB 에 넣는다. 여러 번 실행해도 결과가 같다(있는 작품은 갱신).
// 작품은 50편씩 나눠(chunk) 각각 따로 커밋한다. 중간에 실패해도 앞에서 넣은 묶음은 남고, 다시 실행하면 이어서 맞춰진다.
// 실행: node --env-file=.env.local scripts/seed.mjs  (db/init.sh 가 대신 실행해 준다)
import pg from "pg";
import { readFileSync } from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";

const CHUNK_SIZE = 50;

// 비밀번호 해시 형식: scrypt$솔트$해시 (src/auth.ts 의 verifyPassword 와 같은 규칙)
const hashPassword = (pw) => {
  const salt = randomBytes(16).toString("hex");
  return `scrypt$${salt}$${scryptSync(pw, salt, 64).toString("hex")}`;
};

const titles = JSON.parse(readFileSync(new URL("../data/titles.json", import.meta.url), "utf8"));
const db = new pg.Client({ connectionString: process.env.DATABASE_URL ?? "postgres://diggin:diggin@localhost:5433/diggin" });

// 가상 유저. 평가는 작품 한국어 제목으로 적고, 수집 데이터에 없는 제목은 건너뛴다. (-1 별로예요, 1 좋아요, 2 최고예요)
const VIRTUAL_USERS = [
  {
    name: "범죄극 마니아",
    persona: "범죄와 수사물을 좋아하고, 밝은 로맨스는 잘 안 봐요. 한국 드라마를 특히 자주 봐요.",
    ratings: { "비밀의 숲": 2, 시그널: 1, "브레이킹 배드": 2, 수리남: 1, 킹덤: 2, 모범택시: 1, 살인자ㅇ난감: 1, 괴물: 1, 길복순: 1, "더 글로리": 1, "오징어 게임": 2, "종이의 집": 1, "이상한 변호사 우영우": -1, "사랑의 불시착": -1 },
  },
  {
    name: "한국 예능 정주행러",
    persona: "서바이벌과 연애 예능을 끝까지 몰아 봐요.",
    ratings: { "피지컬: 100": 2, "흑백요리사: 요리 계급 전쟁": 2, "사이렌: 불의 섬": 1, 솔로지옥: 1, "최강럭비: 죽거나 승리하거나": 1, "피지컬: 아시아": 1, 킹덤: -1 },
  },
  {
    name: "로맨스 영화 수집가",
    persona: "여운이 남는 로맨스 영화를 모아 봐요. 잔인한 장면은 피해요.",
    ratings: { 캐롤: 2, "오늘 밤, 세계에서 이 사랑이 사라진다 해도": 2, "대도시의 사랑법": 1, "옥스퍼드에서의 날들": 1, "스루 마이 윈도": 1, "고백의 역사": 1, 길복순: -1 },
  },
  { name: "다큐 탐험가", persona: "스포츠 다큐멘터리를 좋아해요.", ratings: {} },
];

const uniq = (rows) => [...new Map(rows.map((r) => [r.id, r])).values()];
const ROLES = { cast: "CAST", creators: "CREATOR", directors: "DIRECTOR", writers: "WRITER" };

// JSON 배열 하나를 파라미터로 넘겨 한 번에 넣는다
const bulk = (sql, rows) => db.query(sql, [JSON.stringify(rows)]);

// 한 묶음의 작품과 그 작품에 딸린 장르, 태그, 인물, 연결 테이블을 넣는다
async function seedTitles(chunk) {
  const named = (k) => uniq(chunk.flatMap((t) => t[k]).map(({ id, name_en, name_ko }) => ({ id, name_en, name_ko })));
  for (const table of ["genres", "people"]) {
    const rows = table === "genres" ? named("genres") : uniq(Object.keys(ROLES).flatMap(named));
    await bulk(
      `INSERT INTO ${table} (id, name_en, name_ko) SELECT * FROM json_to_recordset($1) AS x(id bigint, name_en text, name_ko text)
       ON CONFLICT (id) DO UPDATE SET name_en = EXCLUDED.name_en, name_ko = EXCLUDED.name_ko`,
      rows,
    );
  }
  await bulk(
    `INSERT INTO tags (id, name_en, name_ko, is_mood) SELECT * FROM json_to_recordset($1) AS x(id bigint, name_en text, name_ko text, is_mood boolean)
     ON CONFLICT (id) DO UPDATE SET name_en = EXCLUDED.name_en, name_ko = EXCLUDED.name_ko, is_mood = EXCLUDED.is_mood`,
    uniq(chunk.flatMap((t) => t.tags)),
  );

  await bulk(
    `INSERT INTO titles (id, type, title_en, title_ko, synopsis_en, synopsis_ko, latest_year, release_date, runtime_sec, season_count,
                         maturity_level, certification, boxart_url, story_art_url, collected_at)
     SELECT id, upper(type), title_en, title_ko, synopsis_en, synopsis_ko, year, (release_date AT TIME ZONE 'Asia/Seoul')::date,
            runtime_sec, season_count, maturity_level, certification, boxart_url, story_art_url, collected_at
     FROM json_to_recordset($1) AS x(id bigint, type text, title_en text, title_ko text, synopsis_en text, synopsis_ko text, year smallint,
          release_date timestamptz, runtime_sec int, season_count smallint, maturity_level smallint, certification text,
          boxart_url text, story_art_url text, collected_at timestamptz)
     ON CONFLICT (id) DO UPDATE SET type = EXCLUDED.type, title_en = EXCLUDED.title_en, title_ko = EXCLUDED.title_ko,
       synopsis_en = EXCLUDED.synopsis_en, synopsis_ko = EXCLUDED.synopsis_ko, latest_year = EXCLUDED.latest_year,
       release_date = EXCLUDED.release_date, runtime_sec = EXCLUDED.runtime_sec, season_count = EXCLUDED.season_count,
       maturity_level = EXCLUDED.maturity_level, certification = EXCLUDED.certification, boxart_url = EXCLUDED.boxart_url,
       story_art_url = EXCLUDED.story_art_url, collected_at = EXCLUDED.collected_at`,
    chunk.map(({ genres, tags, cast, creators, directors, writers, similar_ids, ...t }) => t),
  );

  // 연결 테이블은 지우고 다시 넣는다 (넷플릭스 순서가 바뀔 수 있어서)
  const ids = chunk.map((t) => t.id);
  for (const table of ["title_genres", "title_tags", "title_people", "title_similars"]) await db.query(`DELETE FROM ${table} WHERE title_id = ANY($1)`, [ids]);
  const links = (k, key) => chunk.flatMap((t) => t[k].map((x, i) => ({ title_id: t.id, [key]: x.id, sort_order: i })));
  await bulk(`INSERT INTO title_genres (title_id, genre_id, sort_order) SELECT * FROM json_to_recordset($1) AS x(title_id bigint, genre_id bigint, sort_order smallint)`, links("genres", "genre_id"));
  await bulk(`INSERT INTO title_tags (title_id, tag_id, sort_order) SELECT * FROM json_to_recordset($1) AS x(title_id bigint, tag_id bigint, sort_order smallint)`, links("tags", "tag_id"));
  await bulk(
    `INSERT INTO title_people (title_id, person_id, role, sort_order) SELECT * FROM json_to_recordset($1) AS x(title_id bigint, person_id bigint, role text, sort_order smallint)
     ON CONFLICT DO NOTHING`,
    Object.entries(ROLES).flatMap(([k, role]) => links(k, "person_id").map((r) => ({ ...r, role }))),
  );
  await bulk(
    `INSERT INTO title_similars (title_id, similar_title_id, sort_order) SELECT * FROM json_to_recordset($1) AS x(title_id bigint, similar_title_id bigint, sort_order smallint)
     ON CONFLICT DO NOTHING`,
    chunk.flatMap((t) => t.similar_ids.filter((s) => s !== t.id).map((s, i) => ({ title_id: t.id, similar_title_id: s, sort_order: i }))),
  );
}

async function seedUsers() {
  for (const u of VIRTUAL_USERS) {
    const found = await db.query("SELECT id FROM users WHERE kakao_id IS NULL AND login_id IS NULL AND name = $1", [u.name]);
    const id = found.rows[0]?.id ?? (await db.query("INSERT INTO users (name, persona) VALUES ($1, $2) RETURNING id", [u.name, u.persona])).rows[0].id;
    const ratings = Object.entries(u.ratings).map(([title_ko, rating]) => ({ title_ko, rating }));
    await db.query(
      `INSERT INTO user_ratings (user_id, title_id, rating)
       SELECT $1, t.id, x.rating FROM json_to_recordset($2) AS x(title_ko text, rating smallint)
       JOIN LATERAL (SELECT id FROM titles WHERE title_ko = x.title_ko ORDER BY id LIMIT 1) t ON true
       ON CONFLICT (user_id, title_id) DO NOTHING`,
      [id, JSON.stringify(ratings)],
    );
  }

  // 관리자 계정: 카카오 정보 없이 아이디/비밀번호로 로그인한다
  if (process.env.ADMIN_PASSWORD) {
    await db.query(
      `INSERT INTO users (name, role, login_id, password_hash, onboarded_at) VALUES ('관리자', 'ADMIN', $1, $2, now())
       ON CONFLICT (login_id) DO UPDATE SET role = 'ADMIN', password_hash = EXCLUDED.password_hash`,
      [process.env.ADMIN_LOGIN_ID ?? "admin", hashPassword(process.env.ADMIN_PASSWORD)],
    );
  } else console.warn("ADMIN_PASSWORD 가 없어 관리자 계정은 건너뛰었어요 (.env.local 확인)");
}

// 묶음 하나를 트랜잭션 하나로 감싼다. 실패하면 그 묶음만 되돌리고 멈춘다.
async function inTransaction(label, fn) {
  await db.query("BEGIN");
  try {
    await fn();
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw new Error(`${label} 실패: ${e.message}`, { cause: e });
  }
}

await db.connect();
try {
  const total = Math.ceil(titles.length / CHUNK_SIZE);
  for (let i = 0; i < titles.length; i += CHUNK_SIZE) {
    const n = i / CHUNK_SIZE + 1;
    const chunk = titles.slice(i, i + CHUNK_SIZE);
    await inTransaction(`작품 묶음 ${n}/${total}`, () => seedTitles(chunk));
    process.stdout.write(`\r작품 ${Math.min(i + CHUNK_SIZE, titles.length)}/${titles.length}편 (묶음 ${n}/${total})`);
  }
  process.stdout.write("\n");
  // 유저 평가는 작품이 모두 들어간 뒤에 넣는다(평가가 작품 제목을 찾아야 해서)
  await inTransaction("유저", seedUsers);

  const { rows } = await db.query("SELECT (SELECT count(*) FROM titles) titles, (SELECT count(*) FROM users) users, (SELECT count(*) FROM user_ratings) ratings");
  console.log(`seed 완료: 작품 ${rows[0].titles}편, 유저 ${rows[0].users}명, 평가 ${rows[0].ratings}건`);
} finally {
  await db.end();
}
