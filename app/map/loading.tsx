export default function Loading() {
  return (
    <div className="container-x py-8 md:py-10" aria-busy="true">
      <div className="mb-6 h-10 w-64 animate-pulse rounded-lg bg-paper-2" />
      <div className="grid gap-6 lg:grid-cols-[65fr_35fr]">
        <div className="aspect-[10/7] animate-pulse rounded-2xl bg-paper-2" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-paper-2" />
          ))}
        </div>
      </div>
    </div>
  );
}
