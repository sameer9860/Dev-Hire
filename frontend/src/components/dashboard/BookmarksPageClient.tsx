'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useBookmarks, useRemoveBookmark } from '@/hooks/useBookmarks';
import type { Job, PaginatedResponse, SavedJob } from '@/types/api';
import { Bookmark, Trash2, ArrowUpDown } from 'lucide-react';

type StatusFilter = 'all' | 'active' | 'closed';
type SortOption = 'newest' | 'nearest_deadline' | 'closed_first';

function parseDeadlineEndOfDay(deadline: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999).getTime();
  }
  const d = new Date(deadline);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

function isJobClosed(job: Job): boolean {
  if (!job.is_active) return true;
  if (!job.deadline) return false;
  return parseDeadlineEndOfDay(job.deadline) < Date.now();
}

function formatDate(value: string | null) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function asList(data: PaginatedResponse<SavedJob> | SavedJob[] | undefined): SavedJob[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  return data.results ?? [];
}

function BookmarksSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading saved jobs">
      <div className="space-y-2">
        <div className="h-9 w-44 rounded-lg bg-zinc-200" />
        <div className="h-4 w-64 rounded bg-zinc-100" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="h-8 w-20 rounded-lg bg-zinc-200" />
          <div className="h-8 w-20 rounded-lg bg-zinc-100" />
          <div className="h-8 w-20 rounded-lg bg-zinc-100" />
        </div>
        <div className="h-9 w-48 rounded-lg bg-zinc-100" />
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 bg-zinc-50/80 px-4 py-3.5">
          <div className="grid grid-cols-6 gap-4">
            <div className="h-4 w-8 rounded bg-zinc-200" />
            <div className="h-4 w-24 rounded bg-zinc-200" />
            <div className="h-4 w-16 rounded bg-zinc-200" />
            <div className="h-4 w-20 rounded bg-zinc-200" />
            <div className="h-4 w-24 rounded bg-zinc-200" />
            <div className="h-4 w-16 rounded bg-zinc-100 ml-auto" />
          </div>
        </div>
        <div className="divide-y divide-zinc-100">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="grid grid-cols-6 items-center gap-4 px-4 py-4">
              <div className="h-4 w-5 rounded bg-zinc-100" />
              <div className="space-y-1.5">
                <div className="h-4 w-40 rounded bg-zinc-200" />
                <div className="h-3 w-24 rounded bg-zinc-100" />
              </div>
              <div className="h-6 w-16 rounded-full bg-zinc-100" />
              <div className="h-4 w-24 rounded bg-zinc-100" />
              <div className="h-4 w-24 rounded bg-zinc-100" />
              <div className="h-7 w-20 rounded-lg bg-zinc-100 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function BookmarksPageClient() {
  const { data, isLoading, error } = useBookmarks();
  const removeBookmark = useRemoveBookmark();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const bookmarks = asList(data);

  const counts = useMemo(() => {
    let closed = 0;
    for (const item of bookmarks) {
      if (isJobClosed(item.job)) closed += 1;
    }
    return {
      all: bookmarks.length,
      active: bookmarks.length - closed,
      closed,
    };
  }, [bookmarks]);

  const displayedBookmarks = useMemo(() => {
    const filtered = bookmarks.filter((item) => {
      const closed = isJobClosed(item.job);
      if (statusFilter === 'active') return !closed;
      if (statusFilter === 'closed') return closed;
      return true;
    });

    const sorted = [...filtered];
    if (sortBy === 'nearest_deadline') {
      sorted.sort((a, b) => {
        const aClosed = isJobClosed(a.job);
        const bClosed = isJobClosed(b.job);
        if (aClosed !== bClosed) return aClosed ? 1 : -1;

        const aHasDeadline = Boolean(a.job.deadline);
        const bHasDeadline = Boolean(b.job.deadline);
        if (aHasDeadline !== bHasDeadline) return aHasDeadline ? -1 : 1;
        if (a.job.deadline && b.job.deadline) {
          return parseDeadlineEndOfDay(a.job.deadline) - parseDeadlineEndOfDay(b.job.deadline);
        }
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    } else if (sortBy === 'closed_first') {
      sorted.sort((a, b) => {
        const aClosed = isJobClosed(a.job);
        const bClosed = isJobClosed(b.job);
        if (aClosed !== bClosed) return aClosed ? -1 : 1;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    } else {
      sorted.sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return sorted;
  }, [bookmarks, statusFilter, sortBy]);

  if (!mounted || isLoading) {
    return <BookmarksSkeleton />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <h2 className="text-lg font-semibold text-red-900">Error loading saved jobs</h2>
        <p className="mt-1 text-sm text-red-700">
          {error instanceof Error ? error.message : 'Something went wrong.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Saved Jobs</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Jobs you bookmarked to revisit later.
        </p>
      </div>

      {bookmarks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-6 py-12 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
            <Bookmark className="h-5 w-5" />
          </div>
          <p className="text-sm font-medium text-zinc-900">No saved jobs yet</p>
          <p className="mt-1 text-sm text-zinc-500">
            Save roles from a job detail page to keep them here.
          </p>
          <Link
            href="/jobs"
            className="mt-4 inline-flex rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Find Jobs
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: 'all', label: 'All Jobs', count: counts.all },
                  { key: 'active', label: 'Active', count: counts.active },
                  { key: 'closed', label: 'Closed', count: counts.closed },
                ] as const
              ).map((tab) => {
                const active = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={[
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                      active
                        ? 'bg-zinc-900 text-white shadow-xs'
                        : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80',
                    ].join(' ')}
                  >
                    {tab.label}
                    <span
                      className={[
                        'rounded-full px-1.5 py-0.2 text-[10px] font-bold',
                        active ? 'bg-zinc-700 text-zinc-100' : 'bg-zinc-200 text-zinc-700',
                      ].join(' ')}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="bookmarks-sort" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500">
                <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                Sort:
              </label>
              <select
                id="bookmarks-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 outline-none focus:border-zinc-400"
              >
                <option value="newest">Recently Saved</option>
                <option value="nearest_deadline">Nearest Deadline</option>
                <option value="closed_first">Closed First</option>
              </select>
            </div>
          </div>

          {displayedBookmarks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-6 py-10 text-center">
              <p className="text-sm font-medium text-zinc-900">
                No {statusFilter === 'closed' ? 'closed' : 'active'} saved jobs
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="mt-3 inline-flex cursor-pointer rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Show All Jobs
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-sm">
                  <thead className="border-b border-zinc-200 bg-zinc-50/80">
                    <tr>
                      <th className="px-4 py-3 font-semibold text-zinc-500">S.N</th>
                      <th className="px-4 py-3 font-semibold text-zinc-500">Title</th>
                      <th className="px-4 py-3 font-semibold text-zinc-500">Status</th>
                      <th className="px-4 py-3 font-semibold text-zinc-500">Deadline</th>
                      <th className="px-4 py-3 font-semibold text-zinc-500">Created At</th>
                      <th className="px-4 py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {displayedBookmarks.map((item, index) => {
                      const closed = isJobClosed(item.job);
                      return (
                        <tr
                          key={item.id}
                          className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/70"
                        >
                          <td className="px-4 py-3 text-zinc-500">{index + 1}</td>
                          <td className="px-4 py-3">
                            <Link
                              href={`/jobs/${item.job.slug || item.job.id}`}
                              className="font-medium text-zinc-900 hover:underline"
                            >
                              {item.job.title}
                            </Link>
                            <div className="text-xs text-zinc-400">
                              {item.job.company.company_name || item.job.company.username}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={[
                                'inline-flex rounded-full px-2 py-1 text-xs font-medium',
                                closed
                                  ? 'bg-zinc-100 text-zinc-600'
                                  : 'bg-emerald-50 text-emerald-700',
                              ].join(' ')}
                            >
                              {closed ? 'Closed' : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-zinc-600">{formatDate(item.job.deadline)}</td>
                          <td className="px-4 py-3 text-zinc-600">{formatDate(item.created_at)}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => removeBookmark.mutate(item.id)}
                              disabled={removeBookmark.isPending}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                              aria-label={`Remove ${item.job.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
