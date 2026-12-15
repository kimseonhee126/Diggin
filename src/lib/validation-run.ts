import { query } from "@/lib/db";
import { getCatalog, MIN_RECOMMENDATIONS, recommendAtLeast } from "@/lib/catalog";
import { EMBEDDING_MODEL, recommendDiverse, recommendWithEmbeddings, WEIGHTS } from "@/lib/embedding";
import { ratingsOf } from "@/lib/users";
import { evaluate } from "@/lib/validation";

// 좋아요 이상 평가가 있는 모든 일반 유저(가상 유저, 카카오 유저)로 두 방식을 검증해 저장한다
export async function runAllValidation() {
  const catalog = await getCatalog();
  const ids = await query<{ id: number }>(
    "SELECT DISTINCT u.id FROM users u JOIN user_ratings r ON r.user_id = u.id WHERE u.role = 'USER' AND r.rating > 0 ORDER BY u.id",
  );
  const users = await Promise.all(ids.map(async ({ id }) => ({ id, ratings: await ratingsOf(id) })));
  return evaluate(users, [
    { name: "c 방식(비슷한 작품)", weights: { a: 0, c: 1 }, model: null, recommend: async (r) => recommendAtLeast(catalog, r, MIN_RECOMMENDATIONS) },
    { name: "a+c 섞기(취향 평균)", weights: WEIGHTS, model: EMBEDDING_MODEL, recommend: (r) => recommendWithEmbeddings(catalog, r, MIN_RECOMMENDATIONS) },
    { name: "a+c 섞기(여러 취향 + 다양성)", weights: WEIGHTS, model: EMBEDDING_MODEL, recommend: (r) => recommendDiverse(catalog, r, MIN_RECOMMENDATIONS) },
  ]);
}
