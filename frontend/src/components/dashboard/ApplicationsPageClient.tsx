'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  useDeleteApplication,
  useMyApplications,
  usePokeApplication,
  useWithdrawApplication,
} from '@/hooks/useApplications';
import { StatusBadge } from '@/components/dashboard/StatusBadge';
import type { Application, ApplicationStatus } from '@/types/api';
import { BellRing, ExternalLink, MoreVertical, Trash2, Undo2, X } from 'lucide-react';
import { toast } from 'sonner';

const FILTERS: { key: 'all' | ApplicationStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'reviewing', label: 'Reviewing' },
  { key: 'shortlisted', label: 'Shortlisted' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'rejected', label: 'Rejected' },
];

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function ApplicationsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Loading applications">
      <div className="space-y-2">
        <div className="h-9 w-44 rounded-lg bg-zinc-200" />
        <div className="h-4 w-80 rounded bg-zinc-100" />
      </div>

      <div className="flex flex-wrap gap-2">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-8 w-24 rounded-lg bg-zinc-100" />
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 bg-zinc-50/80 px-4 py-3.5">
          <div className="grid grid-cols-8 gap-4">
            <div className="h-4 w-8 rounded bg-zinc-200" />
            <div className="h-4 w-24 rounded bg-zinc-200" />
            <div className="h-4 w-16 rounded bg-zinc-200" />
            <div className="h-4 w-20 rounded bg-zinc-200" />
            <div className="h-4 w-14 rounded bg-zinc-200" />
            <div className="h-4 w-20 rounded bg-zinc-200" />
            <div className="h-4 w-16 rounded bg-zinc-100 ml-auto" />
            <div className="h-4 w-12 rounded bg-zinc-100 ml-auto" />
          </div>
        </div>
        <div className="divide-y divide-zinc-100">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="grid grid-cols-8 items-center gap-4 px-4 py-4">
              <div className="h-4 w-5 rounded bg-zinc-100" />
              <div className="space-y-1.5">
                <div className="h-4 w-40 rounded bg-zinc-200" />
                <div className="h-3 w-24 rounded bg-zinc-100" />
              </div>
              <div className="h-6 w-20 rounded-full bg-zinc-100" />
              <div className="h-4 w-24 rounded bg-zinc-100" />
              <div className="h-4 w-10 rounded bg-zinc-100" />
              <div className="h-4 w-24 rounded bg-zinc-100" />
              <div className="h-4 w-14 rounded bg-zinc-100 ml-auto" />
              <div className="h-7 w-7 rounded-lg bg-zinc-100 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ApplicationsPageClient() {
  const { data, isLoading, error } = useMyApplications();
  const withdrawMutation = useWithdrawApplication();
  const pokeMutation = usePokeApplication();
  const deleteMutation = useDeleteApplication();

  const [filter, setFilter] = useState<'all' | ApplicationStatus>('all');
  const [mounted, setMounted] = useState(false);
  const [openMenu, setOpenMenu] = useState<{
    app: Application;
    top: number;
    left: number;
    openUp: boolean;
  } | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<Application | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!openMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    const handleScroll = () => setOpenMenu(null);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [openMenu]);

  const handleToggleMenu = (app: Application, e: React.MouseEvent<HTMLButtonElement>) => {
    if (openMenu?.app.id === app.id) {
      setOpenMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 192;
    const estimatedHeight = 136;
    const openUp = window.innerHeight - rect.bottom < estimatedHeight && rect.top > estimatedHeight;
    const left = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
    const top = openUp ? rect.top - 4 : rect.bottom + 4;
    setOpenMenu({ app, top, left, openUp });
  };

  const handleOpenWithdraw = (app: Application) => {
    setOpenMenu(null);
    setWithdrawTarget(app);
    setWithdrawReason('');
  };

  const handleSaveWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawTarget) return;
    if (withdrawReason.length > 500) {
      toast.error('Withdraw reason must not exceed 500 characters.');
      return;
    }
    await withdrawMutation
      .mutateAsync({ id: withdrawTarget.id, reason: withdrawReason.trim() })
      .then(() => {
        setWithdrawTarget(null);
        setWithdrawReason('');
      })
      .catch(() => null);
  };

  const handlePoke = (app: Application) => {
    setOpenMenu(null);
    pokeMutation.mutate(app.id);
  };

  const handleDelete = (app: Application) => {
    setOpenMenu(null);
    deleteMutation.mutate(app.id);
  };

  const applications = data?.results ?? [];

  const filtered = useMemo(() => {
    const list =
      filter === 'all'
        ? applications
        : applications.filter((app) => app.status === filter);
    return [...list].sort(
      (a, b) => new Date(b.applied_at).getTime() - new Date(a.applied_at).getTime()
    );
  }, [applications, filter]);

  const counts = useMemo(() => {
    const base: Record<'all' | ApplicationStatus, number> = {
      all: applications.length,
      pending: 0,
      reviewing: 0,
      shortlisted: 0,
      accepted: 0,
      rejected: 0,
    };
    for (const app of applications) {
      base[app.status] += 1;
    }
    return base;
  }, [applications]);

  if (!mounted || isLoading) {
    return <ApplicationsSkeleton />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <h2 className="text-lg font-semibold text-red-900">Error loading applications</h2>
        <p className="mt-1 text-sm text-red-700">
          {error instanceof Error ? error.message : 'Something went wrong.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900">Applications</h1>
        <p className="mt-2 text-sm text-zinc-500">
          Track every application across pending, reviewing, shortlisted, accepted, and rejected.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={[
                'cursor-pointer rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-zinc-950 text-white'
                  : 'border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50',
              ].join(' ')}
            >
              {item.label}
              <span className={active ? 'ml-1.5 text-zinc-300' : 'ml-1.5 text-zinc-400'}>
                {counts[item.key]}
              </span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-200 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-zinc-900">No applications in this view</p>
          <p className="mt-1 text-sm text-zinc-500">
            Apply to jobs to see them listed here.
          </p>
          <Link
            href="/jobs"
            className="mt-4 inline-flex rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Find Jobs
          </Link>
        </div>
      ) : (
        <div className="overflow-visible rounded-2xl border border-zinc-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-zinc-200 bg-zinc-50/80">
                <tr>
                  <th className="px-4 py-3 font-semibold text-zinc-500">S.N</th>
                  <th className="px-4 py-3 font-semibold text-zinc-500">Job Title</th>
                  <th className="px-4 py-3 font-semibold text-zinc-500">Status</th>
                  <th className="px-4 py-3 font-semibold text-zinc-500">Location</th>
                  <th className="px-4 py-3 font-semibold text-zinc-500">Openings</th>
                  <th className="px-4 py-3 font-semibold text-zinc-500">Applied Date</th>
                  <th className="px-4 py-3" />
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((app, index) => {
                  const canWithdraw = app.status === 'pending' || app.status === 'reviewing';
                  const isPending = app.status === 'pending';
                  const hasActions = canWithdraw || isPending;

                  return (
                    <tr
                      key={app.id}
                      className="border-b border-zinc-100 last:border-0 hover:bg-zinc-50/70"
                    >
                      <td className="px-4 py-3 text-zinc-500">{index + 1}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-zinc-900">{app.job.title}</div>
                        <div className="text-xs text-zinc-400">
                          {app.job.company.company_name || app.job.company.username}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={app.status} />
                      </td>
                      <td className="px-4 py-3 text-zinc-600">
                        {app.job.is_remote ? 'Remote' : app.job.location}
                      </td>
                      <td className="px-4 py-3 text-zinc-600">{app.job.openings ?? 1}</td>
                      <td className="px-4 py-3 text-zinc-600">{formatDate(app.applied_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/jobs/${app.job.slug || app.job.id}`}
                          className="inline-flex items-center gap-1 text-sm font-medium text-zinc-700 hover:text-zinc-950"
                          aria-label={`See details for ${app.job.title}`}
                        >
                          See detail
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {hasActions ? (
                          <button
                            type="button"
                            onClick={(e) => handleToggleMenu(app, e)}
                            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                            aria-label={`Actions for ${app.job.title}`}
                            aria-expanded={openMenu?.app.id === app.id}
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        ) : (
                          <span className="text-xs text-zinc-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {openMenu && (
        <div
          ref={menuRef}
          style={{
            top: openMenu.top,
            left: openMenu.left,
            transform: openMenu.openUp ? 'translateY(-100%)' : undefined,
          }}
          className="fixed z-50 w-48 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg"
        >
          <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400">
            Actions
          </div>
          {openMenu.app.status === 'pending' && (
            <button
              type="button"
              onClick={() => handlePoke(openMenu.app)}
              disabled={pokeMutation.isPending}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 disabled:opacity-50"
            >
              <BellRing className="h-3.5 w-3.5 text-amber-600" />
              Poke Company
            </button>
          )}
          {(openMenu.app.status === 'pending' || openMenu.app.status === 'reviewing') && (
            <button
              type="button"
              onClick={() => handleOpenWithdraw(openMenu.app)}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100"
            >
              <Undo2 className="h-3.5 w-3.5 text-blue-600" />
              Withdraw Application
            </button>
          )}
          {openMenu.app.status === 'pending' && (
            <button
              type="button"
              onClick={() => handleDelete(openMenu.app)}
              disabled={deleteMutation.isPending}
              className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-600 transition-colors hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Application
            </button>
          )}
        </div>
      )}

      {withdrawTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="withdraw-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="withdraw-dialog-title" className="text-lg font-bold text-zinc-900">
                  Withdraw Application
                </h2>
                <p className="mt-1 text-xs text-zinc-500">
                  {withdrawTarget.job.title} at{' '}
                  {withdrawTarget.job.company.company_name || withdrawTarget.job.company.username}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWithdrawTarget(null)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveWithdraw} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="withdraw-reason"
                  className="mb-1.5 block text-xs font-semibold text-zinc-800"
                >
                  Withdraw Reason (optional)
                </label>
                <textarea
                  id="withdraw-reason"
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  maxLength={500}
                  rows={4}
                  placeholder="Share why you are withdrawing this application..."
                  className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none focus:border-zinc-400 focus:bg-white"
                />
                <div className="mt-1 flex justify-end text-xs tabular-nums text-zinc-400">
                  {withdrawReason.length} / 500
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setWithdrawTarget(null)}
                  className="cursor-pointer rounded-xl border border-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={withdrawMutation.isPending}
                  className="cursor-pointer rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {withdrawMutation.isPending ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
