'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useJob, useJobs } from '@/hooks/useJobs';
import { useMe } from '@/hooks/useAuth';
import { useMyApplications } from '@/hooks/useApplications';
import { useToggleBookmark } from '@/hooks/useBookmarks';
import { ApplyModal } from '@/components/jobs/ApplyModal';
import { JobCard } from '@/components/jobs/JobCard';
import { JobDetailSkeleton } from '@/components/jobs/JobDetailSkeleton';
import { MatchScoreBadge } from '@/components/jobs/MatchScoreBadge';
import {
  ArrowLeft,
  Bookmark,
  ShieldCheck,
  AlertTriangle,
  MapPin,
  Briefcase,
  Users,
  CalendarDays,
  GraduationCap,
  Building2,
} from 'lucide-react';

const JOB_TYPE_LABELS: Record<string, string> = {
  'full-time': 'Full Time',
  'part-time': 'Part Time',
  'contract': 'Contract',
  'internship': 'Internship',
};

const EXPERIENCE_LABELS: Record<string, string> = {
  junior: 'Junior',
  mid: 'Mid Level',
  senior: 'Senior',
};

export function JobDetailClient({ jobId, showFullPageLink = false }: { jobId: number | string; showFullPageLink?: boolean }) {
  const router = useRouter();

  const [showModal, setShowModal] = useState(false);

  const { data: job, isLoading, isError } = useJob(jobId);
  const { data: meData } = useMe();
  const isLoggedIn = typeof window !== 'undefined' && !!localStorage.getItem('access_token');
  const isDeveloper = meData?.role === 'developer';
  const isCompany = meData?.role === 'company';
  const embedded = showFullPageLink;

  const { data: companyJobsData } = useJobs(
    { company: job?.company?.id },
    !embedded && !isCompany && !!job?.company?.id
  );
  const otherCompanyJobs = (companyJobsData?.results ?? []).filter((item) => item.id !== job?.id);

  // Only developers have "my applications"; companies get all applicants for their jobs
  // from the same endpoint, so never use it for already-applied checks.
  const { data: myApps } = useMyApplications();
  const toggleBookmark = useToggleBookmark();

  const alreadyApplied =
    isDeveloper && !!job && (myApps?.results?.some((app) => app.job.id === job.id) ?? false);
  const isOwnCompanyJob =
    isCompany && !!meData && !!job && job.company.username === meData.username;
  const isSaved = job?.is_saved ?? false;

  /* ───── Loading ───── */
  if (isLoading) {
    return <JobDetailSkeleton embedded={showFullPageLink} />;
  }

  /* ───── Error ───── */
  if (isError || !job) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex items-center justify-center">
        <div className="text-center space-y-4 max-w-md px-6 py-12 bg-white rounded-2xl border border-slate-100 shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">Job Not Found</h2>
          <p className="text-slate-600 text-sm">This job listing may have been removed or does not exist.</p>
          <Link
            href="/jobs"
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-xs font-semibold py-2.5 px-5 rounded-lg transition-all duration-200 shadow-sm"
          >
            ← Back to Jobs
          </Link>
        </div>
      </div>
    );
  }

  const salaryRange = job.salary_min !== null && job.salary_max !== null
    ? `${job.salary_min.toLocaleString()} – ${job.salary_max.toLocaleString()} / month`
    : job.salary_min !== null
    ? `From ${job.salary_min.toLocaleString()} / month`
    : job.salary_max !== null
    ? `Up to ${job.salary_max.toLocaleString()} / month`
    : null;
  const salaryDisplay = [
    salaryRange,
    job.salary_negotiable ? 'Negotiable' : null,
  ].filter(Boolean).join(' · ') || 'Not disclosed';
  const locationDisplay = job.is_remote
    ? 'Remote'
    : job.location
    ? `Onsite · ${job.location}`
    : 'Onsite';

  const postedDate = new Date(job.created_at).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const deadlineDate = job.deadline
    ? new Date(job.deadline).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  const experienceYearsDisplay = (() => {
    const min = job.experience_years_min;
    const max = job.experience_years_max;
    if (min != null && max != null) {
      if (min === max) return `${min} ${min === 1 ? 'year' : 'years'}`;
      return `${min}–${max} years`;
    }
    if (min != null) return `${min} ${min === 1 ? 'year' : 'years'}`;
    if (max != null) return `Up to ${max} ${max === 1 ? 'year' : 'years'}`;
    return null;
  })();

  const safetyFlags = job.safety_flags?.filter((flag) => flag.type !== 'potential_duplicate') ?? [];
  const jobFacts = [
    { label: 'Offered Salary', value: salaryDisplay, icon: <span className="text-xs font-bold">रु</span> },
    { label: 'Location', value: locationDisplay, icon: <MapPin className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Job Type', value: JOB_TYPE_LABELS[job.job_type] ?? job.job_type, icon: <Briefcase className="h-4 w-4" aria-hidden="true" /> },
    {
      label: 'Experience Level',
      value: EXPERIENCE_LABELS[job.experience_level] ?? job.experience_level,
      icon: <GraduationCap className="h-4 w-4" aria-hidden="true" />,
    },
    ...(experienceYearsDisplay
      ? [{ label: 'Experience', value: experienceYearsDisplay, icon: <GraduationCap className="h-4 w-4" aria-hidden="true" /> }]
      : []),
    { label: 'Openings', value: `${job.openings ?? 1}`, icon: <Users className="h-4 w-4" aria-hidden="true" /> },
    { label: 'Applicants', value: `${job.application_count}`, icon: <Users className="h-4 w-4" aria-hidden="true" /> },
    ...(deadlineDate ? [{ label: 'Deadline', value: deadlineDate, icon: <CalendarDays className="h-4 w-4" aria-hidden="true" /> }] : []),
  ];

  /* ───── Page ───── */
  return (
    <div className={embedded ? 'bg-transparent pb-8' : 'min-h-screen bg-slate-50/30 pb-16'}>
      <header className={embedded ? 'rounded-2xl border border-slate-100 bg-white py-6' : 'border-b border-slate-100 bg-white py-6'}>
        <div className={embedded ? 'px-5' : 'container mx-auto max-w-7xl px-4'}>
          {!embedded && (
            <div className="mb-4">
              <Link
                href={isCompany ? '/dashboard/company/jobs' : '/jobs'}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-slate-900"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {isCompany ? 'Back to All Jobs' : 'Back to Find Opportunities'}
              </Link>
            </div>
          )}
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                <Building2 className="h-5 w-5 text-slate-400" aria-hidden="true" />
                {job.company.avatar_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={job.company.avatar_url}
                    alt={`${job.company.company_name} logo`}
                    className="absolute inset-0 h-full w-full bg-white object-contain"
                    onError={(event) => {
                      event.currentTarget.style.visibility = 'hidden';
                    }}
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                <MatchScoreBadge jobId={job.id} />
                <span className="inline-flex items-center rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-bold text-zinc-800">
                  {JOB_TYPE_LABELS[job.job_type] ?? job.job_type}
                </span>
                <span className="inline-flex items-center rounded border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[11px] font-bold text-zinc-800">
                  {EXPERIENCE_LABELS[job.experience_level] ?? job.experience_level}
                </span>
                </div>

                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 md:text-3xl">
                  {job.title}
                </h1>

                <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500 md:text-sm">
                  <Link href={`/profile/${job.company.username}`} className="font-bold text-slate-800 transition-colors hover:text-slate-900 hover:underline">
                    {job.company.company_name}
                  </Link>
                  <span className="text-slate-300">•</span>
                  <span>{locationDisplay}</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-slate-400">Posted {postedDate}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:shrink-0">
              {showFullPageLink && (
                <Link
                  href={`/jobs/${job.slug || job.id}`}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900"
                >
                  View on full page
                </Link>
              )}
              {isDeveloper && (
                <button
                  type="button"
                  onClick={() => {
                    if (!isLoggedIn) {
                      const next = window.location.pathname + window.location.search;
                      router.push(`/login?next=${encodeURIComponent(next)}`);
                      return;
                    }
                    toggleBookmark.mutate({ jobId: job.id, saved: isSaved });
                  }}
                  disabled={toggleBookmark.isPending}
                  className={[
                    'inline-flex items-center justify-center gap-1.5 rounded-lg border px-4 py-2.5 text-xs font-semibold transition-all duration-200',
                    isSaved
                      ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  ].join(' ')}
                >
                  <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
                  {isSaved ? 'Saved' : 'Save Job'}
                </button>
              )}
              {isDeveloper && alreadyApplied ? (
                <div className="inline-flex items-center justify-center rounded-lg border border-emerald-100/70 bg-emerald-50 px-5 py-2.5 text-xs font-bold text-emerald-700">
                  ✓ Already Applied
                </div>
              ) : isOwnCompanyJob ? (
                <Link
                  href={`/dashboard/company/applications?job=${job.slug || job.id}`}
                  className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-slate-800 hover:shadow"
                >
                  View Applicants ({job.application_count})
                </Link>
              ) : !isCompany ? (
                <button
                  onClick={() => {
                    if (!isLoggedIn) {
                      const next = window.location.pathname + window.location.search;
                      router.push(`/login?next=${encodeURIComponent(next)}`);
                      return;
                    }
                    if (!isDeveloper) return;
                    setShowModal(true);
                  }}
                  className="rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-800 hover:shadow"
                >
                  Apply Now
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <main className={embedded ? 'px-0 py-5' : 'container mx-auto max-w-7xl px-4 py-6'}>
        <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white">
          <section aria-label="Job facts" className="grid grid-cols-2 border-b border-slate-100 sm:grid-cols-3 xl:grid-cols-6">
            {jobFacts.map(({ label, value, icon }) => (
              <div key={label} className="flex min-w-0 items-center gap-3 border-b border-slate-100 px-4 py-4 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-900">
                  {icon}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400">{label}</p>
                  <p className="break-words text-sm font-semibold text-slate-800">{value}</p>
                </div>
              </div>
            ))}
          </section>

          <div className="space-y-7 px-5 py-6 md:px-7">
            {safetyFlags.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                    <div className="space-y-2">
                      <h2 className="text-sm font-bold text-amber-900">Listing caution: potential warning signs detected</h2>
                      <ul className="space-y-1 text-sm text-amber-800">
                        {safetyFlags.map((flag, index) => (
                            <li key={`${flag.type}-${index}`}>
                              <strong className="capitalize">{flag.type.replace(/_/g, ' ')}:</strong> {flag.message}
                            </li>
                          ))}
                      </ul>
                      <p className="text-xs text-amber-700">
                        Legitimate employers will never ask candidates for equipment fees, wire transfers, or gift cards.
                      </p>
                    </div>
                  </div>
                </div>
              )}

            <section>
              <h2 className="mb-3 text-base font-semibold text-slate-900">Job Description</h2>
              <div className="whitespace-pre-wrap text-sm leading-6 text-slate-600">{job.description}</div>
            </section>

            {job.responsibilities?.trim() && (
              <section className="border-t border-slate-100 pt-6">
                <h2 className="mb-3 text-base font-semibold text-slate-900">Responsibilities</h2>
                <div className="whitespace-pre-wrap text-sm leading-6 text-slate-600">{job.responsibilities}</div>
              </section>
            )}

            <section className="border-t border-slate-100 pt-6">
              <h2 className="mb-3 text-base font-semibold text-slate-900">Requirements</h2>
              <div className="whitespace-pre-wrap text-sm leading-6 text-slate-600">{job.requirements}</div>
            </section>

            <section className="border-t border-slate-100 pt-6">
              <h2 className="mb-3 text-base font-semibold text-slate-900">Required Skills</h2>
              <div className="flex flex-wrap gap-2">
                {job.tech_stack.map((skill) => (
                  <span key={skill} className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700">
                    {skill}
                  </span>
                ))}
              </div>
            </section>

            <section className="border-t border-slate-100 pt-6">
              <h2 className="mb-3 text-base font-semibold text-slate-900">About Company</h2>
              <div className="space-y-1 text-sm">
                <p>
                  <Link href={`/profile/${job.company.username}`} className="font-semibold text-zinc-900 hover:underline">
                    {job.company.company_name}
                  </Link>
                </p>
                {(job.company.company_location || job.company.company_address || job.company.city) && (
                  <p className="text-slate-500">
                    Location: {job.company.company_location || job.company.company_address || job.company.city}
                  </p>
                )}
                {job.company.company_size && (
                  <p className="text-slate-500">{job.company.company_size} employees</p>
                )}
                {job.company.bio?.trim() && (
                  <p className="line-clamp-2 pt-1 text-slate-600">{job.company.bio}</p>
                )}
                {job.company.company_website && (
                  <a
                    href={job.company.company_website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block pt-1 text-zinc-900 hover:underline"
                  >
                    Visit website
                  </a>
                )}
              </div>
            </section>

            <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5 text-xs text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Listing quality score: {job.quality_score ?? 100} / 100</span>
              <span>
                {safetyFlags.length === 0
                  ? 'Verified listing'
                  : 'Review the listing caution above'}
              </span>
            </div>
          </div>
        </div>

        {!embedded && !isCompany && otherCompanyJobs.length > 0 && (
          <section className="mt-10">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                More Jobs from {job.company.company_name || job.company.username}
              </h2>
              <Link
                href={`/profile/${job.company.username}`}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline"
              >
                View company profile →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {otherCompanyJobs.map((otherJob, index) => (
                <Link
                  key={otherJob.id}
                  href={`/jobs/${otherJob.slug || otherJob.id}`}
                  className="block transition-transform duration-200 hover:scale-[1.01]"
                >
                  <JobCard job={otherJob} index={index} />
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Application Modal */}
      {showModal && <ApplyModal job={job} onClose={() => setShowModal(false)} />}
    </div>
  );
}
