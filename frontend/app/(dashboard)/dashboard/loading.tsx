export default function Loading() {
  return (
    <div role="status" aria-label="Memuat" className="mx-auto max-w-6xl animate-pulse space-y-6 motion-reduce:animate-none">
      <div className="h-4 w-40 rounded bg-neutral-200" />
      <div className="h-9 w-72 rounded bg-neutral-200" />
      <div className="grid gap-8 lg:grid-cols-[1fr_0.8fr]">
        <div className="h-64 rounded-md bg-neutral-200" />
        <div className="h-64 rounded-md bg-papan/20" />
      </div>
    </div>
  );
}
