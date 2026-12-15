// 서버와 브라우저 양쪽에서 쓰는 작품 타입과 표시용 함수 (파일 읽기 없음)
export type Named = { id: number; name_en: string; name_ko: string | null };
export type Title = {
  id: number;
  type: "Show" | "Movie";
  title_en: string;
  title_ko: string | null;
  synopsis_en: string | null;
  synopsis_ko: string | null;
  year: number | null;
  runtime_sec: number | null;
  season_count: number | null;
  certification: string | null;
  genres: Named[];
  tags: (Named & { is_mood: boolean })[];
  cast: Named[];
  creators: Named[];
  directors: Named[];
  writers: Named[];
  similar_ids: number[];
  boxart_url: string | null;
  collected_at: string;
};
export type Rating = -1 | 1 | 2; // 별로예요, 좋아요, 최고예요

export const nameOf = (t: Title) => t.title_ko ?? t.title_en;
export const label = (n: Named) => n.name_ko ?? n.name_en;
export const synopsisOf = (t: Title) => t.synopsis_ko ?? t.synopsis_en ?? "";
export const kindOf = (t: Title) => (t.type === "Show" ? "시리즈" : "영화");
export const metaOf = (t: Title) => `${t.year ?? "연도 미상"}년 ${kindOf(t)}`;
export function detailMetaOf(t: Title) {
  const parts = [metaOf(t)];
  if (t.season_count) parts.push(`시즌 ${t.season_count}개`);
  else if (t.runtime_sec) parts.push(`${Math.round(t.runtime_sec / 60)}분`);
  if (t.certification) parts.push(t.certification === "ALL" ? "전체 관람가" : `${t.certification}세 이상`);
  return parts.join(", ");
}
export const moodsOf = (t: Title) => t.tags.filter((x) => x.is_mood);

// 목록 카드(포스터, 제목, 연도)에 필요한 값만 남긴다. 많은 작품을 브라우저로 보낼 때 양을 줄이려고 쓴다.
export const toCard = (t: Title): Title => ({
  ...t,
  synopsis_en: null,
  synopsis_ko: null,
  genres: [],
  tags: [],
  cast: [],
  creators: [],
  directors: [],
  writers: [],
  similar_ids: [],
});
