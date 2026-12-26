# pyrefly: ignore [missing-import]
from rest_framework import serializers
# pyrefly: ignore [missing-import]
from django.utils import timezone
from .models import Application
from jobs.serializers import JobSerializer
from accounts.serializers import UserSerializer

class ApplicationSerializer(serializers.ModelSerializer):
   developer = UserSerializer(read_only=True)
   job = JobSerializer(read_only=True)

   class Meta:
        model = Application
        fields = '__all__'
        read_only_fields = ['developer', 'public_id', 'applied_at', 'updated_at']

class ApplicationCreateSerializer(serializers.ModelSerializer):
    cover_letter = serializers.CharField(required=False, allow_blank=True, default='', max_length=2000)

    class Meta:
        model = Application
        fields = ['id', 'public_id', 'job', 'cover_letter', 'status', 'applied_at']
        read_only_fields = ['id', 'public_id', 'status', 'applied_at']

    def validate(self, attrs):
        request = self.context.get('request')
        job = attrs.get('job')

        if request and request.user:
            user = request.user
            if getattr(user, 'role', None) != 'developer':
                raise serializers.ValidationError("Only developer accounts can apply to jobs.")
            if job and Application.objects.filter(developer=user, job=job).exists():
                raise serializers.ValidationError("You have already applied for this job.")

        if job:
            if not job.is_active or job.moderation_status == 'rejected':
                raise serializers.ValidationError("This job is no longer accepting applications.")
            if job.deadline and job.deadline < timezone.localdate():
                raise serializers.ValidationError("The application deadline for this job has passed.")

        return attrs

class ApplicationStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = Application
        fields = ['status', 'notes']


class ApplicationWithdrawSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default='')