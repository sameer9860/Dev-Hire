# pyrefly: ignore [missing-import]
from rest_framework import serializers
# pyrefly: ignore [missing-import]
from django.utils import timezone
from .models import Job, SavedJob
from accounts.serializers import UserSerializer


class JobSerializer(serializers.ModelSerializer):
    company = UserSerializer(read_only=True)
    application_count = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()

    class Meta:
        model = Job
        fields = '__all__'
        read_only_fields = ['company', 'public_id', 'slug', 'created_at', 'updated_at']

    def get_application_count(self, obj):
        if hasattr(obj, 'applications'):
            return obj.applications.count()
        return 0

    def get_is_saved(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return False
        if getattr(request.user, 'role', None) != 'developer':
            return False
        return SavedJob.objects.filter(developer=request.user, job=obj).exists()


class JobCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Job
        exclude = ['company', 'created_at', 'updated_at']
        read_only_fields = [
            'public_id',
            'slug',
            'moderation_status',
            'is_flagged_for_review',
            'quality_score',
            'quality_feedback',
            'safety_flags',
            'moderator_notes',
        ]

    def validate_title(self, value):
        clean = (value or '').strip()
        if self.instance and clean != self.instance.title:
            raise serializers.ValidationError('Job title cannot be changed after posting.')
        if len(clean) < 5:
            raise serializers.ValidationError('Title must be at least 5 characters.')
        return clean

    def validate_tech_stack(self, value):
        if not isinstance(value, list) or not [str(t).strip() for t in value if str(t).strip()]:
            raise serializers.ValidationError('Add at least one technology.')
        return [str(t).strip() for t in value if str(t).strip()]

    def validate_deadline(self, value):
        if value is not None and value <= timezone.localdate():
            raise serializers.ValidationError('Deadline must be in the future.')
        return value

    def validate(self, attrs):
        salary_min = attrs.get('salary_min', getattr(self.instance, 'salary_min', None))
        salary_max = attrs.get('salary_max', getattr(self.instance, 'salary_max', None))
        if salary_min is not None and salary_min <= 0:
            raise serializers.ValidationError({'salary_min': 'Minimum salary must be greater than 0.'})
        if salary_max is not None and salary_max <= 0:
            raise serializers.ValidationError({'salary_max': 'Maximum salary must be greater than 0.'})
        if salary_min is not None and salary_max is not None and salary_max <= salary_min:
            raise serializers.ValidationError({
                'salary_max': 'Maximum salary must be greater than minimum salary.'
            })

        exp_min = attrs.get(
            'experience_years_min',
            getattr(self.instance, 'experience_years_min', None),
        )
        exp_max = attrs.get(
            'experience_years_max',
            getattr(self.instance, 'experience_years_max', None),
        )
        if exp_min is not None and exp_max is not None and exp_max < exp_min:
            raise serializers.ValidationError({
                'experience_years_max': 'Maximum experience years must be greater than or equal to minimum experience years.'
            })

        openings = attrs.get('openings', getattr(self.instance, 'openings', 1))
        if openings is not None and openings < 1:
            raise serializers.ValidationError({
                'openings': 'Number of openings must be at least 1.'
            })

        return attrs


class SavedJobSerializer(serializers.ModelSerializer):
    job = JobSerializer(read_only=True)
    job_id = serializers.PrimaryKeyRelatedField(
        queryset=Job.objects.all(),
        source='job',
        write_only=True,
    )

    class Meta:
        model = SavedJob
        fields = ['id', 'job', 'job_id', 'created_at']
        read_only_fields = ['id', 'created_at']
