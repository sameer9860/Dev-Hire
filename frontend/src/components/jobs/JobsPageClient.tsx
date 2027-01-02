'use client';

import { useState, useEffect, useRef, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useJobs, useJobRecommendations } from '@/hooks/useJobs';
import { useMe } from '@/hooks/useAuth';
import { JobCard } from '@/components/jobs/JobCard';
import { JobCardSkeleton } from '@/components/jobs/JobCardSkeleton';
import { JobDetailClient } from '@/components/jobs/JobDetailClient';
import { JobDetailSkeleton } from '@/components/jobs/JobDetailSkeleton';
import { JobsPageSkeleton } from '@/components/jobs/JobsPageSkeleton';
import { JobFiltersPanel } from '@/components/jobs/JobFilters';
import { Pagination } from '@/components/jobs/Pagination';
import type { Job, JobFilters, JobType, ExperienceLevel, PersonalizedJobRecommendation } from '@/types/api';
import { Search, SlidersHorizontal, RefreshCw, X, ChevronUp, ChevronDown, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

function isJobOpen(job: Job | PersonalizedJobRecommendation): boolean {
  if ('is_active' in job && job.is_active === false) return false;
  if (!job.deadline) return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(job.deadline);
  const endOfDeadline = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 59, 999)
    : new Date(job.deadline);
  if (!match) endOfDeadline.setHours(23, 59, 59, 999);
  return endOfDeadline.getTime() >= Date.now();
}

function JobsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Extract query parameters from the URL
  const page = parseInt(searchParams.get('page') || '1', 10);
  const search = searchParams.get('search') || '';
  const job_type = (searchParams.get('job_type') as JobType) || undefined;
  const experience_level = (searchParams.get('experience_level') as ExperienceLevel) || undefined;
  const ordering = searchParams.get('ordering') || undefined;
  const is_remote_param = searchParams.get('is_remote');
  const is_remote = is_remote_param === 'true' ? true : is_remote_param === 'false' ? false : undefined;

  // Build the unified filters object for the backend query
  const filters: JobFilters = {
    page,
    search,
    job_type,
    experience_level,
    ordering,
    is_remote,
  };

  // Local state for the search input to ensure it is highly responsive
  const [searchInput, setSearchInput] = useState(search);
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  // Mobile filter drawer state
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Keep local search input value synced with URL updates (e.g. on clear filters, or back button navigation)
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Clean up timeouts on component unmount
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  // Fetch data using the useJobs query hook
  const { data, isLoading, isError, refetch, isFetching } = useJobs(filters);

  // Debounced search updates URL query parameters
  const debouncedUpdateSearch = useCallback((value: string) => {
    if (debounceTimeoutRef.current) {
      clearTimeout(debounceTimeoutRef.current);
    }

    debounceTimeoutRef.current = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (value) {
        params.set('search', value);
      } else {
        params.delete('search');
      }
        // preserve ordering when updating search
        const ordering = params.get('ordering');
        if (ordering) params.set('ordering', ordering);
      // Always reset to page 1 on new searches
      params.delete('page');
      router.push(`${pathname}?${params.toString()}`, { scroll: false });
    }, 400);
  }, [pathname, router]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchInput(value);
    debouncedUpdateSearch(value);
  };

  // Select filters update URL parameters immediately (resets page to 1)
  const handleFilterChange = (newFilters: JobFilters) => {
    const params = new URLSearchParams(window.location.search);

    if (newFilters.job_type) {
      params.set('job_type', newFilters.job_type);
    } else {
      params.delete('job_type');
    }

    if (newFilters.experience_level) {
      params.set('experience_level', newFilters.experience_level);
    } else {
      params.delete('experience_level');
    }

    if (newFilters.is_remote !== undefined) {
      params.set('is_remote', String(newFilters.is_remote));
    } else {
      params.delete('is_remote');
    }

    if (newFilters.ordering) {
      params.set('ordering', newFilters.ordering);
    } else {
      params.delete('ordering');
    }

    params.delete('page');
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // Page index update helper
  const handlePageChange = (newPage: number) => {
    const params = new URLSearchParams(window.location.search);
    if (newPage > 1) {
      params.set('page', String(newPage));
    } else {
      params.delete('page');
    }
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  // Resets all parameters
  const clearFilters = () => {
    setSearchInput('');
    router.push(pathname, { scroll: false });
  };

  const { data: user } = useMe();
  // `mounted` prevents the "Recommended For You" button from appearing in SSR
  // (server has no auth context) and then popping in on the client — which
  // causes the React hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const isDeveloper = mounted && user?.role === 'developer';
  const [showRecommendedOnly, setShowRecommendedOnly] = useState(false);

  const { data: recsData, isLoading: isLoadingRecs } = useJobRecommendations(15, isDeveloper);
  const recommendations = (recsData?.results ?? []).filter(isJobOpen);

  const rawJobs = (data?.results ?? []).filter(isJobOpen);
  const jobs = (showRecommendedOnly && isDeveloper) ? recommendations : rawJobs;
  const activeCount = (showRecommendedOnly && isDeveloper) ? recommendations.length : rawJobs.length;
  const activeLoading = (showRecommendedOnly && isDeveloper) ? isLoadingRecs : isLoading;

  // Master-detail selection state for large screens
  const [selectedJobId, setSelectedJobId] = useState<number | null>(null);
  const jobCardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const detailPaneRef = useRef<HTMLDivElement | null>(null);

  const currentIndex = jobs.findIndex((j) => j.id === selectedJobId);

  const selectPrevJob = () => {
    if (currentIndex > 0) {
      const prev = jobs[currentIndex - 1];
      setSelectedJobId(prev.id);
      jobCardRefs.current[prev.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const selectNextJob = () => {
    if (currentIndex >= 0 && currentIndex < jobs.length - 1) {
      const next = jobs[currentIndex + 1];
      setSelectedJobId(next.id);
      jobCardRefs.current[next.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  // Only the right-hand detail scrolls. Reset it when the active card changes.
  useEffect(() => {
    detailPaneRef.current?.scrollTo({ top: 0 });
  }, [selectedJobId]);

  // When results load, default select the first job if none selected
  useEffect(() => {
    if (!selectedJobId && jobs.length > 0) {
      setSelectedJobId(jobs[0].id);
    }
    // If selected job disappeared from results, reset to first
    if (selectedJobId && !jobs.find((j) => j.id === selectedJobId)) {
      setSelectedJobId(jobs.length > 0 ? jobs[0].id : null);
    }
  }, [jobs, selectedJobId]);

  return (
    <div className="min-h-screen bg-white lg:flex lg:h-[calc(100vh-3.5rem)] lg:min-h-0 lg:flex-col lg:overflow-hidden">
      {/* Header */}
      <header className="shrink-0 border-b border-gray-200 bg-white">
        <div className="container mx-auto px-4 py-6 lg:py-4 max-w-7xl">
          <div className="flex items-center justify-between mb-4 lg:mb-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Tech Jobs</h1>
              <p className="text-gray-600 text-sm mt-0.5">Find your next opportunity</p>
            </div>
            {mounted && user && !isDeveloper && (
              <Link href="/jobs/post">
                <Button className="bg-blue-600 hover:bg-blue-700 text-white">Post a Job</Button>
              </Link>
            )}
          </div>

          {/* Search Bar */}
          <div className="flex gap-2 mt-3">
            <div className="flex-1 relative flex items-center">
              <Search className="absolute left-3 h-4 w-4 text-gray-400" />
              <Input
                type="text"
                placeholder="Search jobs by title, description or keywords..."
                value={searchInput}
                onChange={handleSearchChange}
                className="pl-10 border-gray-200 focus-visible:ring-blue-500 focus-visible:border-blue-500"
              />
            </div>
            {/* Mobile filter button — only visible below lg */}
            <button
              onClick={() => setShowMobileFilters(true)}
              className="lg:hidden relative flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              aria-label="Open filters"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Filters</span>
              {(job_type || experience_level || is_remote !== undefined) && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-blue-600 border-2 border-white" />
              )}
            </button>
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition disabled:opacity-50"
              aria-label="Refresh job listings"
            >
              <RefreshCw className={`h-5 w-5 ${isFetching ? 'animate-spin' : ''}`} />
            </button>
          </div>
          {/* Inline filters row under search bar (desktop & mobile) */}
          <div className="mt-3">
            <div className="container px-0">
              <JobFiltersPanel filters={filters} onChange={handleFilterChange} inline={true} />
            </div>
          </div>

          {/* Discovery View Switcher */}
          <div className="flex items-center gap-2.5 mt-3 pt-2.5 border-t border-gray-100">
            <button
              onClick={() => setShowRecommendedOnly(false)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                !showRecommendedOnly
                  ? 'bg-zinc-900 text-white shadow-xs'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80'
              }`}
            >
              All Opportunities
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                !showRecommendedOnly ? 'bg-zinc-700 text-zinc-100' : 'bg-zinc-200 text-zinc-700'
              }`}>
                {rawJobs.length === (data?.results?.length ?? 0) ? (data?.count ?? 0) : rawJobs.length}
              </span>
            </button>

            {isDeveloper && (
              <button
                onClick={() => setShowRecommendedOnly(true)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  showRecommendedOnly
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-xs'
                    : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200/60'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Recommended For You
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  showRecommendedOnly ? 'bg-indigo-800 text-indigo-100' : 'bg-indigo-200 text-indigo-800'
                }`}>
                  {recommendations.length}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto max-w-7xl px-4 py-8 lg:min-h-0 lg:flex-1 lg:overflow-hidden lg:py-4">
        <div className="grid grid-cols-1 items-start gap-8 lg:h-full lg:min-h-0 lg:grid-cols-4">
          {/* Left: scrollable job cards list (desktop) or grid (mobile) */}
          <div className="col-span-1 lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:overflow-hidden">
            {/* Desktop master-detail list with Up/Down Slider Navigator */}
            <div className="hidden space-y-3 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-hidden">
              {activeLoading && (
                <>
                  <div className="h-10 rounded-xl bg-zinc-50 border border-zinc-200 animate-pulse" />
                  <div className="space-y-3 max-h-[calc(100vh-230px)] overflow-hidden">
                    {[...Array(4)].map((_, i) => (
                      <JobCardSkeleton key={i} />
                    ))}
                  </div>
                </>
              )}

              {!activeLoading && jobs.length === 0 && (
                <div className="p-8 text-center bg-zinc-50 border border-zinc-200 rounded-2xl">
                  <p className="text-sm font-semibold text-zinc-800">No jobs match your criteria</p>
                  <p className="text-xs text-zinc-500 mt-1">
                    {showRecommendedOnly
                      ? 'Add skills and location to your profile to get personalized AI matches!'
                      : 'Try broadening your search or clearing filters.'}
                  </p>
                </div>
              )}

              {!activeLoading && jobs.length > 0 && (
                <div className="flex items-center justify-between p-2.5 bg-zinc-50 border border-zinc-200 rounded-xl text-xs shadow-xs">
                  <span className="font-semibold text-zinc-700">
                    Job {currentIndex >= 0 ? currentIndex + 1 : 0} of {jobs.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={selectPrevJob}
                      disabled={currentIndex <= 0}
                      className="p-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-white text-zinc-700 transition-colors shadow-xs cursor-pointer"
                      title="Previous Job (Up)"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={selectNextJob}
                      disabled={currentIndex < 0 || currentIndex >= jobs.length - 1}
                      className="p-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-100 disabled:opacity-30 disabled:hover:bg-white text-zinc-700 transition-colors shadow-xs cursor-pointer"
                      title="Next Job (Down)"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {!activeLoading && (
                <div className="jobs-pane-scrollbar min-h-0 flex-1 space-y-3 overflow-y-scroll p-1 pr-2 scroll-smooth">
                  {jobs.map((job, index) => (
                    <div
                      key={job.id}
                      ref={(el) => { jobCardRefs.current[job.id] = el; }}
                      onClick={() => {
                        setSelectedJobId(job.id);
                        jobCardRefs.current[job.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      }}
                      className={`cursor-pointer transition-all ${selectedJobId === job.id ? 'ring-2 ring-blue-500 rounded-2xl shadow-sm' : ''}`}
                    >
                      <JobCard job={job} index={index} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mobile: grid of cards as before */}
            <div className="block lg:hidden">
              {activeLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {[...Array(4)].map((_, i) => (
                    <JobCardSkeleton key={i} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                  {jobs.map((job, index) => (
                    <Link href={`/jobs/${job.slug || job.id}`} key={job.id} className="block hover:scale-[1.01] transition-transform duration-200">
                      <JobCard job={job} index={index} />
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {/* Desktop pagination */}
            {!activeLoading && !showRecommendedOnly && (
              <div className="hidden lg:block shrink-0">
                <Pagination
                  currentPage={page}
                  totalCount={data?.count ?? 0}
                  pageSize={10}
                  onPageChange={handlePageChange}
                />
              </div>
            )}
          </div>

          {/* Right: scrollable job detail pane */}
          <div
            ref={detailPaneRef}
            className="jobs-pane-scrollbar col-span-1 lg:col-span-3 lg:h-full lg:min-h-0 lg:overflow-y-scroll lg:pr-2"
          >
            <div className="mb-6 flex justify-between items-center lg:hidden">
              <h2 className="text-lg font-bold text-gray-900">
                {activeLoading ? 'Searching...' : `${activeCount} Job${activeCount === 1 ? '' : 's'}${showRecommendedOnly ? ' · Recommended For You' : ''}`}
              </h2>
            </div>

            {/* Error */}
            {isError && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
                <p className="text-red-700 font-semibold mb-2">Could not load jobs</p>
                <p className="text-red-600 text-sm mb-4">Please try again later</p>
                <Button onClick={() => refetch()} variant="outline" className="border-red-200 text-red-700 hover:bg-red-100">
                  Retry
                </Button>
              </div>
            )}

            {/* Loading — same detail skeleton as JobDetailClient */}
            {activeLoading && (
              <div className="hidden lg:block">
                <JobDetailSkeleton embedded />
              </div>
            )}

            {/* Empty */}
            {!activeLoading && !isError && jobs.length === 0 && (
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-12 text-center">
                <p className="text-gray-600 font-medium mb-3">No jobs found</p>
                <p className="text-gray-500 text-sm mb-6">Try adjusting your search query or filters</p>
                <Button onClick={clearFilters} className="bg-blue-600 hover:bg-blue-700 text-white">
                  Clear Filters
                </Button>
              </div>
            )}

            {/* Desktop: show selected job detail in-place */}
            {!activeLoading && !isError && jobs.length > 0 && (
              <>
                {/* On large screens show detail panel, on mobile the grid above handles listing */}
                <div className="hidden lg:block">
                  {selectedJobId ? (
                    // JobDetailClient contains Apply Now and full details; add "View on full page" link inside it
                    // so users can open the standalone page
                    <JobDetailClient jobId={selectedJobId} showFullPageLink={true} />
                  ) : (
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center">
                      <p className="text-gray-600">Select a job to view details</p>
                    </div>
                  )}
                </div>

                {/* Mobile pagination (keeps same behavior) */}
                <div className="block lg:hidden mt-6">
                  <Pagination
                    currentPage={page}
                    totalCount={data?.count ?? 0}
                    pageSize={10}
                    onPageChange={handlePageChange}
                  />
                </div>
              </>
            )}
          </div>
        </div>
      </main>

      {/* Mobile Filter Drawer */}
      {showMobileFilters && (
        <div className="fixed inset-0 z-50 lg:hidden">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setShowMobileFilters(false)}
          />
          {/* Slide-up panel */}
          <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-2xl shadow-2xl max-h-[85vh] overflow-y-auto animate-in slide-in-from-bottom duration-200">
            <div className="sticky top-0 bg-white rounded-t-2xl px-6 pt-5 pb-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-bold text-gray-900 flex items-center gap-2">
                <SlidersHorizontal className="h-4 w-4" />
                Filters
              </h2>
              <div className="flex items-center gap-4">
                {(job_type || experience_level || is_remote !== undefined || search) && (
                  <button
                    onClick={() => { clearFilters(); setShowMobileFilters(false); }}
                    className="text-sm font-semibold text-blue-600 hover:text-blue-700"
                  >
                    Clear all
                  </button>
                )}
                <button
                  onClick={() => setShowMobileFilters(false)}
                  className="p-1 rounded-lg hover:bg-gray-100 transition-colors"
                  aria-label="Close filters"
                >
                  <X className="h-5 w-5 text-gray-500" />
                </button>
              </div>
            </div>
            <div className="px-6 py-5">
              <JobFiltersPanel filters={filters} onChange={(f) => { handleFilterChange(f); }} />
            </div>
            <div className="sticky bottom-0 bg-white px-6 pb-6 pt-3 border-t border-gray-100">
              <button
                onClick={() => setShowMobileFilters(false)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl transition-colors"
              >
                Show {data?.count ?? 0} Result{data?.count === 1 ? '' : 's'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function JobsPageClient() {
  return (
    <Suspense fallback={<JobsPageSkeleton />}>
      <JobsContent />
    </Suspense>
  );
}
