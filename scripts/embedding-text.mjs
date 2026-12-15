// 임베딩 모델에 넣을 작품 설명. 한 줄에 한 항목, 비어 있는 항목은 뺀다.
// row: { title_ko, title_en, type('SHOW'|'MOVIE'), latest_year, genres[], moods[], cast[], synopsis_ko, synopsis_en }
export function embeddingText(row) {
  const title = row.title_ko ? `${row.title_ko} (${row.title_en})` : row.title_en;
  const kind = row.type === "SHOW" ? "시리즈" : "영화";
  const lines = [
    `제목: ${title}`,
    `유형: ${row.latest_year ? `${kind}, ${row.latest_year}년` : kind}`,
    row.genres.length && `장르: ${row.genres.join(", ")}`,
    row.moods.length && `분위기: ${row.moods.join(", ")}`,
    row.cast.length && `출연: ${row.cast.slice(0, 5).join(", ")}`,
    (row.synopsis_ko || row.synopsis_en) && `줄거리: ${row.synopsis_ko || row.synopsis_en}`,
  ];
  return lines.filter(Boolean).join("\n");
}
