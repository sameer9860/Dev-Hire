import { z } from 'zod';

export const jobSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(200),
  description: z.string().min(50, 'Description must be at least 50 characters'),
  responsibilities: z.string().min(20, 'Responsibilities must be at least 20 characters'),
  requirements: z.string().min(50, 'Requirements must be at least 50 characters'),
  location: z.string().min(2),
  is_remote: z.boolean(),
  job_type: z.enum(['full-time', 'part-time', 'contract', 'internship']),
  experience_level: z.enum(['junior', 'mid', 'senior']),
  experience_years_min: z.number().int().min(0, 'Min years cannot be negative').nullable(),
  experience_years_max: z.number().int().min(0, 'Max years cannot be negative').nullable(),
  openings: z.number().int().min(1, 'At least 1 opening is required'),
  tech_stack: z.array(z.string()).min(1, 'Add at least one technology'),
  salary_min: z.number().positive().nullable(),
  salary_max: z.number().positive().nullable(),
  salary_negotiable: z.boolean(),
  deadline: z.string().min(1, 'Application deadline is required'),
}).refine((data) => {
  if (data.experience_years_min !== null && data.experience_years_max !== null) {
    return data.experience_years_max >= data.experience_years_min;
  }
  return true;
}, { message: 'Max experience years must be greater than or equal to min', path: ['experience_years_max'] }).refine((data) => {
  if (data.salary_min && data.salary_max) {
    return data.salary_max > data.salary_min;
  }
  return true;
}, { message: 'Max salary must be greater than min', path: ['salary_max'] }).refine((data) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const deadlineDate = new Date(data.deadline);
  return deadlineDate > today;
}, { message: 'Deadline must be in the future', path: ['deadline'] });

export const jobEditSchema = z.object({
  description: z.string().min(1, 'Job description is required'),
  responsibilities: z.string(),
  requirements: z.string().min(1, 'Job requirements are required'),
  location: z.string().min(2, 'Location must be at least 2 characters'),
  is_remote: z.boolean(),
  job_type: z.enum(['full-time', 'part-time', 'contract', 'internship']),
  experience_level: z.enum(['junior', 'mid', 'senior']),
  experience_years_min: z.number().int().min(0).nullable(),
  experience_years_max: z.number().int().min(0).nullable(),
  openings: z.number().int().min(1, 'At least 1 opening is required'),
  tech_stack: z.array(z.string().trim().min(1)).min(1, 'Add at least one technology'),
  salary_min: z.number().positive().nullable(),
  salary_max: z.number().positive().nullable(),
  salary_negotiable: z.boolean(),
  deadline: z.string().nullable(),
  is_active: z.boolean(),
}).superRefine((data, ctx) => {
  if (
    data.experience_years_min !== null &&
    data.experience_years_max !== null &&
    data.experience_years_max < data.experience_years_min
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'Max experience years must be greater than or equal to min',
      path: ['experience_years_max'],
    });
  }
  if (
    data.salary_min !== null &&
    data.salary_max !== null &&
    data.salary_max <= data.salary_min
  ) {
    ctx.addIssue({
      code: 'custom',
      message: 'Max salary must be greater than min',
      path: ['salary_max'],
    });
  }
  if (data.deadline) {
    const deadlineDate = new Date(`${data.deadline}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (Number.isNaN(deadlineDate.getTime()) || deadlineDate <= today) {
      ctx.addIssue({
        code: 'custom',
        message: 'Deadline must be in the future',
        path: ['deadline'],
      });
    }
  }
});

export type JobFormData = z.infer<typeof jobSchema>;
export type JobEditFormData = z.infer<typeof jobEditSchema>;