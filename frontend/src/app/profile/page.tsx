'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useMe } from '@/hooks/useAuth';
import { useProfile, useUpdateProfile, useEnhanceBio } from '@/hooks/useProfile';
import { isDeveloperProfileComplete } from '@/lib/profileCompletion';
import api from '@/lib/api';
import { useQueryClient } from '@tanstack/react-query';
import {
  developerProfileSchema,
  companyProfileSchema,
  type DeveloperProfileFormData,
  type CompanyProfileFormData,
} from '@/schemas/profileSchema';
import { TagInput } from '@/components/jobs/TagInput';
import { ProfileSkeleton } from '@/components/profile/ProfileSkeleton';
import { ArrowLeft, Globe, Building, Plus, Upload, Trash2, Loader2, Sparkles } from 'lucide-react';
import { ResumeParserModal } from '@/components/profile/ResumeParserModal';
import { toast } from 'sonner';
import Link from 'next/link';
import {
  COMPANY_CATEGORIES,
  COMPANY_SOCIAL_PLATFORMS,
  GENDER_OPTIONS,
  NEPAL_PROVINCES,
  SOCIAL_PLATFORMS,
} from '@/lib/profileOptions';
import type { SocialLink } from '@/types/api';

function seedSocialLinks(profile: {
  social_links?: SocialLink[];
  github_url?: string;
  portfolio_url?: string;
}): SocialLink[] {
  if (Array.isArray(profile.social_links)) {
    return profile.social_links;
  }
  const seeded: SocialLink[] = [];
  if (profile.github_url) seeded.push({ platform: 'github', url: profile.github_url });
  if (profile.portfolio_url) seeded.push({ platform: 'portfolio', url: profile.portfolio_url });
  return seeded;
}

const PROFILE_SECTIONS = [
  { id: 'about', label: 'About' },
  { id: 'address-links', label: 'Address & Links' },
  { id: 'resume', label: 'Resume / CV' },
  { id: 'education', label: 'Education' },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'skills', label: 'Skills & Tech Stack' },
  { id: 'achievements', label: 'Achievements' },
  { id: 'training', label: 'Training' },
  { id: 'languages', label: 'Languages' },
  { id: 'contact', label: 'Email & Phone' },
];

function ProfileSection({
  id,
  title,
  description,
  action,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:p-8"
    >
      <div className="mb-5 flex items-start justify-between gap-3 border-b border-zinc-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-zinc-900">{title}</h2>
          {description ? <p className="mt-1 text-sm text-zinc-500">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function ProfilePage() {
  const router = useRouter();
  const { data: user, isLoading: userLoading } = useMe();
  const { data: profile, isLoading: profileLoading } = useProfile();
  const updateProfile = useUpdateProfile();
  const [successMessage, setSuccessMessage] = useState('');

  // Route protection
  useEffect(() => {
    if (!user && !userLoading) {
      router.push('/login');
    }
  }, [user, userLoading, router]);

  if (userLoading || profileLoading) {
    return <ProfileSkeleton showSectionNavigation={user?.role === 'developer'} />;
  }

  if (!user || !profile) {
    return null;
  }

  // Detect first-time onboarding: developer whose profile is not yet complete
  const isOnboarding =
    user.role === 'developer' && !isDeveloperProfileComplete(profile);

  // Required fields checklist for onboarding banner
  const onboardingChecklist = [
    { label: 'About / Bio', done: !!(profile.bio?.trim()) },
    {
      label: 'Address',
      done: !!(profile.address?.trim() || profile.city?.trim() || profile.province?.trim() || profile.location?.trim()),
    },
    {
      label: 'Social Link',
      done: !!((
        Array.isArray(profile.social_links) &&
        profile.social_links.some((l: any) => l?.url?.trim())
      ) || profile.github_url?.trim() || profile.portfolio_url?.trim()),
    },
    { label: 'Resume / CV', done: !!(profile.resume_url?.trim()) },
    { label: 'Education', done: Array.isArray(profile.education) && profile.education.length > 0 },
    { label: 'Skills', done: Array.isArray(profile.skills) && profile.skills.length > 0 },
    { label: 'Languages', done: Array.isArray(profile.languages) && profile.languages.length > 0 },
    { label: 'Phone Number', done: !!(profile.phone_number?.trim()) },
  ];
  const completedCount = onboardingChecklist.filter((c) => c.done).length;

  return (
    <div className="min-h-screen bg-zinc-50/50 py-10">
      <div
        className={`mx-auto px-4 sm:px-6 ${
          user.role === 'developer' ? 'max-w-7xl' : 'max-w-3xl'
        }`}
      >
        {/* Breadcrumb / Back button — hidden during onboarding */}
        {!isOnboarding && (
          <div className="mb-6 flex items-center justify-between">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1.5 text-sm text-zinc-500 hover:text-zinc-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <Link
              href={`/profile/${user.username}`}
              className="text-sm font-medium text-zinc-900 hover:underline"
            >
              View Public Profile
            </Link>
          </div>
        )}

        {/* ── Onboarding progress banner ──────────────────────────────── */}
        {isOnboarding && (
          <div className="mb-6 rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-zinc-900">👋 Welcome to DevHire!</h2>
                <p className="mt-0.5 text-sm text-zinc-500">
                  Complete your profile to unlock the full app — it only takes a few minutes.
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-indigo-100 px-3 py-1 text-sm font-bold text-indigo-700">
                {completedCount}/8
              </span>
            </div>
            {/* Progress bar */}
            <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-zinc-200">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${(completedCount / 8) * 100}%` }}
              />
            </div>
            {/* Checklist */}
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-4">
              {onboardingChecklist.map((item) => (
                <div key={item.label} className="flex items-center gap-1.5">
                  <span
                    className={[
                      'inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                      item.done
                        ? 'bg-green-500 text-white'
                        : 'border border-zinc-300 bg-white text-zinc-300',
                    ].join(' ')}
                  >
                    {item.done ? '✓' : ''}
                  </span>
                  <span
                    className={`text-xs ${
                      item.done ? 'text-zinc-500 line-through' : 'text-zinc-700 font-medium'
                    }`}
                  >
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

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

          {profile.role === 'company' ? (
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
          ) : (
            <DeveloperProfileForm
              profile={profile}
              onSubmit={(data) => {
                updateProfile.mutate(data, {
                  onSuccess: (savedProfile) => {
                    toast.success('Developer profile updated successfully!');
                    // If this save completes the onboarding, redirect to dashboard
                    const nowComplete = isDeveloperProfileComplete(savedProfile ?? data);
                    if (isOnboarding && nowComplete) {
                      setSuccessMessage(
                        '🎉 Profile complete! Taking you to your dashboard…'
                      );
                      setTimeout(() => {
                        router.push('/dashboard/developer');
                      }, 1500);
                    } else {
                      setSuccessMessage('Developer profile updated successfully! Redirecting...');
                      setTimeout(() => {
                        setSuccessMessage('');
                        router.push(`/profile/${profile.username}`);
                      }, 1500);
                    }
                  },
                });
              }}
              isSaving={updateProfile.isPending}
              isOnboarding={isOnboarding}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────
   DEVELOPER PROFILE FORM
   ────────────────────────────────────────────────────────────────── */
interface DeveloperFormProps {
  profile: any;
  onSubmit: (data: DeveloperProfileFormData) => void;
  isSaving: boolean;
  /** When true the form is in first-time onboarding mode */
  isOnboarding?: boolean;
}

function DeveloperProfileForm({ profile, onSubmit, isSaving, isOnboarding }: DeveloperFormProps) {
  const {
    register,
    handleSubmit,
    setValue,
    getValues,
    watch,
    formState: { errors },
  } = useForm<DeveloperProfileFormData>({
    resolver: zodResolver(developerProfileSchema),
    defaultValues: {
      bio: profile.bio || '',
      avatar_url: profile.avatar_url || '',
      skills: profile.skills || [],
      github_url: profile.github_url || '',
      portfolio_url: profile.portfolio_url || '',
      resume_url: profile.resume_url || '',
      headline: profile.headline || '',
      location: profile.location || '',
      phone_number: profile.phone_number || '',
      first_name: profile.first_name || '',
      last_name: profile.last_name || '',
      gender: profile.gender || '',
      date_of_birth: profile.date_of_birth ? String(profile.date_of_birth).slice(0, 10) : '',
      address: profile.address || '',
      province: profile.province || '',
      city: profile.city || '',
      current_address: profile.current_address || '',
      social_links: seedSocialLinks(profile),
      education: profile.education || [],
      experience: profile.experience || [],
      projects: profile.projects || [],
      achievements: profile.achievements || [],
      training: profile.training || [],
      languages: profile.languages || [],
    },
  });

  const skillsValue = watch('skills') || [];
  const languagesValue = watch('languages') || [];
  const avatarUrlWatch = watch('avatar_url');
  const resumeUrlWatch = watch('resume_url');
  const educationWatch = watch('education') || [];
  const experienceWatch = watch('experience') || [];
  const projectsWatch = watch('projects') || [];

  const enhanceBioMutation = useEnhanceBio();
  const [previousBio, setPreviousBio] = useState<string | null>(null);

  const handleEnhanceBio = () => {
    const currentBio = getValues('bio') || '';
    const headline = getValues('headline') || '';
    const skills = getValues('skills') || [];

    if (!currentBio.trim() && !headline.trim() && skills.length === 0) {
      toast.info('Tip: Enter rough notes in your bio, headline, or add skills first so AI can craft a tailored summary!');
      return;
    }

    enhanceBioMutation.mutate(
      {
        bio: currentBio,
        headline,
        skills,
      },
      {
        onSuccess: (data) => {
          setPreviousBio(currentBio);
          setValue('bio', data.enhanced_bio, { shouldDirty: true, shouldValidate: true });
          toast.success(
            data.ai_enhanced
              ? 'Bio enhanced with Gemini AI! ✨'
              : 'Bio generated from your profile! ✨'
          );
        },
        onError: (err) => {
          toast.error(err.message || 'Failed to enhance bio.');
        },
      }
    );
  };

  const handleUndoBio = () => {
    if (previousBio !== null) {
      setValue('bio', previousBio, { shouldDirty: true });
      setPreviousBio(null);
      toast.info('Reverted to previous bio.');
    }
  };
  const achievementsWatch = watch('achievements') || [];
  const trainingWatch = watch('training') || [];
  const socialLinksWatch = watch('social_links') || [];

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarUploadError, setAvatarUploadError] = useState('');
  const [uploadingResume, setUploadingResume] = useState(false);
  const [resumeUploadError, setResumeUploadError] = useState('');
  const [isAiResumeModalOpen, setIsAiResumeModalOpen] = useState(false);

  const handleResumeParsed = (result: {
    resume_url: string;
    parsed_data: any;
  }) => {
    const { parsed_data, resume_url } = result;
    if (resume_url) {
      setValue('resume_url', resume_url, { shouldValidate: true, shouldDirty: true });
    }
    if (parsed_data.first_name) {
      setValue('first_name', parsed_data.first_name, { shouldDirty: true });
    }
    if (parsed_data.last_name) {
      setValue('last_name', parsed_data.last_name, { shouldDirty: true });
    }
    if (parsed_data.headline) {
      setValue('headline', parsed_data.headline, { shouldDirty: true });
    }
    if (parsed_data.bio) {
      setValue('bio', parsed_data.bio, { shouldDirty: true });
    }
    if (parsed_data.phone_number) {
      setValue('phone_number', parsed_data.phone_number, { shouldDirty: true });
    }
    if (parsed_data.location) {
      setValue('location', parsed_data.location, { shouldDirty: true });
    }
    if (parsed_data.address) {
      setValue('address', parsed_data.address, { shouldDirty: true });
    }
    if (parsed_data.github_url) {
      setValue('github_url', parsed_data.github_url, { shouldDirty: true });
    }
    if (parsed_data.portfolio_url) {
      setValue('portfolio_url', parsed_data.portfolio_url, { shouldDirty: true });
    }
    if (Array.isArray(parsed_data.skills) && parsed_data.skills.length > 0) {
      const combinedSkills = Array.from(new Set([...skillsValue, ...parsed_data.skills]));
      setValue('skills', combinedSkills, { shouldDirty: true });
    }
    if (Array.isArray(parsed_data.languages) && parsed_data.languages.length > 0) {
      const combinedLangs = Array.from(new Set([...languagesValue, ...parsed_data.languages]));
      setValue('languages', combinedLangs, { shouldDirty: true });
    }
    if (Array.isArray(parsed_data.education) && parsed_data.education.length > 0) {
      setValue('education', [...educationWatch, ...parsed_data.education], { shouldDirty: true });
    }
    if (Array.isArray(parsed_data.experience) && parsed_data.experience.length > 0) {
      setValue('experience', [...experienceWatch, ...parsed_data.experience], { shouldDirty: true });
    }
    if (Array.isArray(parsed_data.projects) && parsed_data.projects.length > 0) {
      setValue('projects', [...projectsWatch, ...parsed_data.projects], { shouldDirty: true });
    }
    if (Array.isArray(parsed_data.achievements) && parsed_data.achievements.length > 0) {
      const formattedAch = parsed_data.achievements
        .map((item: any) => (typeof item === 'string' ? item : item.title || ''))
        .filter(Boolean);
      setValue('achievements', [...achievementsWatch, ...formattedAch], { shouldDirty: true });
    }
    if (Array.isArray(parsed_data.training) && parsed_data.training.length > 0) {
      setValue('training', [...trainingWatch, ...parsed_data.training], { shouldDirty: true });
    }

    // Handle social links including LinkedIn
    let updatedSocial = [...socialLinksWatch];
    if (parsed_data.linkedin_url) {
      const hasLinkedIn = updatedSocial.some(
        (link) => link.platform === 'linkedin'
      );
      if (!hasLinkedIn) {
        updatedSocial = [...updatedSocial, { platform: 'linkedin', url: parsed_data.linkedin_url }];
      }
    }
    if (Array.isArray(parsed_data.social_links) && parsed_data.social_links.length > 0) {
      parsed_data.social_links.forEach((link: any) => {
        if (link?.platform && link?.url) {
          const exists = updatedSocial.some((item) => item.platform === link.platform);
          if (!exists) {
            updatedSocial.push({ platform: link.platform, url: link.url });
          }
        }
      });
    }
    if (updatedSocial.length !== socialLinksWatch.length) {
      setValue('social_links', updatedSocial, { shouldDirty: true });
    }
  };

  const onAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setAvatarUploadError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/auth/upload/', formData);
      setValue('avatar_url', data.url, { shouldValidate: true, shouldDirty: true });
    } catch (err: any) {
      const message =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.response?.data ||
        err.message ||
        'Failed to upload image. Please try again.';
      setAvatarUploadError(String(message));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const onResumeFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingResume(true);
    setResumeUploadError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const { data } = await api.post('/auth/upload/', formData);
      setValue('resume_url', data.url, { shouldValidate: true, shouldDirty: true });
    } catch (err: any) {
      const message =
        err.response?.data?.detail ||
        err.response?.data?.message ||
        err.response?.data ||
        err.message ||
        'Failed to upload resume. Please try again.';
      setResumeUploadError(String(message));
    } finally {
      setUploadingResume(false);
    }
  };

  // Helper functions for dynamic array fields
  const addEducation = () => {
    setValue('education', [...educationWatch, { degree: '', institution: '', location: '', dates: '' }]);
  };
  const removeEducation = (index: number) => {
    setValue('education', educationWatch.filter((_, i) => i !== index));
  };
  const updateEducationField = (index: number, field: string, value: string) => {
    const updated = [...educationWatch];
    updated[index] = { ...updated[index], [field]: value };
    setValue('education', updated);
  };

  const addExperience = () => {
    setValue('experience', [...experienceWatch, { position: '', company: '', dates: '', description: '' }]);
  };
  const removeExperience = (index: number) => {
    setValue('experience', experienceWatch.filter((_, i) => i !== index));
  };
  const updateExperienceField = (index: number, field: string, value: string) => {
    const updated = [...experienceWatch];
    updated[index] = { ...updated[index], [field]: value };
    setValue('experience', updated);
  };

  const addProject = () => {
    setValue('projects', [...projectsWatch, { title: '', date: '', description: '', url: '' }]);
  };
  const removeProject = (index: number) => {
    setValue('projects', projectsWatch.filter((_, i) => i !== index));
  };
  const updateProjectField = (index: number, field: string, value: string) => {
    const updated = [...projectsWatch];
    updated[index] = { ...updated[index], [field]: value };
    setValue('projects', updated);
  };

  const addAchievement = () => {
    setValue('achievements', [...achievementsWatch, '']);
  };
  const removeAchievement = (index: number) => {
    setValue('achievements', achievementsWatch.filter((_, i) => i !== index));
  };
  const updateAchievementField = (index: number, value: string) => {
    const updated = [...achievementsWatch];
    updated[index] = value;
    setValue('achievements', updated);
  };

  const addTraining = () => {
    setValue('training', [...trainingWatch, { title: '', date: '' }]);
  };
  const removeTraining = (index: number) => {
    setValue('training', trainingWatch.filter((_, i) => i !== index));
  };
  const updateTrainingField = (index: number, field: string, value: string) => {
    const updated = [...trainingWatch];
    updated[index] = { ...updated[index], [field]: value };
    setValue('training', updated);
  };

  const addSocialLink = () => {
    setValue('social_links', [...socialLinksWatch, { platform: 'github', url: '' }], {
      shouldDirty: true,
    });
  };
  const removeSocialLink = (index: number) => {
    setValue(
      'social_links',
      socialLinksWatch.filter((_, i) => i !== index),
      { shouldDirty: true }
    );
  };
  const updateSocialLink = (index: number, field: 'platform' | 'url', value: string) => {
    const updated = [...socialLinksWatch];
    updated[index] = { ...updated[index], [field]: value };
    setValue('social_links', updated, { shouldDirty: true });
  };

  useEffect(() => {
    const hash = window.location.hash.replace('#', '');
    if (!hash) return;
    const timer = window.setTimeout(() => {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <form
      onSubmit={handleSubmit((data) =>
        onSubmit({
          ...data,
          date_of_birth: data.date_of_birth || null,
        })
      )}
      className="space-y-6"
    >
      <ResumeParserModal
        isOpen={isAiResumeModalOpen}
        onClose={() => setIsAiResumeModalOpen(false)}
        onParsed={handleResumeParsed}
      />

      {/* AI Resume Auto-Fill Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-violet-200/80 bg-gradient-to-r from-violet-50/80 via-indigo-50/40 to-white p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-200">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-zinc-950">AI Resume Auto-Fill</h3>
                <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[10px] font-bold text-violet-700 uppercase tracking-wide border border-violet-200/60">
                  AI Powered
                </span>
              </div>
              <p className="mt-0.5 text-xs text-zinc-600 leading-relaxed max-w-xl">
                Upload your PDF resume to instantly extract and pre-fill skills, experience, education, projects, and contact info.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAiResumeModalOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-zinc-800 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-violet-300" />
            <span>Auto-fill from Resume</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <aside className="self-start lg:sticky lg:top-20">
          <nav
            aria-label="Profile sections"
            className="rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
          >
            <h2 className="mb-2 px-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
              On this page
            </h2>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
              {PROFILE_SECTIONS.map((section) => (
                <a
                  key={section.id}
                  href={`#${section.id}`}
                  className="rounded-lg px-2.5 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-950"
                >
                  {section.label}
                </a>
              ))}
            </div>
          </nav>
        </aside>

        <div className="min-w-0 space-y-6">

      <section id="about" className="scroll-mt-24 space-y-6">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:p-8">
          <div className="mb-5 border-b border-zinc-100 pb-4">
            <h2 className="text-lg font-bold text-zinc-900">About</h2>
            <p className="mt-1 text-sm text-zinc-500">Name, gender, date of birth, and bio.</p>
          </div>
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-zinc-800">First name</label>
                <input
                  {...register('first_name')}
                  type="text"
                  placeholder="First name"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Last name</label>
                <input
                  {...register('last_name')}
                  type="text"
                  placeholder="Last name"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Gender</label>
                <select
                  {...register('gender')}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
                >
                  <option value="">Select gender</option>
                  {GENDER_OPTIONS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Date of birth</label>
                <input
                  {...register('date_of_birth')}
                  type="date"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
                />
              </div>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-sm font-semibold text-zinc-800">About / Bio</label>
                <div className="flex items-center gap-2">
                  {previousBio !== null && (
                    <button
                      type="button"
                      onClick={handleUndoBio}
                      className="text-xs font-semibold text-zinc-500 hover:text-zinc-800 transition cursor-pointer"
                    >
                      Undo
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleEnhanceBio}
                    disabled={enhanceBioMutation.isPending}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 hover:border-indigo-300 transition-all disabled:opacity-50 cursor-pointer shadow-2xs"
                    title="Let AI rewrite rough notes into a professional tech summary"
                  >
                    {enhanceBioMutation.isPending ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
                        <span>Polishing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
                        <span> Enhance Bio </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
              <textarea
                {...register('bio')}
                placeholder="Tell employers about yourself, your technical summary, background, and goals..."
                rows={4}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
              />
              {errors.bio && <p className="mt-1.5 text-xs text-red-500">{errors.bio.message}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Profile photo</label>
              <input type="hidden" {...register('avatar_url')} />
              <div className="flex items-center gap-4">
                {avatarUrlWatch ? (
                  <div className="h-16 w-16 overflow-hidden rounded-full border border-zinc-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatarUrlWatch} alt="Profile preview" className="h-full w-full object-cover" />
                  </div>
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full border border-zinc-200 bg-zinc-100 text-xs font-semibold text-zinc-500">
                    Photo
                  </div>
                )}
                <div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={onAvatarFileChange}
                    className="hidden"
                    id="avatar-file-upload"
                  />
                  <label
                    htmlFor="avatar-file-upload"
                    className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 py-2 text-xs font-semibold text-zinc-700 shadow-sm transition-colors hover:bg-zinc-50"
                  >
                    {uploadingAvatar ? 'Uploading...' : avatarUrlWatch ? 'Change photo' : 'Upload from device'}
                  </label>
                  {avatarUploadError && <p className="mt-1.5 text-xs text-red-500">{avatarUploadError}</p>}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div id="address-links" className="scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:p-8">
          <div className="mb-5 border-b border-zinc-100 pb-4">
            <h2 className="text-lg font-bold text-zinc-900">Address &amp; links</h2>
            <p className="mt-1 text-sm text-zinc-500">Location and social profiles.</p>
          </div>
          <div className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Address</label>
              <input
                {...register('address')}
                type="text"
                placeholder="Street address / permanent address"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
              />
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Province</label>
                <select
                  {...register('province')}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
                >
                  <option value="">Select province</option>
                  {NEPAL_PROVINCES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-semibold text-zinc-800">City</label>
                <input
                  {...register('city')}
                  type="text"
                  placeholder="City"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Current Address</label>
              <input
                {...register('current_address')}
                type="text"
                placeholder="Where you currently live"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-zinc-800">Social links</label>
                <button
                  type="button"
                  onClick={addSocialLink}
                  className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-200"
                >
                  + Add link
                </button>
              </div>
              {socialLinksWatch.length === 0 ? (
                <p className="text-xs italic text-zinc-400">
                  Add GitHub, Portfolio, LinkedIn, Facebook, Instagram, or Twitter.
                </p>
              ) : (
                <div className="space-y-2">
                  {socialLinksWatch.map((item, idx) => (
                    <div key={idx} className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <select
                        value={item.platform}
                        onChange={(e) => updateSocialLink(idx, 'platform', e.target.value)}
                        className="w-full rounded-xl border border-zinc-200 bg-white p-2.5 text-sm outline-none sm:w-44"
                      >
                        {SOCIAL_PLATFORMS.map((platform) => (
                          <option key={platform.value} value={platform.value}>
                            {platform.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="url"
                        value={item.url}
                        onChange={(e) => updateSocialLink(idx, 'url', e.target.value)}
                        placeholder="https://"
                        className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-white p-2.5 text-sm outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => removeSocialLink(idx)}
                        className="px-2 py-1 text-xs font-medium text-red-500 hover:text-red-700"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div id="resume" className="scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:p-8">
          <div className="mb-5 border-b border-zinc-100 pb-4">
            <h2 className="text-lg font-bold text-zinc-900">Resume / CV</h2>
            <p className="mt-1 text-sm text-zinc-500">Upload your resume or curriculum vitae in PDF or Word format.</p>
          </div>
          <div className="space-y-4">
            <label className="flex items-center justify-between text-sm font-bold text-zinc-900">
              <span>Resume File</span>
              {resumeUrlWatch && (
                <a
                  href={resumeUrlWatch}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-semibold text-blue-600 hover:underline"
                >
                  Open in full window
                </a>
              )}
            </label>
            <input type="hidden" {...register('resume_url')} />
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept=".pdf,.doc,.docx"
                onChange={onResumeFileChange}
                className="hidden"
                id="resume-file-upload"
              />
              <label
                htmlFor="resume-file-upload"
                className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-zinc-300 bg-white px-4 py-3 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-100"
              >
                {uploadingResume ? 'Uploading...' : resumeUrlWatch ? 'Replace resume' : 'Upload from device'}
              </label>
              <button
                type="button"
                onClick={() => setIsAiResumeModalOpen(true)}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-violet-700"
              >
                <Sparkles className="w-3.5 h-3.5 text-violet-200" />
                Auto-fill with AI Resume
              </button>
              {resumeUploadError && <p className="text-xs text-red-500">{resumeUploadError}</p>}
            </div>
            {resumeUrlWatch && (
              <div className="mt-4 overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-700">
                  <span>Resume Preview</span>
                </div>
                <div className="relative h-96 w-full bg-zinc-900">
                  <iframe src={resumeUrlWatch} className="h-full w-full border-0" title="Resume Preview" />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <ProfileSection
        id="education"
        title="Education"
        action={
          <button
            type="button"
            onClick={addEducation}
            className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-200"
          >
            + Add Education
          </button>
        }
      >
        {educationWatch.length === 0 ? (
          <p className="text-xs italic text-zinc-400">No education entries added yet.</p>
        ) : (
          <div className="space-y-3">
            {educationWatch.map((item: any, idx: number) => (
              <div key={idx} className="relative space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4">
                <button
                  type="button"
                  onClick={() => removeEducation(idx)}
                  className="absolute top-3 right-3 text-xs font-medium text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    placeholder="Degree (e.g. BACHELOR’S)"
                    value={item.degree || ''}
                    onChange={(e) => updateEducationField(idx, 'degree', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Institution (e.g. Nilkantha Multiple Campus)"
                    value={item.institution || ''}
                    onChange={(e) => updateEducationField(idx, 'institution', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Location (e.g. Kathmandu)"
                    value={item.location || ''}
                    onChange={(e) => updateEducationField(idx, 'location', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Dates (e.g. April 1, 2022 - April 5, 2026)"
                    value={item.dates || ''}
                    onChange={(e) => updateEducationField(idx, 'dates', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </ProfileSection>

      <ProfileSection
        id="projects"
        title="Projects"
        action={
          <button
            type="button"
            onClick={addProject}
            className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-200"
          >
            + Add Project
          </button>
        }
      >
        {projectsWatch.length === 0 ? (
          <p className="text-xs italic text-zinc-400">No projects added yet.</p>
        ) : (
          <div className="space-y-3">
            {projectsWatch.map((item: any, idx: number) => (
              <div key={idx} className="relative space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4">
                <button
                  type="button"
                  onClick={() => removeProject(idx)}
                  className="absolute top-3 right-3 text-xs font-medium text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Project Title (e.g. Job Tracker)"
                    value={item.title || ''}
                    onChange={(e) => updateProjectField(idx, 'title', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Date (e.g. May 10, 2026)"
                    value={item.date || ''}
                    onChange={(e) => updateProjectField(idx, 'date', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Project Link / URL"
                    value={item.url || ''}
                    onChange={(e) => updateProjectField(idx, 'url', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                </div>
                <textarea
                  placeholder="Comprehensive project description..."
                  value={item.description || ''}
                  rows={2}
                  onChange={(e) => updateProjectField(idx, 'description', e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}
      </ProfileSection>

      <ProfileSection
        id="experience"
        title="Experience"
        action={
          <button
            type="button"
            onClick={addExperience}
            className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-200"
          >
            + Add Experience
          </button>
        }
      >
        {experienceWatch.length === 0 ? (
          <p className="text-xs italic text-zinc-400">No experience entries added yet.</p>
        ) : (
          <div className="space-y-3">
            {experienceWatch.map((item: any, idx: number) => (
              <div key={idx} className="relative space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/50 p-4">
                <button
                  type="button"
                  onClick={() => removeExperience(idx)}
                  className="absolute top-3 right-3 text-xs font-medium text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Position / Title"
                    value={item.position || ''}
                    onChange={(e) => updateExperienceField(idx, 'position', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Company / Organization"
                    value={item.company || ''}
                    onChange={(e) => updateExperienceField(idx, 'company', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="Dates (e.g. Jan 2025 - Present)"
                    value={item.dates || ''}
                    onChange={(e) => updateExperienceField(idx, 'dates', e.target.value)}
                    className="rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                  />
                </div>
                <textarea
                  placeholder="Description of responsibilities and achievements..."
                  value={item.description || ''}
                  rows={2}
                  onChange={(e) => updateExperienceField(idx, 'description', e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                />
              </div>
            ))}
          </div>
        )}
      </ProfileSection>

      <ProfileSection
        id="skills"
        title="Skills & Tech Stack"
        description="Add the tools and technologies you work with."
      >
        <TagInput
          value={skillsValue}
          onChange={(tags) => setValue('skills', tags)}
          placeholder="Add skills (e.g. Django, React, TypeScript)..."
          error={errors.skills?.message}
        />
      </ProfileSection>

      <ProfileSection
        id="achievements"
        title="Achievements"
        action={
          <button
            type="button"
            onClick={addAchievement}
            className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-200"
          >
            + Add Achievement
          </button>
        }
      >
        {achievementsWatch.length === 0 ? (
          <p className="text-xs italic text-zinc-400">No achievements added yet.</p>
        ) : (
          <div className="space-y-2">
            {achievementsWatch.map((ach: string, idx: number) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Achievement title / award..."
                  value={ach}
                  onChange={(e) => updateAchievementField(idx, e.target.value)}
                  className="flex-1 rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeAchievement(idx)}
                  className="px-2 py-1 text-xs font-medium text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </ProfileSection>

      <ProfileSection
        id="training"
        title="Training"
        description="Courses and certifications."
        action={
          <button
            type="button"
            onClick={addTraining}
            className="rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-900 transition hover:bg-zinc-200"
          >
            + Add Training
          </button>
        }
      >
        {trainingWatch.length === 0 ? (
          <p className="text-xs italic text-zinc-400">No training entries added yet.</p>
        ) : (
          <div className="space-y-2">
            {trainingWatch.map((item: any, idx: number) => (
              <div key={idx} className="relative flex flex-col items-center gap-2 sm:flex-row">
                <input
                  type="text"
                  placeholder="Course / Certification (e.g. React.js)"
                  value={item.title || ''}
                  onChange={(e) => updateTrainingField(idx, 'title', e.target.value)}
                  className="w-full flex-1 rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none"
                />
                <input
                  type="text"
                  placeholder="Date (e.g. April 3, 2026)"
                  value={item.date || ''}
                  onChange={(e) => updateTrainingField(idx, 'date', e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 bg-white p-2.5 text-xs focus:outline-none sm:w-48"
                />
                <button
                  type="button"
                  onClick={() => removeTraining(idx)}
                  className="px-2 py-1 text-xs font-medium text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </ProfileSection>

      <ProfileSection
        id="languages"
        title="Languages"
        description="Spoken and written languages."
      >
        <TagInput
          value={languagesValue}
          onChange={(tags) => setValue('languages', tags)}
          placeholder="Add languages (e.g. Nepali, English, Hindi)..."
        />
      </ProfileSection>

      <ProfileSection
        id="contact"
        title="Email & Phone"
        description="How employers can reach you."
      >
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Email</label>
            <input
              type="email"
              value={profile.email || ''}
              readOnly
              className="w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-100 p-3 text-sm text-zinc-600"
            />
            <p className="mt-1 text-xs text-zinc-400">
              To change your email, go to{' '}
              <a href="/settings" className="font-medium text-zinc-700 underline hover:text-zinc-900">Settings</a>.
            </p>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-800">Phone Number</label>
            <input
              {...register('phone_number')}
              type="text"
              placeholder="e.g. 9828989190"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 p-3 text-sm outline-none hover:bg-zinc-50 focus:ring-2 focus:ring-zinc-950"
            />
          </div>
        </div>
      </ProfileSection>

      <div className="sticky bottom-4 flex justify-end">
        <button
          type="submit"
          disabled={isSaving}
          className="cursor-pointer rounded-xl bg-zinc-950 px-6 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 disabled:opacity-50"
        >
          {isSaving
            ? 'Saving...'
            : isOnboarding
            ? 'Save & Continue →'
            : 'Save Profile'}
        </button>
      </div>
        </div>
      </div>
    </form>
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
