from django.db import migrations, models
from django.utils.text import slugify
from jobs.models import generate_uuid7


def backfill_job_identifiers(apps, schema_editor):
    Job = apps.get_model("jobs", "Job")
    for job in Job.objects.all():
        if not job.public_id:
            job.public_id = generate_uuid7()
        if not job.slug:
            base = slugify(job.title or "job")[:120].strip("-") or "job"
            level = slugify(job.experience_level or "mid").replace("-", "")
            jtype = slugify(job.job_type or "fulltime").replace("-", "")
            mode = "remote" if job.is_remote else "onsite"
            suffix = str(job.public_id).split("-")[-1]
            job.slug = f"{base}-{level}-{jtype}-{mode}-{suffix}"[:280]
        job.save(update_fields=["public_id", "slug"])


class Migration(migrations.Migration):

    dependencies = [
        ("jobs", "0005_job_experience_years_max_job_experience_years_min_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="job",
            name="public_id",
            field=models.UUIDField(null=True, editable=False),
        ),
        migrations.AddField(
            model_name="job",
            name="slug",
            field=models.SlugField(blank=True, db_index=False, max_length=280),
        ),
        migrations.RunPython(backfill_job_identifiers, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="job",
            name="public_id",
            field=models.UUIDField(default=generate_uuid7, editable=False, unique=True, db_index=True),
        ),
        migrations.AlterField(
            model_name="job",
            name="slug",
            field=models.SlugField(blank=True, max_length=280, unique=True),
        ),
    ]
