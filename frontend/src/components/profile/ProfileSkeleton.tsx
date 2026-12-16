export function ProfileSkeleton({
  showSectionNavigation = false,
}: {
  showSectionNavigation?: boolean;
}) {
  if (showSectionNavigation) {
    return (
      <div
        role="status"
        aria-label="Loading profile"
        className="min-h-screen bg-zinc-50/50 py-10"
      >
        <div className="mx-auto max-w-7xl animate-pulse space-y-6 px-4 sm:px-6">
          <div className="flex items-center justify-between">
            <div className="h-4 w-12 rounded bg-zinc-200" />
            <div className="h-4 w-32 rounded bg-zinc-200" />
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="flex items-center gap-5">
              <div className="h-20 w-20 rounded-full bg-zinc-200" />
              <div className="space-y-2">
                <div className="h-6 w-40 rounded bg-zinc-200" />
                <div className="h-4 w-28 rounded bg-zinc-100" />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2">
              <div className="h-4 w-40 rounded bg-zinc-200" />
              <div className="h-4 w-72 max-w-full rounded bg-zinc-100" />
            </div>
            <div className="h-10 w-40 rounded-xl bg-zinc-200" />
          </div>

          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
            <div className="self-start rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
              <div className="mb-3 h-3 w-24 rounded bg-zinc-200" />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-1">
                {Array.from({ length: 11 }, (_, index) => (
                  <div key={index} className="h-9 rounded-lg bg-zinc-100" />
                ))}
              </div>
            </div>

            <div className="min-w-0 space-y-6">
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8"
                >
                  <div className="space-y-2 border-b border-zinc-100 pb-4">
                    <div className="h-5 w-32 rounded bg-zinc-200" />
                    <div className="h-4 w-56 max-w-full rounded bg-zinc-100" />
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="h-11 rounded-xl bg-zinc-100" />
                    <div className="h-11 rounded-xl bg-zinc-100" />
                    <div className="h-11 rounded-xl bg-zinc-100 sm:col-span-2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6 animate-pulse space-y-6">
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-full bg-zinc-200" />
        <div className="space-y-2">
          <div className="h-5 w-40 bg-zinc-200 rounded" />
          <div className="h-4 w-24 bg-zinc-100 rounded" />
        </div>
      </div>
      <div className="h-24 bg-zinc-100 rounded-xl" />
      <div className="h-12 bg-zinc-100 rounded-xl" />
      <div className="h-12 bg-zinc-100 rounded-xl" />
    </div>
  );
}
