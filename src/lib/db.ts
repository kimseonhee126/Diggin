import pg from "pg";

// BIGINT(int8) 와 BIGINT 배열(int8[]) 을 문자열 대신 숫자로 받는다. 넷플릭스 ID 는 2^53 보다 작다.
// 배열을 빠뜨리면 similar_ids 가 문자열이 되어 숫자 키 Map 에서 못 찾고, 추천이 통째로 비어 버린다.
// pg 타입 정의의 TypeId 목록에는 배열 타입 번호(1016 = int8[])가 없어서 직접 지정한다
export const INT8_ARRAY = 1016 as Parameters<typeof pg.types.getTypeParser>[0];
const parseBigintArray = pg.types.getTypeParser(INT8_ARRAY);
pg.types.setTypeParser(20, Number);
pg.types.setTypeParser(INT8_ARRAY, (v) => (parseBigintArray(v) as string[]).map(Number));

// ponytail: 개발 중 핫리로드로 풀이 여러 개 생기지 않게 전역에 하나만 둔다
const g = globalThis as unknown as { pool?: pg.Pool };
export const pool = (g.pool ??= new pg.Pool({ connectionString: process.env.DATABASE_URL }));

export async function query<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  return (await pool.query<T>(sql, params)).rows;
}
