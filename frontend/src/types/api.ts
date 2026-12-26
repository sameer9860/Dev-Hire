export type UserRole = 'developer' | 'company' | 'admin' | 'guest';

   export interface EducationItem {
     institution?: string;
     degree?: string;
     dates?: string;
     location?: string;
   }

   export interface ExperienceItem {
     position?: string;
     company?: string;
     dates?: string;
     description?: string;
   }

   export interface ProjectItem {
     title?: string;
     date?: string;
     description?: string;
     url?: string;
   }

   export interface TrainingItem {
     title?: string;
     date?: string;
   }

   export interface SocialLink {
     platform: string;
     url: string;
   }

   export interface User {
     id: number;
     username: string;
     email: string;
     role: UserRole;
     is_staff?: boolean;
     is_superuser?: boolean;
     is_active?: boolean;
     date_joined?: string;
     last_login?: string | null;
     bio: string;
     avatar_url: string;
     first_name?: string;
     last_name?: string;
     gender?: string;
     date_of_birth?: string | null;
     address?: string;
     province?: string;
     city?: string;
     current_address?: string;
     social_links?: SocialLink[];
     // Company fields
     company_name: string;
     contact_person?: string;
     company_website: string;
     company_size: string;
     company_category?: string;
     company_founded?: string;
     company_province?: string;
     company_district?: string;
     company_location?: string;
     company_address?: string;
     company_photos?: string[];
     company_email?: string;
     company_phone?: string;
     company_social_links?: SocialLink[];
     recent_jobs?: Job[];
     // Developer fields
     resume_url: string;
     skills: string[];
     github_url: string;
     portfolio_url: string;
     headline?: string;
     location?: string;
     phone_number?: string;
     education?: EducationItem[];
     experience?: ExperienceItem[];
     projects?: ProjectItem[];
     achievements?: string[];
     training?: TrainingItem[];
     languages?: string[];
   }

   // Discriminated union — great TypeScript pattern for auth state
   export type AuthState =
     | { status: 'authenticated'; user: User; token: string }
     | { status: 'unauthenticated' }
     | { status: 'loading' };

   // ─── Jobs ────────────────────────────────────────────────────────
   export type JobType = 'full-time' | 'part-time' | 'contract' | 'internship';
   export type ExperienceLevel = 'junior' | 'mid' | 'senior';

   export interface Job {
     id: number;
     public_id?: string;
     slug?: string;
     company: User;
     title: string;
     description: string;
     responsibilities: string;
     requirements: string;
     location: string;
     is_remote: boolean;
     job_type: JobType;
     experience_level: ExperienceLevel;
     experience_years_min?: number | null;
     experience_years_max?: number | null;
     openings?: number;
     tech_stack: string[];
     salary_min: number | null;
     salary_max: number | null;
     salary_negotiable: boolean;
     is_active: boolean;
     created_at: string;
     updated_at: string;
     deadline: string | null;
     application_count: number;
     is_saved?: boolean;
     moderation_status?: 'approved' | 'flagged' | 'rejected';
     is_flagged_for_review?: boolean;
     quality_score?: number;
     quality_feedback?: {
       missing_elements?: string[];
       suggestions?: string[];
       ai_enhanced?: boolean;
     };
     safety_flags?: Array<{
       type: string;
       severity: 'danger' | 'warning' | 'info';
       message: string;
       evidence?: string;
     }>;
     moderator_notes?: string;
   }

   export interface JobAuditResult {
     quality_score: number;
     moderation_status: 'approved' | 'flagged' | 'rejected';
     is_flagged_for_review: boolean;
     missing_elements: string[];
     suggestions: string[];
     safety_flags: Array<{
       type: string;
       severity: 'danger' | 'warning' | 'info';
       message: string;
       evidence?: string;
     }>;
     ai_enhanced: boolean;
   }

   export interface PersonalizedJobRecommendation extends Job {
     recommendation: {
       score: number;
       composite_score?: number;
       skill_match_score: number;
       matching_skills: string[];
       missing_skills: string[];
       reasons: string[];
       badge: string;
     };
   }

   export interface JobFormData {
     title: string;
     description: string;
     responsibilities: string;
     requirements: string;
     location: string;
     is_remote: boolean;
     job_type: JobType;
     experience_level: ExperienceLevel;
     experience_years_min?: number | null;
     experience_years_max?: number | null;
     openings?: number;
     tech_stack: string[];
     salary_min: number | null;
     salary_max: number | null;
     salary_negotiable: boolean;
     deadline: string | null;
   }

   // ─── Applications ─────────────────────────────────────────────────
   export type ApplicationStatus =
     | 'pending'
     | 'reviewing'
     | 'shortlisted'
     | 'accepted'
     | 'rejected';

   export interface Application {
     id: number;
     public_id?: string;
     developer: User;
     job: Job;
     cover_letter: string;
     resume_url: string;
     status: ApplicationStatus;
     applied_at: string;
     updated_at: string;
     notes: string;
   }

   // ─── Bookmarks ────────────────────────────────────────────────────
   export interface SavedJob {
     id: number;
     job: Job;
     created_at: string;
   }

   // ─── Activity ─────────────────────────────────────────────────────
   export type ActivityCategory = 'application' | 'bookmark' | 'profile' | 'security' | 'support' | 'career' | 'job';

   export interface ActivityLog {
     id: number;
     category: ActivityCategory;
     action: string;
     message: string;
     metadata: Record<string, unknown>;
     is_read: boolean;
     created_at: string;
   }

   // ─── API Utilities ─────────────────────────────────────────────────
   // Generic — your first real TypeScript generic!
   export interface PaginatedResponse<T> {
     count: number;
     next: string | null;
     previous: string | null;
     results: T[];
   }

   export interface ActivityLogResponse extends PaginatedResponse<ActivityLog> {
     unread_count: number;
   }

   // Utility types — you'll use these everywhere
   export type JobFilters = Partial<{
     search: string;
     job_type: JobType;
     experience_level: ExperienceLevel;
     is_remote: boolean;
     salary_min: number;
     salary_max: number;
     page: number;
     ordering: string;
     company: number;
   }>; 

   // Auth request/response shapes
   export interface LoginRequest {
     username: string;
     password: string;
   }

   export interface LoginResponse {
     access: string;
     refresh: string;
     username?: string;
   }

   export interface RegisterRequest {
     username: string;
     email: string;
     password: string;
     password2: string;
     role: 'developer' | 'company' | 'admin';
     company_name?: string;
     company_website?: string;
     avatar_url?: string;
   }

   // ─── Profile ──────────────────────────────────────────────────────
   export interface DeveloperProfileUpdate {
     bio: string;
     avatar_url: string;
     skills: string[];
     github_url: string;
     portfolio_url: string;
     resume_url: string;
     headline?: string;
     location?: string;
     phone_number?: string;
     first_name?: string;
     last_name?: string;
     gender?: string;
     date_of_birth?: string | null;
     address?: string;
     province?: string;
     city?: string;
     current_address?: string;
     social_links?: SocialLink[];
     education?: EducationItem[];
     experience?: ExperienceItem[];
     projects?: ProjectItem[];
     achievements?: string[];
     training?: TrainingItem[];
     languages?: string[];
   }

   export interface CompanyProfileUpdate {
     bio: string;
     avatar_url: string;
     company_name: string;
     company_website: string;
     company_size: string;
     company_category?: string;
     company_founded?: string;
     company_location?: string;
     company_address?: string;
     company_photos?: string[];
     company_social_links?: SocialLink[];
   }

   export type ProfileUpdate = DeveloperProfileUpdate | CompanyProfileUpdate;

   export interface ContactMessage {
     id: number;
     user?: number | null;
     user_detail?: User | null;
     name: string;
     email: string;
     subject: string;
     category: 'bug' | 'query' | 'others';
     description: string;
     attachment_url?: string;
     status: 'pending' | 'in_progress' | 'resolved';
     admin_notes?: string;
     created_at: string;
     updated_at: string;
   }

   export interface DirectMessage {
     id: number;
     sender: number;
     sender_detail?: User;
     recipient: number;
     recipient_detail?: User;
     subject?: string;
     body: string;
     is_read: boolean;
     created_at: string;
   }

   export interface AdminStats {
     total_users: number;
     total_developers: number;
     total_companies: number;
     total_admins: number;
     total_jobs: number;
     active_jobs: number;
     closed_jobs: number;
     total_applications: number;
     pending_applications: number;
     accepted_applications: number;
     total_contact_messages: number;
     pending_contact_messages: number;
     unread_direct_messages: number;
   }

   // ─── Match Score & AI Ranking ────────────────────────────────────
   export interface MatchScoreResult {
     score: number;
     label: 'Excellent' | 'Good' | 'Fair' | 'Low' | string;
     matching_skills: string[];
     missing_skills: string[];
     bonus_skills: string[];
     ai_enhanced: boolean;
   }

   export interface RankedApplicant {
     application_id: number;
     status: ApplicationStatus;
     applied_at: string;
     developer: {
       id: number;
       username: string;
       first_name: string;
       last_name: string;
       email: string;
       headline?: string;
       avatar_url?: string;
       skills: string[];
       github_url?: string;
       portfolio_url?: string;
     };
     match: MatchScoreResult;
   }

   export interface RankedApplicantsResponse {
     job_id: number;
     job_title: string;
     applicants: RankedApplicant[];
   }

   // ─── AI Content Assistants ────────────────────────────────────────
   export interface EnhanceBioRequest {
     bio?: string;
     headline?: string;
     skills?: string[];
   }

   export interface EnhanceBioResponse {
     enhanced_bio: string;
     ai_enhanced: boolean;
   }

   export interface GenerateJobPostRequest {
     title: string;
     experience_level?: string;
     experience_years_min?: number | null;
     experience_years_max?: number | null;
     job_type?: string;
     location?: string;
   }

   export interface GenerateJobPostResponse {
     description: string;
     responsibilities: string;
     requirements: string;
     tech_stack: string[];
     ai_enhanced: boolean;
   }