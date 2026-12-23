'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useMe } from '@/hooks/useAuth';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import api from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import {
  companyProfileSchema,
  type CompanyProfileFormData,
} from '@/schemas/profileSchema';
import { ProfileSkeleton } from '@/components/profile/ProfileSkeleton';
import { DeveloperProfileEditor } from '@/components/profile/DeveloperProfileEditor';
import {
  AdminProfileForm,
  AdminProfileSkeleton,
} from '@/components/profile/AdminProfileForm';
import { ArrowLeft, Globe, Building, Plus, Upload, Trash2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import {
  COMPANY_CATEGORIES,
  COMPANY_SOCIAL_PLATFORMS,
  NEPAL_PROVINCES,
} from '@/lib/profileOptions';

export default function ProfilePage() {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useMe();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const updateProfile = useUpdateProfile();
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (!user && !userLoading) {
      router.push('/login');
    }
  }, [user, userLoading, router]);

  if (userLoading || profileLoading) {
    if (user?.role === 'admin' || user?.is_staff || user?.is_superuser) {
      return <AdminProfileSkeleton />;
    }
    return <ProfileSkeleton showSectionNavigation={user?.role === 'developer'} />;
  }

  if (!user || !profile) {
    return null;
  }

  if (user.role === 'admin' || user.is_staff || user.is_superuser) {
    return <AdminProfileForm profile={profile} />;
  }

  if (profile.role !== 'company') {
    return <DeveloperProfileEditor activeSection="about-resume" />;
  }

  return (
    <div className="min-h-screen bg-zinc-50/50 py-10">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="mb-6 flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-sm text-zinc-500 transition-colors hover:text-zinc-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <Link
            href={`/profile/${user.username}`}
            className="text-sm font-medium text-zinc-900 hover:underline"
          >
            View Public Profile
          </Link>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:p-8">
            <div className="flex flex-col items-center gap-5 sm:flex-row">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-zinc-950 text-2xl font-bold text-white shadow-md">
                {profile.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar_url}
                    alt={profile.username}
                    className="h-full w-full rounded-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = 'none';
                    }}
                  />
                ) : null}
                {!profile.avatar_url ? profile.username.substring(0, 2).toUpperCase() : null}
              </div>
              <div className="text-center sm:text-left">
                <h1 className="text-2xl font-bold text-zinc-900">{profile.username}</h1>
                <p className="text-sm capitalize text-zinc-500">{profile.role} account</p>
              </div>
            </div>
          </div>

          {successMessage && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm font-medium text-green-700 animate-in fade-in duration-200">
              {successMessage}
            </div>
          )}

          {updateProfile.error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
              {updateProfile.error.message || 'An error occurred while saving your profile.'}
            </div>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:p-8">
            <CompanyProfileForm
              profile={profile}
              onSubmit={(data) => {
                const cleanData = {
                  ...data,
                  company_social_links: (data.company_social_links || []).filter(
                    (l) => l && l.url && l.url.trim()
                  ),
                };

                updateProfile.mutate(cleanData, {
                  onSuccess: () => {
                    toast.success('Company profile updated successfully!');
                    setSuccessMessage('Company profile updated successfully! Redirecting...');
                    setTimeout(() => {
                      setSuccessMessage('');
                      router.push(`/profile/${profile.username}`);
                    }, 1500);
                  },
                  onError: (err) => {
                    toast.error(err.message || 'Failed to update company profile.');
                  },
                });
              }}
              isSaving={updateProfile.isPending}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────
   COMPANY PROFILE FORM
   ────────────────────────────────────────────────────────────────── */
interface CompanyFormProps {
  profile: any;
  onSubmit: (data: CompanyProfileFormData) => void;
  isSaving: boolean;
}

function CompanyProfileForm({ profile, onSubmit, isSaving }: CompanyFormProps) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CompanyProfileFormData>({
    resolver: zodResolver(companyProfileSchema),
    defaultValues: {
      bio: profile.bio || '',
      avatar_url: profile.avatar_url || '',
      company_name: profile.company_name || '',
      contact_person: profile.contact_person || '',
      company_website: profile.company_website || '',
      company_size: profile.company_size || '',
      company_category: profile.company_category || '',
      company_founded: profile.company_founded || '',
      company_province: profile.company_province || '',
      company_district: profile.company_district || '',
      company_location: profile.company_location || '',
      company_address: profile.company_address || '',
      company_photos: Array.isArray(profile.company_photos) ? profile.company_photos : [],
      company_email: profile.company_email || profile.email || '',
      company_phone: profile.company_phone || '',
      company_social_links: Array.isArray(profile.company_social_links) ? profile.company_social_links : [],
    },
  });

  const avatarUrlWatch = watch('avatar_url');
  const companyPhotos = watch('company_photos') ?? [];
  const companySocialLinks = watch('company_social_links') ?? [];

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoUploadError, setLogoUploadError] = useState('');

  const onLogoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    setLogoUploadError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/auth/upload/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setValue('avatar_url', data.url, { shouldValidate: true, shouldDirty: true });
      toast.success('Company logo uploaded. Click "Save Profile" to save changes.');
    } catch (err: any) {
      const message =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.response?.data ||
        err.message ||
        'Failed to upload logo. Please try again.';
      setLogoUploadError(String(message));
      toast.error(String(message));
    } finally {
      setUploadingLogo(false);
    }
  };

  const [uploadingPhotoIndex, setUploadingPhotoIndex] = useState<number | null>(null);
  const [isAddingPhoto, setIsAddingPhoto] = useState(false);

  const removeCompanyPhoto = (index: number) => {
    setValue('company_photos', companyPhotos.filter((_, photoIndex) => photoIndex !== index), {
      shouldDirty: true,
      shouldValidate: true,
    });
    toast.info('Photo removed from gallery. Click "Save Profile" to save changes.');
  };

  const onCompanyPhotoUpload = async (file: File, index?: number) => {
    if (!file) return;
    if (index !== undefined) {
      setUploadingPhotoIndex(index);
    } else {
      setIsAddingPhoto(true);
    }
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (index !== undefined) {
        formData.append('index', index.toString());
      }
      const { data } = await api.post('/auth/company-photos/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const photos = data.company_photos || [...companyPhotos];
      setValue('company_photos', photos, { shouldDirty: true, shouldValidate: true });
      const isReplace = index !== undefined;
      toast.success(isReplace ? 'Gallery photo replaced successfully.' : 'Photo added to your company gallery.');
      queryClient.invalidateQueries({ queryKey: ['activity-log'] });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      queryClient.invalidateQueries({ queryKey: ['me'] });
    } catch (err: any) {
      const message = err.response?.data?.detail || 'Failed to upload photo. Please try again.';
      toast.error(message);
    } finally {
      setUploadingPhotoIndex(null);
      setIsAddingPhoto(false);
    }
  };

  const addCompanySocialLink = () => {
    setValue('company_social_links', [...companySocialLinks, { platform: 'website', url: '' }], {
      shouldDirty: true,
      shouldValidate: true,
    });
    toast.info('Social link added. Enter the URL and save your profile.');
  };

  const updateCompanySocialLink = (index: number, field: 'platform' | 'url', value: string) => {
    const updated = [...companySocialLinks];
    updated[index] = { ...updated[index], [field]: value };
    setValue('company_social_links', updated, { shouldDirty: true, shouldValidate: true });
  };

  const removeCompanySocialLink = (index: number) => {
    setValue(
      'company_social_links',
      companySocialLinks.filter((_, socialIndex) => socialIndex !== index),
      { shouldDirty: true, shouldValidate: true },
    );
    toast.info('Social link removed. Click "Save Profile" to save changes.');
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div>
        <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Company Logo</label>
        <div className="flex items-center gap-4">
          {avatarUrlWatch && (avatarUrlWatch.startsWith('http://') || avatarUrlWatch.startsWith('https://') || avatarUrlWatch.startsWith('/') || avatarUrlWatch.startsWith('data:')) && (
            <div className="h-16 w-16 flex-shrink-0 overflow-hidden rounded-full border bg-zinc-150">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatarUrlWatch} alt="Preview" className="h-full w-full object-cover" />
            </div>
          )}
          <input
            type="file"
            accept="image/*"
            onChange={onLogoFileChange}
            className="hidden"
            id="logo-file-upload"
          />
          <label
            htmlFor="logo-file-upload"
            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 shadow-sm transition-colors hover:bg-zinc-50"
          >
            {uploadingLogo ? 'Uploading...' : avatarUrlWatch ? 'Replace logo' : 'Upload from device'}
          </label>
          {logoUploadError && <p className="text-xs text-red-500">{logoUploadError}</p>}
        </div>
        <input type="hidden" {...register('avatar_url')} />
        {errors.avatar_url && <p className="mt-1.5 text-xs text-red-500">{errors.avatar_url.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Company Name *</label>
        <input
          {...register('company_name')}
          type="text"
          placeholder="e.g. Acme Corp"
          className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
        />
        {errors.company_name && <p className="text-red-500 text-xs mt-1.5">{errors.company_name.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Contact Person Full Name</label>
        <input
          {...register('contact_person')}
          type="text"
          placeholder="e.g. John Doe"
          className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
        />
        {errors.contact_person && <p className="text-red-500 text-xs mt-1.5">{errors.contact_person.message}</p>}
      </div>

      <div>
        <label className="block text-sm font-semibold text-zinc-800 mb-1.5">About Company</label>
        <textarea
          {...register('bio')}
          placeholder="Describe your company, culture, values, and why talent should join your team..."
          rows={4}
          className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
        />
        {errors.bio && <p className="text-red-500 text-xs mt-1.5">{errors.bio.message}</p>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">
            <span className="flex items-center gap-1.5">
              <Globe className="w-4 h-4 text-zinc-600" />
              Company Website
            </span>
          </label>
          <input
            {...register('company_website')}
            type="text"
            placeholder="acme.co or https://acme.co"
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          />
          {errors.company_website && <p className="text-red-500 text-xs mt-1.5">{errors.company_website.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">
            <span className="flex items-center gap-1.5">
              <Building className="w-4 h-4 text-zinc-600" />
              Company Size
            </span>
          </label>
          <select
            {...register('company_size')}
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          >
            <option value="">Select size...</option>
            <option value="1-10">1-10 employees</option>
            <option value="11-50">11-50 employees</option>
            <option value="51-200">51-200 employees</option>
            <option value="201-500">201-500 employees</option>
            <option value="500+">500+ employees</option>
          </select>
          {errors.company_size && <p className="text-red-500 text-xs mt-1.5">{errors.company_size.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Category</label>
          <select
            {...register('company_category')}
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          >
            <option value="">Select category...</option>
            {COMPANY_CATEGORIES.map((category) => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Founded Year</label>
          <input
            {...register('company_founded')}
            type="text"
            placeholder="2020"
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Province</label>
          <select
            {...register('company_province')}
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          >
            <option value="">Select province...</option>
            {NEPAL_PROVINCES.map((prov) => (
              <option key={prov} value={prov}>{prov}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">District</label>
          <input
            {...register('company_district')}
            type="text"
            placeholder="e.g. Kathmandu"
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Location</label>
          <input
            {...register('company_location')}
            type="text"
            placeholder="Kathmandu, Nepal"
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Address</label>
          <input
            {...register('company_address')}
            type="text"
            placeholder="123 Business Park, Kathmandu"
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          />
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <label className="block text-sm font-semibold text-zinc-800">Company Photos</label>
            <p className="text-xs text-zinc-500">Upload workplace photos directly from your computer (max 5 photos).</p>
          </div>
          {companyPhotos.filter(Boolean).length < 5 && (
            <div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                id="company-photo-header-upload"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onCompanyPhotoUpload(file);
                    event.target.value = '';
                  }
                }}
              />
              <label
                htmlFor="company-photo-header-upload"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-zinc-800"
              >
                {isAddingPhoto ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                Add photo
              </label>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {companyPhotos.filter(Boolean).map((photo, index) => (
            <div
              key={`company-photo-${index}`}
              className="group relative h-28 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100 shadow-2xs"
            >
              <img
                src={photo}
                alt={`Company photo ${index + 1}`}
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
              {uploadingPhotoIndex === index && (
                <div className="absolute inset-0 flex items-center justify-center bg-zinc-950/40 backdrop-blur-xs">
                  <Loader2 className="h-5 w-5 animate-spin text-white" />
                </div>
              )}
              {/* Overlay Actions */}
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-zinc-950/60 opacity-0 transition-opacity duration-200 group-hover:opacity-100 p-2">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  id={`company-photo-replace-${index}`}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      onCompanyPhotoUpload(file, index);
                      event.target.value = '';
                    }
                  }}
                />
                <label
                  htmlFor={`company-photo-replace-${index}`}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-white/90 text-zinc-700 hover:bg-white hover:text-zinc-950 shadow-xs"
                  title="Replace photo from computer"
                >
                  <Upload className="h-4 w-4" />
                </label>
                <button
                  type="button"
                  onClick={() => removeCompanyPhoto(index)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-red-600/90 text-white hover:bg-red-600 shadow-xs"
                  title="Remove photo"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}

          {companyPhotos.filter(Boolean).length < 5 && (
            <div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                id="company-photo-grid-upload"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    onCompanyPhotoUpload(file);
                    event.target.value = '';
                  }
                }}
              />
              <label
                htmlFor="company-photo-grid-upload"
                className="flex h-28 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/50 text-zinc-500 transition-colors hover:border-zinc-400 hover:bg-zinc-100/60"
              >
                {isAddingPhoto ? (
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-700" />
                ) : (
                  <>
                    <Plus className="h-5 w-5 text-zinc-500" />
                    <span className="text-[11px] font-semibold text-zinc-600">Upload Photo</span>
                  </>
                )}
              </label>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Company Email</label>
          <input
            {...register('company_email')}
            type="email"
            placeholder="contact@company.com"
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          />
          {errors.company_email && <p className="text-red-500 text-xs mt-1.5">{errors.company_email.message}</p>}
        </div>

        <div>
          <label className="block text-sm font-semibold text-zinc-800 mb-1.5">Company Phone Number</label>
          <input
            {...register('company_phone')}
            type="text"
            placeholder="e.g. +977-1-4000000 or 9800000000"
            className="w-full border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
          />
          {errors.company_phone && <p className="text-red-500 text-xs mt-1.5">{errors.company_phone.message}</p>}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="block text-sm font-semibold text-zinc-800">Social Links</label>
          <button type="button" onClick={addCompanySocialLink} className="text-xs font-semibold text-zinc-700 hover:text-zinc-900">
            + Add link
          </button>
        </div>
        <div className="space-y-3">
          {companySocialLinks.length === 0 ? (
            <p className="text-xs text-zinc-500 italic">No social links added yet.</p>
          ) : (
            companySocialLinks.map((socialLink, index) => (
              <div key={`company-social-${index}`} className="grid grid-cols-1 md:grid-cols-[160px_1fr_auto] gap-2 items-center">
                <select
                  value={socialLink.platform || 'website'}
                  onChange={(event) => updateCompanySocialLink(index, 'platform', event.target.value)}
                  className="border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
                >
                  {COMPANY_SOCIAL_PLATFORMS.map((platform) => (
                    <option key={platform.value} value={platform.value}>{platform.label}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={socialLink.url || ''}
                  onChange={(event) => updateCompanySocialLink(index, 'url', event.target.value)}
                  placeholder="https://..."
                  className="border border-zinc-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-zinc-950 focus:border-transparent outline-none bg-zinc-50/50 hover:bg-zinc-50"
                />
                <button type="button" onClick={() => removeCompanySocialLink(index)} className="px-2 py-1 text-xs text-red-600 hover:underline">
                  Remove
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="pt-4 border-t border-zinc-100 flex justify-end gap-3">
        <button
          type="submit"
          disabled={isSaving}
          className="px-6 py-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-white font-medium text-sm transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
        >
          {isSaving ? 'Saving Changes...' : 'Save Profile'}
        </button>
      </div>
    </form>
  );
}
