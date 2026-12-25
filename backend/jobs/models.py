import uuid
# pyrefly: ignore [missing-import]
from django.db import models
# pyrefly: ignore [missing-import]
from django.conf import settings
# pyrefly: ignore [missing-import]
from django.core.validators import MinValueValidator
# pyrefly: ignore [missing-import]
from django.utils.text import slugify


def build_job_slug(
    title: str,
    experience_level: str,
    job_type: str,
    is_remote: bool,
    public_id,
) -> str:
    base = slugify(title or "job")[:120].strip("-") or "job"
    level = slugify(experience_level or "mid").replace("-", "")
    jtype = slugify(job_type or "fulltime").replace("-", "")
    mode = "remote" if is_remote else "onsite"
    suffix = str(public_id).split("-")[-1]
    return f"{base}-{level}-{jtype}-{mode}-{suffix}"[:280]

class Job(models.Model):
       JOB_TYPE = [
           ('full-time', 'Full Time'),
           ('part-time', 'Part Time'),
           ('contract', 'Contract'),
           ('internship', 'Internship'),
       ]
       EXPERIENCE_LEVEL = [
           ('junior', 'Junior'),
           ('mid', 'Mid'),
           ('senior', 'Senior'),
       ]
       MODERATION_STATUS = [
           ('approved', 'Approved'),
           ('flagged', 'Flagged for Review'),
           ('rejected', 'Rejected'),
       ]
       company = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
                                   related_name='posted_jobs')
       public_id = models.UUIDField(
           default=uuid.uuid7,
           editable=False,
           unique=True,
           db_index=True,
       )
       slug = models.SlugField(max_length=280, unique=True, blank=True)
       title = models.CharField(max_length=200)
       description = models.TextField()
       responsibilities = models.TextField(blank=True, default='')
       requirements = models.TextField()
       location = models.CharField(max_length=200)
       is_remote = models.BooleanField(default=False)
       job_type = models.CharField(max_length=20, choices=JOB_TYPE, default='full-time')
       experience_level = models.CharField(max_length=20, choices=EXPERIENCE_LEVEL, default='junior')
       experience_years_min = models.PositiveIntegerField(
           null=True,
           blank=True,
           help_text='Minimum required years of experience (optional).',
       )
       experience_years_max = models.PositiveIntegerField(
           null=True,
           blank=True,
           help_text='Maximum required years of experience (optional; leave blank for a single value).',
       )
       openings = models.PositiveIntegerField(
           default=1,
           validators=[MinValueValidator(1)],
           help_text='Number of open positions for this job.',
       )
       tech_stack = models.JSONField(default=list)  # e.g. ["Python", "React", "PostgreSQL"]
       salary_min = models.PositiveIntegerField(
           null=True,
           blank=True,
           help_text='Minimum monthly salary in Nepalese rupees.',
       )
       salary_max = models.PositiveIntegerField(
           null=True,
           blank=True,
           help_text='Maximum monthly salary in Nepalese rupees.',
       )
       salary_negotiable = models.BooleanField(default=False)
       is_active = models.BooleanField(default=True)
       moderation_status = models.CharField(
           max_length=20,
           choices=MODERATION_STATUS,
           default='approved',
       )
       is_flagged_for_review = models.BooleanField(default=False)
       quality_score = models.PositiveIntegerField(default=100)
       quality_feedback = models.JSONField(default=dict, blank=True)
       safety_flags = models.JSONField(default=list, blank=True)
       moderator_notes = models.TextField(blank=True, default='')
       created_at = models.DateTimeField(auto_now_add=True)
       updated_at = models.DateTimeField(auto_now=True)
       deadline = models.DateField(null=True, blank=True)

       class Meta:
           ordering = ['-created_at']

       def save(self, *args, **kwargs):
           if not self.public_id:
               self.public_id = uuid.uuid7()
           if not self.slug:
               self.slug = build_job_slug(
                   self.title,
                   self.experience_level,
                   self.job_type,
                   self.is_remote,
                   self.public_id,
               )
           super().save(*args, **kwargs)

       def __str__(self):
           return f"{self.title} at {self.company.company_name}"


class SavedJob(models.Model):
    developer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='saved_jobs',
    )
    job = models.ForeignKey(
        Job,
        on_delete=models.CASCADE,
        related_name='saves',
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['developer', 'job']
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.developer.username} saved {self.job.title}"
