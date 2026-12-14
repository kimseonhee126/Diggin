export default function Loading() {
  return (
    <div className="flex flex-col gap-6" aria-busy>
      <div className="h-16 w-1/2 animate-pulse rounded-2xl bg-card/60" />
      <div className="h-[440px] animate-pulse rounded-3xl bg-card/60" />
    </div>
  );
}
