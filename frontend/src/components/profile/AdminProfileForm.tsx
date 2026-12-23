'use client';

import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useUpdateProfile } from '@/hooks/useProfile';
import { adminProfileSchema, type AdminProfileFormData } from '@/schemas/profileSchema';
import type { User } from '@/types/api';
import api from '@/lib/api';
import { UserAvatar } from '@/components/UserAvatar';
import { Loader2, Upload, UserRound } from 'lucide-react';

export function AdminProfileSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading admin profile"
      className="min-h-screen bg-zinc-50/50 py-10"
    >
      <div className="mx-auto max-w-3xl animate-pulse space-y-6 px-4 sm:px-6">
        <div className="space-y-2">
          <div className="h-3 w-16 rounded bg-zinc-200" />
          <div className="h-8 w-48 rounded bg-zinc-200" />
          <div className="h-4 w-72 max-w-full rounded bg-zinc-100" />
        </div>
        <div className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-zinc-200" />
            <div className="h-9 w-32 rounded-xl bg-zinc-100" />
          </div>
          <div className="space-y-4 border-t border-zinc-100 pt-6">
            <div className="h-5 w-36 rounded bg-zinc-200" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {[...Array(4)].map((_, index) => (
                <div key={index} className="h-11 rounded-xl bg-zinc-100" />
              ))}
              <div className="h-24 rounded-xl bg-zinc-100 sm:col-span-2" />
            </div>
          </div>
          <div className="flex justify-end border-t border-zinc-100 pt-5">
            <div className="h-10 w-32 rounded-xl bg-zinc-200" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function AdminProfileForm({ profile }: { profile: User }) {
  const updateProfile = useUpdateProfile();
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url || '');
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<AdminProfileFormData>({
    resolver: zodResolver(adminProfileSchema),
    defaultValues: {
      first_name: profile.first_name || '',
      last_name: profile.last_name || '',
      bio: profile.bio || '',
      avatar_url: profile.avatar_url || '',
    },
  });

  const uploadAvatar = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/auth/upload/', formData);
      setValue('avatar_url', data.url, { shouldDirty: true, shouldValidate: true });
      setAvatarUrl(data.url);
      toast.info('Photo uploaded. Save your profile to apply the change.');
    } catch (error) {
      const detail = axios.isAxiosError(error) ? error.response?.data?.detail : undefined;
      toast.error(typeof detail === 'string' ? detail : 'Could not upload your profile photo.');
    } finally {
      setIsUploadingAvatar(false);
      event.target.value = '';
    }
  };

  const saveProfile = (values: AdminProfileFormData) => {
    updateProfile.mutate(values, {
      onSuccess: () => toast.success('Admin profile updated.'),
      onError: (error) => toast.error(error.message || 'Could not update your profile.'),
    });
  };

  return (
    <div className="min-h-screen bg-zinc-50/50 py-10">
      <div className="mx-auto max-w-3xl space-y-6 px-4 sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-400">
            Account
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-900">
            Admin Profile
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage the private details shown on your DevHire account.
          </p>
        </div>

        <form
          onSubmit={handleSubmit(saveProfile)}
          className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:p-8"
        >
          <section aria-labelledby="admin-profile-photo-heading">
            <h2 id="admin-profile-photo-heading" className="text-lg font-bold text-zinc-900">
              Profile photo
            </h2>
            <div className="mt-4 flex items-center gap-4">
              <UserAvatar src={avatarUrl} name={profile.username} size="lg" />
              <div>
                <input
                  id="admin-avatar-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={uploadAvatar}
                  className="sr-only"
                  disabled={isUploadingAvatar}
                />
                <label
                  htmlFor="admin-avatar-upload"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4" />
                  )}
                  {isUploadingAvatar ? 'Uploading…' : 'Upload photo'}
                </label>
                <p className="mt-1.5 text-xs text-zinc-500">JPG, PNG, WebP, or GIF.</p>
              </div>
            </div>
            <input type="hidden" {...register('avatar_url')} />
          </section>

          <section aria-labelledby="admin-account-heading" className="border-t border-zinc-100 pt-6">
            <h2 id="admin-account-heading" className="text-lg font-bold text-zinc-900">
              Account details
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="admin-first-name" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                  First name
                </label>
                <input
                  id="admin-first-name"
                  autoComplete="given-name"
                  maxLength={150}
                  {...register('first_name')}
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400"
                />
                {errors.first_name && (
                  <p className="mt-1 text-xs text-red-600">{errors.first_name.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="admin-last-name" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                  Last name
                </label>
                <input
                  id="admin-last-name"
                  autoComplete="family-name"
                  maxLength={150}
                  {...register('last_name')}
                  className="w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400"
                />
                {errors.last_name && (
                  <p className="mt-1 text-xs text-red-600">{errors.last_name.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="admin-username" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                  Username
                </label>
                <div className="relative">
                  <UserRound className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    id="admin-username"
                    value={profile.username}
                    readOnly
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pl-9 pr-3.5 text-sm text-zinc-500"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="admin-email" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                  Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  value={profile.email}
                  readOnly
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="admin-bio" className="mb-1.5 block text-sm font-semibold text-zinc-800">
                  About
                </label>
                <textarea
                  id="admin-bio"
                  rows={4}
                  maxLength={500}
                  {...register('bio')}
                  className="w-full resize-y rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-400"
                />
                <div className="mt-1 flex justify-between gap-3">
                  {errors.bio ? (
                    <p className="text-xs text-red-600">{errors.bio.message}</p>
                  ) : (
                    <span />
                  )}
                  <span className="text-xs text-zinc-400">Maximum 500 characters</span>
                </div>
              </div>
            </div>
          </section>

          <div className="flex justify-end border-t border-zinc-100 pt-5">
            <button
              type="submit"
              disabled={updateProfile.isPending || isUploadingAvatar}
              className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {updateProfile.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {updateProfile.isPending ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
