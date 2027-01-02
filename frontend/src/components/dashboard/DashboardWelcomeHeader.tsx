'use client';

import { useEffect, useState } from 'react';

interface DashboardWelcomeHeaderProps {
  label: string;
  username?: string;
  description: string;
  loading?: boolean;
}

export function DashboardWelcomeHeader({
  label,
  username,
  description,
  loading = false,
}: DashboardWelcomeHeaderProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const displayName = username
    ? username.charAt(0).toUpperCase() + username.slice(1)
    : 'there';

  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading dashboard header"
        className="flex animate-pulse flex-col gap-5 sm:flex-row sm:items-start sm:justify-between"
      >
        <div className="min-w-0 space-y-3">
          <div className="h-3 w-28 rounded bg-zinc-200" />
          <div className="h-9 w-72 max-w-full rounded-lg bg-zinc-200" />
          <div className="h-4 w-96 max-w-full rounded bg-zinc-100" />
        </div>
        <div className="w-full shrink-0 space-y-2 border-l-0 border-zinc-200 text-left sm:w-52 sm:border-l sm:pl-5 sm:text-right">
          <div className="h-3 w-20 rounded bg-zinc-100 sm:ml-auto" />
          <div className="h-5 w-44 max-w-full rounded bg-zinc-200 sm:ml-auto" />
          <div className="h-6 w-32 max-w-full rounded bg-zinc-100 sm:ml-auto" />
        </div>
      </div>
    );
  }

  const day = now?.toLocaleDateString(undefined, { weekday: 'long' }) ?? '';
  const date = now?.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }) ?? '';
  const time = now?.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }) ?? '';

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
          {label}
        </p>
        <h1 className="mt-2 flex flex-wrap items-center gap-2 text-3xl font-bold tracking-tight text-zinc-900">
          <span>Welcome back, {displayName}</span>
          <span
            className="inline-block origin-[70%_70%] animate-[wave-hand_1.8s_ease-in-out_infinite] text-[0.9em]"
            aria-label="waving hand"
          >
            👋
          </span>
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-500 sm:text-base">
          {description}
        </p>
      </div>

      <div
        className="w-full shrink-0 border-l-0 border-zinc-200 text-left sm:w-52 sm:border-l sm:pl-5 sm:text-right"
        aria-live="polite"
        aria-label={now ? `${day}, ${date}, ${time}` : 'Loading local date and time'}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
          {day || 'Today'}
        </p>
        <p className="mt-1 text-sm font-semibold text-zinc-800">
          {date || '\u00A0'}
        </p>
        <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-zinc-950">
          {time || '\u00A0'}
        </p>
      </div>
    </div>
  );
}
