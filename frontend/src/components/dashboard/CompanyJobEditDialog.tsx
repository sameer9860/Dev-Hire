'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Loader2, X } from 'lucide-react';
import { TagInput } from '@/components/jobs/TagInput';
import { useUpdateCompanyJob } from '@/hooks/useJobs';
import { jobEditSchema, type JobEditFormData } from '@/schemas/jobSchema';
import type { Job } from '@/types/api';

interface CompanyJobEditDialogProps {
  job: Job;
  onClose: () => void;
}

function nullableNumber(value: unknown): number | null {
  if (value === '' || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function CompanyJobEditDialog({ job, onClose }: CompanyJobEditDialogProps) {
  const updateJob = useUpdateCompanyJob();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<JobEditFormData>({
    resolver: zodResolver(jobEditSchema),
    defaultValues: {
      description: job.description,
      responsibilities: job.responsibilities || '',
      requirements: job.requirements,
      location: job.location,
      is_remote: job.is_remote,
      job_type: job.job_type,
      experience_level: job.experience_level,
      experience_years_min: job.experience_years_min ?? null,
      experience_years_max: job.experience_years_max ?? null,
      openings: job.openings ?? 1,
      tech_stack: job.tech_stack ?? [],
      salary_min: job.salary_min,
      salary_max: job.salary_max,
      salary_negotiable: job.salary_negotiable,
      deadline: job.deadline,
      is_active: job.is_active,
    },
  });

  const techStack = useWatch({ control, name: 'tech_stack' }) ?? [];

  const onSubmit = (values: JobEditFormData) => {
    updateJob.mutate(
      { id: job.id, data: values },
      { onSuccess: onClose },
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-company-job-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 p-5 sm:p-6">
          <div>
            <h2 id="edit-company-job-title" className="text-xl font-bold text-zinc-900">
              Edit Job Listing
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Update job details. The job title cannot be changed.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
            aria-label="Close edit job dialog"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 sm:p-6">
            <div className="sm:col-span-2">
              <label htmlFor="edit-job-title" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Job title
              </label>
              <input
                id="edit-job-title"
                value={job.title}
                readOnly
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-job-description" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Job description
              </label>
              <textarea
                id="edit-job-description"
                rows={4}
                {...register('description')}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400"
              />
              {errors.description && <p className="mt-1 text-xs text-red-600">{errors.description.message}</p>}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-job-responsibilities" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Responsibilities
              </label>
              <textarea
                id="edit-job-responsibilities"
                rows={3}
                {...register('responsibilities')}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400"
              />
              {errors.responsibilities && <p className="mt-1 text-xs text-red-600">{errors.responsibilities.message}</p>}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="edit-job-requirements" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Requirements
              </label>
              <textarea
                id="edit-job-requirements"
                rows={3}
                {...register('requirements')}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400"
              />
              {errors.requirements && <p className="mt-1 text-xs text-red-600">{errors.requirements.message}</p>}
            </div>

            <div>
              <label htmlFor="edit-job-location" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Location
              </label>
              <input
                id="edit-job-location"
                {...register('location')}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400"
              />
              {errors.location && <p className="mt-1 text-xs text-red-600">{errors.location.message}</p>}
            </div>

            <label className="flex items-center gap-2 self-end rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm font-medium text-zinc-700">
              <input type="checkbox" {...register('is_remote')} className="h-4 w-4 accent-zinc-900" />
              Remote role
            </label>

            <div>
              <label htmlFor="edit-job-type" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Employment type
              </label>
              <select id="edit-job-type" {...register('job_type')} className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm">
                <option value="full-time">Full time</option>
                <option value="part-time">Part time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
              </select>
            </div>
            <div>
              <label htmlFor="edit-job-experience" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Experience level
              </label>
              <select id="edit-job-experience" {...register('experience_level')} className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm">
                <option value="junior">Junior</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
              </select>
            </div>

            <div>
              <label htmlFor="edit-job-exp-min" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Minimum experience (years)
              </label>
              <input
                id="edit-job-exp-min"
                type="number"
                min="0"
                {...register('experience_years_min', { setValueAs: nullableNumber })}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
              {errors.experience_years_min && <p className="mt-1 text-xs text-red-600">{errors.experience_years_min.message}</p>}
            </div>
            <div>
              <label htmlFor="edit-job-exp-max" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Maximum experience (years)
              </label>
              <input
                id="edit-job-exp-max"
                type="number"
                min="0"
                {...register('experience_years_max', { setValueAs: nullableNumber })}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
              {errors.experience_years_max && <p className="mt-1 text-xs text-red-600">{errors.experience_years_max.message}</p>}
            </div>
            <div>
              <label htmlFor="edit-job-openings" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Openings
              </label>
              <input
                id="edit-job-openings"
                type="number"
                min="1"
                {...register('openings', { setValueAs: nullableNumber })}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
              {errors.openings && <p className="mt-1 text-xs text-red-600">{errors.openings.message}</p>}
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Tech stack</label>
              <TagInput
                value={techStack}
                onChange={(value) => setValue('tech_stack', value, { shouldDirty: true, shouldValidate: true })}
                placeholder="Add required technologies..."
                error={errors.tech_stack?.message}
              />
            </div>

            <div>
              <label htmlFor="edit-job-salary-min" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Minimum salary
              </label>
              <input
                id="edit-job-salary-min"
                type="number"
                min="1"
                {...register('salary_min', { setValueAs: nullableNumber })}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
              {errors.salary_min && <p className="mt-1 text-xs text-red-600">{errors.salary_min.message}</p>}
            </div>
            <div>
              <label htmlFor="edit-job-salary-max" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Maximum salary
              </label>
              <input
                id="edit-job-salary-max"
                type="number"
                min="1"
                {...register('salary_max', { setValueAs: nullableNumber })}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
              {errors.salary_max && <p className="mt-1 text-xs text-red-600">{errors.salary_max.message}</p>}
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
              <input type="checkbox" {...register('salary_negotiable')} className="h-4 w-4 accent-zinc-900" />
              Salary is negotiable
            </label>
            <div>
              <label htmlFor="edit-job-deadline" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                Application deadline
              </label>
              <input
                id="edit-job-deadline"
                type="date"
                {...register('deadline', { setValueAs: (value) => value || null })}
                className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"
              />
              {errors.deadline && <p className="mt-1 text-xs text-red-600">{errors.deadline.message}</p>}
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-700">
              <input type="checkbox" {...register('is_active')} className="h-4 w-4 accent-zinc-900" />
              Listing is active
            </label>
          </div>

          <div className="sticky bottom-0 flex justify-end gap-2 border-t border-zinc-100 bg-white px-5 py-4 sm:px-6">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateJob.isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {updateJob.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {updateJob.isPending ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
