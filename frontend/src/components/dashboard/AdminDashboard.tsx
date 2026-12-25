'use client';

import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  useAdminStats,
  useAdminUsers,
  useUpdateAdminUser,
  useDeleteAdminUser,
  useAdminJobs,
  useUpdateAdminJob,
  useDeleteAdminJob,
  useAdminContactMessages,
  useUpdateAdminContactMessage,
} from '@/hooks/useAdmin';
import {
  useDirectMessages,
  useSendDirectMessage,
  useMarkMessagesRead,
} from '@/hooks/useMessages';
import { UserAvatar } from '@/components/UserAvatar';
import {
  Users,
  Briefcase,
  MessageSquare,
  Mail,
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Trash2,
  Send,
  Eye,
  FileText,
  Building,
  UserCheck,
  Ban,
  Shield,
  Clock,
  Filter,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import Link from 'next/link';

export function AdminDashboard() {
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'jobs' | 'contact' | 'messages'>(
    (tabParam as any) || 'overview'
  );

  useEffect(() => {
    if (tabParam && ['overview', 'users', 'jobs', 'contact', 'messages'].includes(tabParam)) {
      setActiveTab(tabParam as any);
    }
  }, [tabParam]);

  // Stats Query
  const { data: stats, isLoading: isLoadingStats } = useAdminStats();

  // User Management Query & Mutations
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState('');
  const { data: usersData, isLoading: isLoadingUsers } = useAdminUsers({
    search: userSearch,
    role: userRoleFilter,
    is_active: userStatusFilter,
  });
  const updateUserMutation = useUpdateAdminUser();
  const deleteUserMutation = useDeleteAdminUser();

  // Job Management Query & Mutations
  const [jobSearch, setJobSearch] = useState('');
  const [jobStatusFilter, setJobStatusFilter] = useState('');
  const [jobModerationFilter, setJobModerationFilter] = useState('');
  const { data: jobsData, isLoading: isLoadingJobs } = useAdminJobs({
    search: jobSearch,
    is_active: jobStatusFilter,
    moderation_status: jobModerationFilter,
  });
  const updateJobMutation = useUpdateAdminJob();
  const deleteJobMutation = useDeleteAdminJob();

  // Contact Messages Query & Mutation
  const [contactCategoryFilter, setContactCategoryFilter] = useState('');
  const [contactStatusFilter, setContactStatusFilter] = useState('');
  const { data: contactData, isLoading: isLoadingContact } = useAdminContactMessages({
    category: contactCategoryFilter,
    status: contactStatusFilter,
  });
  const updateContactMutation = useUpdateAdminContactMessage();
  const [replyMessageState, setReplyMessageState] = useState<Record<number, string>>({});

  // Direct Messages Query & Mutation
  const [selectedRecipientId, setSelectedRecipientId] = useState<number | null>(null);
  const { data: messagesData, isLoading: isLoadingMessages } = useDirectMessages(selectedRecipientId || undefined);
  const sendMessageMutation = useSendDirectMessage();
  const [messageBody, setMessageBody] = useState('');
  const [messageSubject, setMessageSubject] = useState('');

  const usersList = usersData?.results ?? [];
  const jobsList = jobsData?.results ?? [];
  const contactList = contactData?.results ?? [];
  const messageList = messagesData?.results ?? [];

  const handleSendDirectMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageBody.trim()) return;

    sendMessageMutation.mutate(
      {
        recipient_id: selectedRecipientId || undefined,
        subject: messageSubject.trim(),
        body: messageBody.trim(),
      },
      {
        onSuccess: () => {
          setMessageBody('');
          setMessageSubject('');
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      {/* Admin Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-purple-700">
              <Shield className="h-3.5 w-3.5" />
              Platform Administrator
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900">
            Control Center & Moderation
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage users, moderate job postings, inspect contact inquiries, and message developers & companies.
          </p>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="flex overflow-x-auto rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
        {[
          { id: 'overview', label: 'Overview', icon: Sparkles },
          { id: 'users', label: 'User Management', icon: Users, badge: stats?.total_users },
          { id: 'jobs', label: 'Job Listings', icon: Briefcase, badge: stats?.total_jobs },
          { id: 'contact', label: 'Contact Submissions', icon: Mail, badge: stats?.pending_contact_messages },
          { id: 'messages', label: 'Direct Messages', icon: MessageSquare, badge: stats?.unread_direct_messages },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                isActive
                  ? 'bg-zinc-950 text-white shadow-sm'
                  : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    isActive
                      ? 'bg-zinc-800 text-white'
                      : 'bg-zinc-100 text-zinc-700'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW STATS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-500">Total Users</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-700">
                  <Users className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="text-3xl font-bold tracking-tight text-zinc-900">
                {isLoadingStats ? '—' : stats?.total_users}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {stats?.total_developers} Developers · {stats?.total_companies} Companies
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-500">Job Postings</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-100 bg-emerald-50 text-emerald-700">
                  <Briefcase className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="text-3xl font-bold tracking-tight text-zinc-900">
                {isLoadingStats ? '—' : stats?.total_jobs}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {stats?.active_jobs} Active · {stats?.closed_jobs} Closed
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-500">Applications</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-purple-100 bg-purple-50 text-purple-700">
                  <FileText className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="text-3xl font-bold tracking-tight text-zinc-900">
                {isLoadingStats ? '—' : stats?.total_applications}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {stats?.accepted_applications} Accepted candidates
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-zinc-500">Contact Messages</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-100 bg-amber-50 text-amber-700">
                  <Mail className="h-4.5 w-4.5" />
                </div>
              </div>
              <p className="text-3xl font-bold tracking-tight text-zinc-900">
                {isLoadingStats ? '—' : stats?.total_contact_messages}
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                {stats?.pending_contact_messages} Pending review
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
              <h2 className="text-base font-bold text-zinc-900">Quick Actions</h2>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  onClick={() => setActiveTab('users')}
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                    <Users className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">Manage Users</p>
                    <p className="text-xs text-zinc-500">Review developers & companies</p>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('contact')}
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">Contact Submissions</p>
                    <p className="text-xs text-zinc-500">Read & reply to user inquiries</p>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('jobs')}
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                    <Briefcase className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">Moderate Jobs</p>
                    <p className="text-xs text-zinc-500">Toggle or remove job posts</p>
                  </div>
                </button>

                <button
                  onClick={() => setActiveTab('messages')}
                  className="flex items-center gap-3 rounded-xl border border-zinc-200 p-4 text-left transition hover:border-zinc-300 hover:bg-zinc-50"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                    <MessageSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-zinc-900">Direct Messages</p>
                    <p className="text-xs text-zinc-500">Send message to user</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
              <h2 className="text-base font-bold text-zinc-900">System Information</h2>
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-3">
                  <span className="text-xs font-semibold text-zinc-500 uppercase">Platform Status</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-500" /> Operational
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-3">
                  <span className="text-xs font-semibold text-zinc-500 uppercase">Database & API</span>
                  <span className="text-xs font-semibold text-zinc-800">Connected (PostgreSQL / REST)</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50 p-3">
                  <span className="text-xs font-semibold text-zinc-500 uppercase">Cache & Session</span>
                  <span className="text-xs font-semibold text-zinc-800">Active</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: USER MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search by username, email, or company..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-3 text-sm text-zinc-900 outline-none focus:border-zinc-400 focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 outline-none"
                >
                  <option value="">All Roles</option>
                  <option value="developer">Developers</option>
                  <option value="company">Companies</option>
                  <option value="admin">Admins</option>
                </select>

                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="true">Active</option>
                  <option value="false">Needs Reactivation</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
            {isLoadingUsers ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-zinc-900" />
              </div>
            ) : usersList.length === 0 ? (
              <div className="py-12 text-center text-sm font-medium text-zinc-500">
                No users match your criteria.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-zinc-100 bg-zinc-50/80 text-xs font-semibold uppercase text-zinc-500">
                    <tr>
                      <th className="px-4 py-3.5 text-center">S.N</th>
                      <th className="px-6 py-3.5">User Profile</th>
                      <th className="px-6 py-3.5">Role</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5">Last Logged In</th>
                      <th className="px-6 py-3.5">Joined</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {usersList.map((user, idx) => {
                      const isAdmin = user.role === 'admin' || user.is_staff || user.is_superuser;
                      return (
                        <tr key={user.id} className="hover:bg-zinc-50/50 transition">
                          <td className="px-4 py-4 text-center text-xs font-semibold text-zinc-400">
                            {idx + 1}
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              {/* Avatar with Role Badge */}
                              <div className="relative shrink-0">
                                <UserAvatar src={user.avatar_url} name={user.username} size="md" />
                                <span
                                  className={[
                                    'absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-white',
                                    isAdmin
                                      ? 'bg-purple-500'
                                      : user.role === 'company'
                                      ? 'bg-blue-500'
                                      : 'bg-emerald-500',
                                  ].join(' ')}
                                  title={isAdmin ? 'Admin' : user.role === 'company' ? 'Company' : 'Developer'}
                                >
                                  {isAdmin ? (
                                    <Shield className="h-2 w-2 text-white" />
                                  ) : user.role === 'company' ? (
                                    <Building className="h-2 w-2 text-white" />
                                  ) : (
                                    <UserCheck className="h-2 w-2 text-white" />
                                  )}
                                </span>
                              </div>

                              {/* Name, Icons & Email */}
                              <div className="min-w-0">
                                {/* Clickable Username -> Public Profile */}
                                {!isAdmin ? (
                                  <Link
                                    href={`/profile/${user.username}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group inline-flex items-center gap-1 font-bold text-zinc-900 hover:text-indigo-600 transition-colors"
                                    title="View public profile"
                                  >
                                    <span>{user.username}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0 text-zinc-400 group-hover:text-indigo-500 transition-colors" />
                                  </Link>
                                ) : (
                                  <p className="font-bold text-zinc-900">{user.username}</p>
                                )}

                                {/* Profile info line with icons below username */}
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                                  {user.role === 'company' ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600">
                                      <Building className="h-3 w-3 shrink-0" />
                                      {user.company_name || 'Company Profile'}
                                    </span>
                                  ) : isAdmin ? (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-purple-600">
                                      <Shield className="h-3 w-3 shrink-0" />
                                      Admin
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                                      <UserCheck className="h-3 w-3 shrink-0" />
                                      Developer Profile
                                    </span>
                                  )}
                                </div>

                                {/* Email as mailto link with Mail icon */}
                                <a
                                  href={`mailto:${user.email}`}
                                  className="mt-0.5 inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-800 hover:underline transition-colors leading-tight"
                                  title="Send email"
                                >
                                  <Mail className="h-3 w-3 shrink-0 text-zinc-400" />
                                  <span>{user.email}</span>
                                </a>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                                isAdmin
                                  ? 'bg-purple-50 text-purple-700 border border-purple-200'
                                  : user.role === 'company'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {isAdmin ? (
                                <Shield className="h-3 w-3" />
                              ) : user.role === 'company' ? (
                                <Building className="h-3 w-3" />
                              ) : (
                                <UserCheck className="h-3 w-3" />
                              )}
                              {user.role}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            {isAdmin ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-purple-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-purple-500" />
                                Always Active
                              </span>
                            ) : user.is_active ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                                Needs Reactivation
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-xs">
                            {user.last_login ? (
                              <div>
                                <p className="font-semibold text-zinc-900">
                                  {new Date(user.last_login).toLocaleDateString('en-US', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </p>
                                <p className="text-[11px] text-zinc-500">
                                  {new Date(user.last_login).toLocaleTimeString('en-US', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                              </div>
                            ) : (
                              <span className="text-zinc-400 italic">Never</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-xs text-zinc-500">
                            {user.date_joined ? (
                              <div>
                                <p className="font-medium text-zinc-700">
                                  {new Date(user.date_joined).toLocaleDateString('en-US', {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </p>
                                <p className="text-[11px] text-zinc-400">
                                  {new Date(user.date_joined).toLocaleTimeString('en-US', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </p>
                              </div>
                            ) : (
                              'N/A'
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {isAdmin ? (
                                <span
                                  className="inline-flex items-center gap-1 rounded-lg border border-purple-200 bg-purple-50/60 px-2.5 py-1 text-xs font-semibold text-purple-700"
                                  title="Admin accounts cannot be deactivated and must always remain active"
                                >
                                  <Shield className="h-3 w-3" />
                                  Always Active
                                </span>
                              ) : (
                                <button
                                  onClick={() =>
                                    updateUserMutation.mutate({ id: user.id, is_active: !user.is_active })
                                  }
                                  disabled={updateUserMutation.isPending}
                                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                    user.is_active
                                      ? 'border-red-200 text-red-600 hover:bg-red-50'
                                      : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                                  }`}
                                  title={user.is_active ? 'Disable account' : 'Reactivate account'}
                                >
                                  {user.is_active ? 'Disable' : 'Reactivate'}
                                </button>
                              )}

                              <button
                                onClick={() => {
                                  setSelectedRecipientId(user.id);
                                  setActiveTab('messages');
                                }}
                                className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                              >
                                Message
                              </button>

                              {!isAdmin && (
                                <button
                                  onClick={() => {
                                    if (confirm(`Are you sure you want to delete user ${user.username}?`)) {
                                      deleteUserMutation.mutate(user.id);
                                    }
                                  }}
                                  className="rounded-lg p-1.5 text-zinc-400 hover:bg-red-50 hover:text-red-600"
                                  title="Delete user"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: JOB LISTINGS */}
      {activeTab === 'jobs' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search by job title, company, or location..."
                  value={jobSearch}
                  onChange={(e) => setJobSearch(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-10 pr-3 text-sm text-zinc-900 outline-none focus:border-zinc-400 focus:bg-white"
                />
              </div>

              <select
                value={jobStatusFilter}
                onChange={(e) => setJobStatusFilter(e.target.value)}
                className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 outline-none"
              >
                <option value="">All Statuses</option>
                <option value="true">Active Only</option>
                <option value="false">Closed Only</option>
              </select>

              <select
                value={jobModerationFilter}
                onChange={(e) => setJobModerationFilter(e.target.value)}
                className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 outline-none"
              >
                <option value="">All Moderation</option>
                <option value="flagged">⚠️ Flagged for Review</option>
                <option value="approved">Approved Only</option>
                <option value="rejected">Rejected Only</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {isLoadingJobs ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-zinc-900" />
              </div>
            ) : jobsList.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm font-medium text-zinc-500">
                No job listings found.
              </div>
            ) : (
              jobsList.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_2px_15px_rgba(0,0,0,0.02)] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold text-zinc-900">
                        <Link href={`/jobs/${job.slug || job.id}`} className="hover:underline">
                          {job.title}
                        </Link>
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          job.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-zinc-100 text-zinc-600'
                        }`}
                      >
                        {job.is_active ? 'Active' : 'Closed'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          job.moderation_status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : job.moderation_status === 'flagged'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300 font-extrabold'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {job.moderation_status === 'flagged' ? '⚠️ Flagged' : job.moderation_status || 'Approved'}
                      </span>
                      <span className="text-[10px] font-bold text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-full">
                        Quality: {job.quality_score ?? 100}/100
                      </span>
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                      <span className="font-medium text-zinc-700">
                        {typeof job.company === 'object' ? (job.company.company_name || job.company.username) : 'Company'}
                      </span>
                      <span>·</span>
                      <span>{job.location}</span>
                      <span>·</span>
                      <span className="capitalize">{job.job_type.replace('-', ' ')}</span>
                      <span>·</span>
                      <span>Posted {new Date(job.created_at).toLocaleDateString()}</span>
                    </div>

                    {job.safety_flags &&
                      job.safety_flags.filter((f) => f.type !== 'potential_duplicate').length > 0 && (
                      <div className="mt-2.5 rounded-xl bg-amber-50 border border-amber-200 p-2 text-xs text-amber-900 space-y-0.5">
                        <p className="font-bold text-[11px] text-amber-900 flex items-center gap-1">
                          <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                          Flagged Reasons for Review:
                        </p>
                        {job.safety_flags
                          .filter((f) => f.type !== 'potential_duplicate')
                          .map((f, i) => (
                            <p key={i} className="pl-4 text-[11px] text-amber-800">
                              • <span className="font-semibold capitalize">{f.type.replace('_', ' ')}:</span> {f.message}
                            </p>
                          ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {job.moderation_status === 'flagged' && (
                      <>
                        <button
                          onClick={() =>
                            updateJobMutation.mutate({
                              id: job.id,
                              moderation_status: 'approved',
                              is_active: true,
                            })
                          }
                          disabled={updateJobMutation.isPending}
                          className="rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => {
                            const reason = prompt("Enter rejection reason for company:", "Violates DevHire listing standards");
                            if (reason !== null) {
                              updateJobMutation.mutate({
                                id: job.id,
                                moderation_status: 'rejected',
                                is_active: false,
                                moderator_notes: reason,
                              });
                            }
                          }}
                          disabled={updateJobMutation.isPending}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition"
                        >
                          Reject
                        </button>
                      </>
                    )}

                    <button
                      onClick={() =>
                        updateJobMutation.mutate({ id: job.id, is_active: !job.is_active })
                      }
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        job.is_active
                          ? 'border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                      }`}
                    >
                      {job.is_active ? 'Deactivate' : 'Activate'}
                    </button>

                    <button
                      onClick={() => {
                        if (confirm(`Delete job posting "${job.title}"?`)) {
                          deleteJobMutation.mutate(job.id);
                        }
                      }}
                      className="rounded-xl border border-red-200 bg-red-50 p-2 text-red-600 transition hover:bg-red-100"
                      title="Delete job posting"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: CONTACT SUBMISSIONS */}
      {activeTab === 'contact' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-bold text-zinc-900">
                Contact Messages ({contactList.length})
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={contactCategoryFilter}
                  onChange={(e) => setContactCategoryFilter(e.target.value)}
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 outline-none"
                >
                  <option value="">All Categories</option>
                  <option value="bug">Bug Reports</option>
                  <option value="query">Queries</option>
                  <option value="others">Others</option>
                </select>

                <select
                  value={contactStatusFilter}
                  onChange={(e) => setContactStatusFilter(e.target.value)}
                  className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {isLoadingContact ? (
              <div className="py-12 text-center">
                <Loader2 className="mx-auto h-6 w-6 animate-spin text-zinc-900" />
              </div>
            ) : contactList.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center text-sm font-medium text-zinc-500">
                No contact submissions found.
              </div>
            ) : (
              contactList.map((msg) => (
                <div
                  key={msg.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] space-y-4"
                >
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-700">
                          {msg.category}
                        </span>
                        <h3 className="text-base font-bold text-zinc-900">{msg.subject}</h3>
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">
                        From: <span className="font-semibold text-zinc-700">{msg.name}</span> ({msg.email}) ·{' '}
                        {new Date(msg.created_at).toLocaleString()}
                      </p>
                    </div>

                    <select
                      value={msg.status}
                      onChange={(e) =>
                        updateContactMutation.mutate({ id: msg.id, status: e.target.value })
                      }
                      className={`h-8 rounded-xl border px-3 text-xs font-semibold outline-none ${
                        msg.status === 'resolved'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : msg.status === 'in_progress'
                          ? 'border-blue-200 bg-blue-50 text-blue-800'
                          : 'border-amber-200 bg-amber-50 text-amber-800'
                      }`}
                    >
                      <option value="pending">Pending</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>

                  <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-4 text-sm leading-relaxed text-zinc-700 whitespace-pre-wrap">
                    {msg.description}
                  </div>

                  {msg.attachment_url && (
                    <div>
                      <a
                        href={msg.attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-900 underline hover:text-zinc-600"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> View Attached File
                      </a>
                    </div>
                  )}

                  {/* Admin Reply Form */}
                  <div className="border-t border-zinc-100 pt-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Reply directly to user..."
                        value={replyMessageState[msg.id] || ''}
                        onChange={(e) =>
                          setReplyMessageState((prev) => ({ ...prev, [msg.id]: e.target.value }))
                        }
                        className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-zinc-400"
                      />
                      <button
                        onClick={() => {
                          const replyText = replyMessageState[msg.id];
                          if (!replyText) return;
                          updateContactMutation.mutate(
                            { id: msg.id, reply: replyText },
                            {
                              onSuccess: () => {
                                setReplyMessageState((prev) => ({ ...prev, [msg.id]: '' }));
                              },
                            }
                          );
                        }}
                        disabled={updateContactMutation.isPending}
                        className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-xl bg-zinc-950 px-3 text-xs font-semibold text-white hover:bg-zinc-800"
                      >
                        <Send className="h-3.5 w-3.5" /> Reply
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: DIRECT MESSAGES */}
      {activeTab === 'messages' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* User selector column */}
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_2px_15px_rgba(0,0,0,0.02)]">
              <h2 className="mb-3 text-base font-bold text-zinc-900">Select Conversation User</h2>
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                <button
                  onClick={() => setSelectedRecipientId(null)}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    selectedRecipientId === null
                      ? 'border-zinc-950 bg-zinc-950 text-white'
                      : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50'
                  }`}
                >
                  <p className="font-semibold text-sm">All Recent Messages</p>
                  <p className="text-xs opacity-75">View inbox trajectory</p>
                </button>

                {usersList.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => setSelectedRecipientId(u.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      selectedRecipientId === u.id
                        ? 'border-zinc-950 bg-zinc-950 text-white'
                        : 'border-zinc-200 bg-white text-zinc-900 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <UserAvatar src={u.avatar_url} name={u.username} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-xs truncate">{u.username}</p>
                        <p className="text-[11px] opacity-75 capitalize">{u.role}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Messages conversation column */}
          <div className="space-y-4 lg:col-span-8">
            <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-[0_2px_15px_rgba(0,0,0,0.02)] flex flex-col min-h-[500px]">
              <h2 className="mb-4 border-b border-zinc-100 pb-3 text-base font-bold text-zinc-900">
                Messages Thread
              </h2>

              <div className="flex-1 space-y-3 max-h-[400px] overflow-y-auto pr-2">
                {isLoadingMessages ? (
                  <div className="py-12 text-center">
                    <Loader2 className="mx-auto h-6 w-6 animate-spin text-zinc-900" />
                  </div>
                ) : messageList.length === 0 ? (
                  <div className="py-12 text-center text-sm font-medium text-zinc-500">
                    No message history with this user. Send a message below!
                  </div>
                ) : (
                  messageList.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col max-w-[85%] rounded-2xl p-4 text-sm ${
                        msg.sender_detail?.role === 'admin' || msg.sender_detail?.is_staff
                          ? 'ml-auto bg-zinc-950 text-white'
                          : 'bg-zinc-100 text-zinc-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 text-xs opacity-75 mb-1">
                        <span className="font-semibold">
                          {msg.sender_detail?.username || 'User'}
                        </span>
                        <span>{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      {msg.subject && <p className="font-bold text-xs mb-1 underline">{msg.subject}</p>}
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Send message box */}
              <form onSubmit={handleSendDirectMessage} className="mt-4 border-t border-zinc-100 pt-4 space-y-3">
                <input
                  type="text"
                  placeholder="Subject (optional)..."
                  value={messageSubject}
                  onChange={(e) => setMessageSubject(e.target.value)}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 outline-none focus:border-zinc-400"
                />
                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    placeholder="Type your message to user..."
                    value={messageBody}
                    onChange={(e) => setMessageBody(e.target.value)}
                    required
                    className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-xs text-zinc-900 outline-none focus:border-zinc-400 resize-none"
                  />
                  <button
                    type="submit"
                    disabled={sendMessageMutation.isPending}
                    className="inline-flex h-auto items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-5 text-xs font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-60 shrink-0"
                  >
                    <Send className="h-4 w-4" /> Send
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
