export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-pattern" role="status" aria-busy="true" aria-label="Loading case file">
      <header className="sticky top-0 z-40 border-b border-gold/[0.08] bg-navy-deep/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="h-9 w-36 animate-pulse rounded-lg bg-gold/10" />
          <div className="h-8 w-8 animate-pulse rounded-full bg-gold/10" />
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-4 py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-cream/10" />
        <div className="h-32 animate-pulse rounded-2xl bg-gold/10" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-36 animate-pulse rounded-2xl bg-navy-light/40" />
          <div className="h-36 animate-pulse rounded-2xl bg-navy-light/40" />
        </div>
      </main>
    </div>
  );
}
