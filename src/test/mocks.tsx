// 화면 테스트에서 공통으로 쓰는 가짜 모듈. vi.mock 안에서 불러 쓴다.
// next/image 는 jsdom 에서 최적화 설정을 찾으려 하므로 평범한 img 로 바꾼다.
export function FakeImage({ src, alt }: { src: string; alt: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- 테스트 전용
  return <img src={src} alt={alt} />;
}

