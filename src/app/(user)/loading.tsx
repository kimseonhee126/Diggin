// 데이터가 오기 전에도 자리 크기를 미리 잡아 화면이 튀지 않게 한다.
export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <div className="h-[81px] w-2/3 animate-pulse rounded-2xl bg-card/60" />
      <div className="h-[386px] animate-pulse rounded-3xl bg-card/60" />
    </div>
  );
}
