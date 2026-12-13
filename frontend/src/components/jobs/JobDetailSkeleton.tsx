interface JobDetailSkeletonProps {
  /** Compact layout when shown inside the jobs master-detail panel */
  embedded?: boolean;
}

export function JobDetailSkeleton({ embedded = false }: JobDetailSkeletonProps) {
  return (
    <div
      className={
        embedded
          ? 'animate-pulse bg-transparent pb-8'
          : 'min-h-screen animate-pulse bg-slate-50/30 pb-16'
      }
      aria-busy="true"
      aria-label="Loading job details"
    >
      {/* Header matching JobDetailClient */}
      <header
        className={
          embedded
            ? 'rounded-2xl border border-slate-100 bg-white py-6'
            : 'border-b border-slate-100 bg-white py-6'
        }
      >
        <div className={embedded ? 'px-5' : 'container mx-auto max-w-7xl px-4'}>
          {!embedded && (
            <div className="mb-4">
              <div className="h-4 w-44 rounded bg-slate-200" />
            </div>
          )}

          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <div className="h-11 w-11 shrink-0 rounded-xl bg-slate-100 border border-slate-100" />
              <div className="min-w-0 flex-1 space-y-2.5">
                <div className="flex flex-wrap gap-2">
                  <div className="h-5 w-24 rounded bg-slate-100" />
                  <div className="h-5 w-16 rounded bg-slate-100" />
                  <div className="h-5 w-20 rounded bg-slate-100" />
                </div>
                <div className="h-8 w-2/3 max-w-md rounded bg-slate-200" />
                <div className="h-4 w-1/2 max-w-xs rounded bg-slate-100" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:shrink-0">
              {embedded && <div className="h-9 w-28 rounded-lg bg-slate-100" />}
              <div className="h-10 w-24 rounded-lg bg-slate-100" />
              <div className="h-10 w-28 rounded-lg bg-slate-200" />
            </div>
          </div>
        </div>
      </header>

      {/* Main content matching JobDetailClient */}
      <main className={embedded ? 'px-0 py-5' : 'container mx-auto max-w-7xl px-4 py-6'}>
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
          {/* Job facts 6-col strip */}
          <section className="grid grid-cols-2 border-b border-slate-100 sm:grid-cols-3 xl:grid-cols-6">
            {[...Array(6)].map((_, i) => (
              <div
                key={i}
                className="flex min-w-0 items-center gap-3 border-b border-slate-100 px-4 py-4 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0"
              >
                <div className="h-9 w-9 shrink-0 rounded-lg bg-slate-100" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="h-3 w-16 rounded bg-slate-100" />
                  <div className="h-4 w-20 rounded bg-slate-200" />
                </div>
              </div>
            ))}
          </section>

          <div className="space-y-7 px-5 py-6 md:px-7">
            {/* Job Description */}
            <section className="space-y-3">
              <div className="h-5 w-36 rounded bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-11/12 rounded bg-slate-100" />
                <div className="h-4 w-4/5 rounded bg-slate-100" />
                <div className="h-4 w-3/4 rounded bg-slate-100" />
              </div>
            </section>

            {/* Responsibilities */}
            <section className="space-y-3 border-t border-slate-100 pt-6">
              <div className="h-5 w-32 rounded bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-5/6 rounded bg-slate-100" />
                <div className="h-4 w-3/5 rounded bg-slate-100" />
              </div>
            </section>

            {/* Requirements */}
            <section className="space-y-3 border-t border-slate-100 pt-6">
              <div className="h-5 w-28 rounded bg-slate-200" />
              <div className="space-y-2">
                <div className="h-4 w-full rounded bg-slate-100" />
                <div className="h-4 w-4/5 rounded bg-slate-100" />
                <div className="h-4 w-2/3 rounded bg-slate-100" />
              </div>
            </section>

            {/* Required Skills */}
            <section className="space-y-3 border-t border-slate-100 pt-6">
              <div className="h-5 w-32 rounded bg-slate-200" />
              <div className="flex flex-wrap gap-2">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="h-7 w-20 rounded-md bg-slate-100" />
                ))}
              </div>
            </section>

            {/* About Company */}
            <section className="space-y-2.5 border-t border-slate-100 pt-6">
              <div className="h-5 w-32 rounded bg-slate-200" />
              <div className="h-4 w-44 rounded bg-slate-200" />
              <div className="h-4 w-36 rounded bg-slate-100" />
              <div className="h-4 w-full max-w-xl rounded bg-slate-100" />
              <div className="h-4 w-3/4 max-w-lg rounded bg-slate-100" />
              <div className="h-4 w-24 rounded bg-slate-100" />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
