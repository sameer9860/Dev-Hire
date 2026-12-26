import uuid
from django.db import migrations, models


def backfill_application_public_ids(apps, schema_editor):
    Application = apps.get_model("applications", "Application")
    for app in Application.objects.all():
        if not app.public_id:
            app.public_id = uuid.uuid4()
            app.save(update_fields=["public_id"])


class Migration(migrations.Migration):

    dependencies = [
        ("applications", "0002_alter_application_resume_url"),
    ]

    operations = [
        migrations.AddField(
            model_name="application",
            name="public_id",
            field=models.UUIDField(null=True, editable=False),
        ),
        migrations.RunPython(backfill_application_public_ids, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="application",
            name="public_id",
            field=models.UUIDField(default=uuid.uuid4, editable=False, unique=True, db_index=True),
        ),
    ]
