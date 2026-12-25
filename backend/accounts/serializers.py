# pyrefly: ignore [missing-import]
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
# pyrefly: ignore [missing-import]
from django.contrib.auth import get_user_model

User = get_user_model()


class EmailTokenObtainPairSerializer(TokenObtainPairSerializer):
    email = serializers.EmailField(required=False, allow_blank=True)

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # Parent TokenObtainSerializer re-adds username as required in __init__.
        self.fields['username'].required = False
        self.fields['username'].allow_blank = True
        self.fields['email'] = serializers.EmailField(required=False, allow_blank=True)

    def validate(self, attrs):
        identifier = attrs.get('email') or attrs.get('username')
        password = attrs.get('password')

        if not identifier:
            raise serializers.ValidationError({
                'username': 'This field is required.',
                'email': 'This field is required.'
            })

        if isinstance(identifier, str) and any(ch.isspace() for ch in identifier):
            raise serializers.ValidationError({'detail': 'Username/email cannot contain spaces.'})
        if isinstance(identifier, str) and identifier and '@' not in identifier:
            from .password_rules import password_charset_ok, USERNAME_CHARSET_ERROR
            if not password_charset_ok(identifier):
                raise serializers.ValidationError({'detail': USERNAME_CHARSET_ERROR})
        if isinstance(password, str) and any(ch.isspace() for ch in password):
            raise serializers.ValidationError({'detail': 'Password cannot contain spaces.'})
        if isinstance(password, str) and password:
            from .password_rules import password_charset_ok, PASSWORD_CHARSET_ERROR
            if not password_charset_ok(password):
                raise serializers.ValidationError({'detail': PASSWORD_CHARSET_ERROR})

        user = User.objects.filter(email__iexact=identifier).first()
        if user is None:
            user = User.objects.filter(username=identifier).first()

        if user is None or not user.check_password(password):
            raise serializers.ValidationError({'detail': 'No active account found with the given credentials'})

        # Admin accounts are always kept active.
        # Company and developer accounts require reactivation after 30 days of inactivity.
        is_admin_account = (getattr(user, 'role', '') == 'admin' or user.is_staff or user.is_superuser)
        if is_admin_account:
            if not user.is_active:
                user.is_active = True
                user.save(update_fields=['is_active'])
        else:
            from datetime import timedelta
            from django.utils import timezone
            cutoff = timezone.now() - timedelta(days=30)
            last_active = user.last_login or user.date_joined
            if last_active and last_active < cutoff and user.is_active:
                user.is_active = False
                user.save(update_fields=['is_active'])

        if not user.is_active:
            import random
            from django.core.cache import cache
            from django.conf import settings
            from .email_utils import send_mail_async

            clean_email = (user.email or '').strip().lower()
            cache_key = f"reactivate_otp:{clean_email}"
            username_cache_key = f"reactivate_otp:{user.username.lower()}"
            
            existing_data = cache.get(cache_key)
            if existing_data and existing_data.get('otp'):
                otp_code = existing_data['otp']
            else:
                otp_code = f"{random.randint(100000, 999999)}"
                otp_payload = {'otp': otp_code, 'user_id': user.id, 'attempts': 0, 'email': user.email}
                cache.set(cache_key, otp_payload, timeout=600)
                if user.username:
                    cache.set(username_cache_key, otp_payload, timeout=600)

                if user.email:
                    send_mail_async(
                        subject="Reactivate your DevHire Account - Verification Code",
                        message=(
                            f"Hello {user.username},\n\n"
                            f"Your DevHire account is currently deactivated due to inactivity or account security.\n"
                            f"Your 6-digit verification code to reactivate your account is: {otp_code}\n\n"
                            f"This code will expire in 10 minutes."
                        ),
                        from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@devhire.com'),
                        recipient_list=[user.email],
                        fail_silently=True,
                    )

            raise serializers.ValidationError({
                'detail': 'Your account has been deactivated due to 30 days of inactivity or administrator action. A 6-digit verification code has been sent to your email to reactivate your account.',
                'inactive_verification_required': True,
                'email': user.email or clean_email,
                'username': user.username,
            })

        attrs['username'] = user.username
        data = super().validate(attrs)
        data['username'] = user.username
        return data


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    password2 = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ['username', 'email', 'password', 'password2', 'role',
                  'company_name', 'company_website']

    def _reject_spaces(self, value, field_name):
        if value is None:
            return value
        if isinstance(value, str) and any(ch.isspace() for ch in value):
            raise serializers.ValidationError({field_name: f'{field_name.replace("_", " ").capitalize()} cannot contain spaces.'})
        return value

    def validate_role(self, value):
        if value not in ('developer', 'company'):
            raise serializers.ValidationError("Role must be either 'developer' or 'company'.")
        return value

    def validate_username(self, value):
        value = self._reject_spaces(value, 'username')
        if value is not None:
            if len(value) < 3:
                raise serializers.ValidationError('Username must be at least 3 characters.')
            if len(value) > 50:
                raise serializers.ValidationError('Username cannot exceed 50 characters.')
        from .password_rules import password_charset_ok, USERNAME_CHARSET_ERROR
        if value and not password_charset_ok(value):
            raise serializers.ValidationError(USERNAME_CHARSET_ERROR)
        return value

    def validate_email(self, value):
        value = self._reject_spaces(value, 'email')
        role = self.initial_data.get('role')
        if role == 'company':
            from .company_email import is_company_email
            if not is_company_email(value):
                raise serializers.ValidationError(
                    'Companies must register with a valid company email (not Gmail, Yahoo, Outlook, etc.).'
                )
        from .availability import email_taken
        if email_taken(value):
            raise serializers.ValidationError('This email is already registered.')
        return value

    def validate_password(self, value):
        value = self._reject_spaces(value, 'password')
        return value

    def validate_password2(self, value):
        return self._reject_spaces(value, 'password2')

    def validate_company_name(self, value):
        value = self._reject_spaces(value, 'company_name')
        if value:
            from .availability import company_name_taken
            if company_name_taken(value):
                raise serializers.ValidationError('This company name is already taken.')
        return value

    def validate_company_website(self, value):
        value = self._reject_spaces(value, 'company_website')
        if value:
            from .availability import company_website_taken, normalize_website
            if not normalize_website(value):
                raise serializers.ValidationError('Enter a valid company website.')
            if company_website_taken(value):
                raise serializers.ValidationError('This company website is already registered.')
            if '://' not in value:
                value = f'https://{value}'
        return value
    def validate(self, data):
        if data['password'] != data['password2']:
            raise serializers.ValidationError({'password2': "Passwords don't match."})

        from .password_rules import validate_strong_password
        # pyrefly: ignore [missing-import]
        from django.core.exceptions import ValidationError as DjangoValidationError
        try:
            validate_strong_password(data['password'], username=data.get('username'))
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': list(exc.messages)}) from exc

        if data.get('role') == 'company' and not data.get('company_name'):
            raise serializers.ValidationError({'company_name': 'Company name is required.'})
        return data

    def create(self, validated_data):
        validated_data.pop('password2')
        password = validated_data.pop('password')
        user = User(**validated_data)
        user.set_password(password)
        # Auto-populate company_email from registration email for company accounts
        if user.role == 'company' and not user.company_email and user.email:
            user.company_email = user.email
        user.save()
        return user

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'role', 'is_active', 'date_joined', 'last_login', 'bio', 'avatar_url',
                  'company_name', 'contact_person', 'company_website', 'company_size',
                  'company_category', 'company_founded', 'company_province', 'company_district', 'company_location', 'company_address',
                  'company_photos', 'company_email', 'company_phone', 'company_social_links',
                  'resume_url', 'skills', 'github_url', 'portfolio_url',
                  'headline', 'location', 'phone_number',
                  'first_name', 'last_name', 'gender', 'date_of_birth',
                  'address', 'province', 'city', 'current_address', 'social_links',
                  'education', 'experience', 'projects', 'achievements', 'training', 'languages']
        read_only_fields = ['id', 'date_joined', 'last_login']


class DeveloperProfileSerializer(serializers.ModelSerializer):
    """Serializer for developer profile updates — only developer-relevant fields."""
    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'role', 'bio', 'avatar_url',
            'skills', 'github_url', 'portfolio_url', 'resume_url',
            'headline', 'location', 'phone_number',
            'first_name', 'last_name', 'gender', 'date_of_birth',
            'address', 'province', 'city', 'current_address', 'social_links',
            'education', 'experience', 'projects', 'achievements', 'training', 'languages',
        ]
        read_only_fields = ['id', 'username', 'email', 'role']

    def validate_bio(self, value):
        if value and len(value) > 2000:
            raise serializers.ValidationError('Bio must be under 2000 characters.')
        return value

    def validate_social_links(self, value):
        if value is None:
            return value
        if not isinstance(value, list):
            raise serializers.ValidationError('Social links must be a list of objects.')
        for item in value:
            if not isinstance(item, dict):
                raise serializers.ValidationError('Each social link must be an object with platform and url.')
            platform = (item.get('platform') or '').strip().lower()
            url = (item.get('url') or '').strip()
            if not platform or not url:
                raise serializers.ValidationError('Each social link requires a platform and url.')
            if '://' not in url and '.' in url and not any(ch.isspace() for ch in url):
                url = f'https://{url}'
            item['platform'] = platform
            item['url'] = url
        return value

    def validate_skills(self, value):
        if value is None:
            return value
        if not isinstance(value, list):
            raise serializers.ValidationError('Skills must be a list of strings.')
        cleaned = []
        for item in value:
            if not isinstance(item, str) or not item.strip():
                raise serializers.ValidationError('Each skill must be a non-empty string.')
            cleaned.append(item.strip())
        return cleaned

    def _validate_optional_http_url(self, value, field_label):
        if not value:
            return value
        value = value.strip()
        if any(ch.isspace() for ch in value):
            raise serializers.ValidationError(f'{field_label} cannot contain spaces.')
        if '://' not in value and '.' in value:
            value = f'https://{value}'
        if not (value.startswith('http://') or value.startswith('https://')):
            raise serializers.ValidationError(f'{field_label} must start with http:// or https://.')
        return value

    def validate_github_url(self, value):
        return self._validate_optional_http_url(value, 'GitHub URL')

    def validate_portfolio_url(self, value):
        return self._validate_optional_http_url(value, 'Portfolio URL')

    def validate_resume_url(self, value):
        return self._validate_optional_http_url(value, 'Resume URL')

    def update(self, instance, validated_data):
        social_links = validated_data.get('social_links')
        if isinstance(social_links, list):
            by_platform = {
                (item.get('platform') or '').lower(): (item.get('url') or '')
                for item in social_links
                if isinstance(item, dict)
            }
            validated_data['github_url'] = by_platform.get('github', '')
            validated_data['portfolio_url'] = by_platform.get('portfolio', '')
        return super().update(instance, validated_data)


class CompanyProfileSerializer(serializers.ModelSerializer):
    """Serializer for company profile updates — only company-relevant fields."""
    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'role', 'bio', 'avatar_url',
            'company_name', 'contact_person', 'company_website', 'company_size',
            'company_category', 'company_founded', 'company_province', 'company_district', 'company_location', 'company_address',
            'company_photos', 'company_email', 'company_phone', 'company_social_links',
        ]
        read_only_fields = ['id', 'username', 'email', 'role']

    def validate_bio(self, value):
        if value and len(value) > 500:
            raise serializers.ValidationError('Bio must be under 500 characters.')
        return value

    def validate_company_name(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError('Company name is required.')
        value = value.strip()
        user = self.context['request'].user
        if User.objects.filter(role='company', company_name__iexact=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError('This company name is already taken.')
        return value

    def validate_company_email(self, value):
        if not value:
            return value
        value = value.strip()
        from django.core.validators import validate_email as django_validate_email
        from django.core.exceptions import ValidationError as DjangoValidationError
        try:
            django_validate_email(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError('Enter a valid email address.') from exc
        return value

    def validate_company_website(self, value):
        if value:
            value = value.strip()
            if any(ch.isspace() for ch in value):
                raise serializers.ValidationError('Company website cannot contain spaces.')
            from .availability import normalize_website
            if not normalize_website(value):
                raise serializers.ValidationError('Enter a valid company website.')
            if '://' not in value:
                value = f'https://{value}'

            user = self.context['request'].user
            target = normalize_website(value)

            for existing in User.objects.filter(role='company').exclude(pk=user.pk).exclude(company_website=''):
                if normalize_website(existing.company_website) == target:
                    raise serializers.ValidationError('This company website is already registered.')
        return value

    def validate_company_photos(self, value):
        if value is None:
            return value
        if not isinstance(value, list):
            raise serializers.ValidationError('Company photos must be a list of URLs.')
        if len(value) > 5:
            raise serializers.ValidationError('A company can have at most 5 photos.')
        for item in value:
            if not isinstance(item, str) or not item.strip():
                raise serializers.ValidationError('Each company photo must be a non-empty URL string.')
        return value

    def validate_company_social_links(self, value):
        if value is None:
            return value
        if not isinstance(value, list):
            raise serializers.ValidationError('Company social links must be a list of objects.')
        for item in value:
            if not isinstance(item, dict):
                raise serializers.ValidationError('Each social link must be an object with platform and url.')
            platform = (item.get('platform') or '').strip().lower()
            url = (item.get('url') or '').strip()
            if not platform or not url:
                raise serializers.ValidationError('Each social link requires a platform and url.')
            if '://' not in url and '.' in url and not any(ch.isspace() for ch in url):
                url = f'https://{url}'
            item['platform'] = platform
            item['url'] = url
        return value


class AdminProfileSerializer(serializers.ModelSerializer):
    """Serializer for private admin profile details."""
    avatar_url = serializers.URLField(max_length=500, allow_blank=True, required=False)
    bio = serializers.CharField(max_length=500, allow_blank=True, required=False)

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'role', 'date_joined',
            'first_name', 'last_name', 'bio', 'avatar_url',
        ]
        read_only_fields = ['id', 'username', 'email', 'role', 'date_joined']


class PublicProfileSerializer(serializers.ModelSerializer):
    """Read-only serializer for public profile view — no sensitive fields."""
    recent_jobs = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'role', 'bio', 'avatar_url',
            # Developer fields
            'skills', 'github_url', 'portfolio_url', 'resume_url',
            'headline', 'location', 'phone_number',
            'first_name', 'last_name', 'gender', 'date_of_birth',
            'address', 'province', 'city', 'current_address', 'social_links',
            'education',
            'experience', 'projects', 'achievements', 'training', 'languages',
            # Company fields
            'company_name', 'contact_person', 'company_website', 'company_size',
            'company_category', 'company_founded', 'company_province', 'company_district', 'company_location', 'company_address',
            'company_photos', 'company_email', 'company_phone', 'company_social_links', 'recent_jobs',
        ]

    def get_recent_jobs(self, obj):
        if getattr(obj, 'role', None) != 'company':
            return []
        from jobs.models import Job
        from jobs.serializers import JobSerializer
        jobs = Job.objects.filter(company=obj, is_active=True).select_related('company')[:5]
        return JobSerializer(jobs, many=True, context=self.context).data


class ChangeEmailRequestSerializer(serializers.Serializer):
    new_email = serializers.EmailField()

    def validate_new_email(self, value):
        email = (value or '').strip().lower()
        user = self.context['request'].user

        if user.email and email.lower() == user.email.lower():
            raise serializers.ValidationError('This is already your current email address.')

        if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
            raise serializers.ValidationError('This email is already registered to another account.')

        if getattr(user, 'role', None) == 'company':
            from .company_email import is_company_email
            if not is_company_email(email):
                raise serializers.ValidationError('Companies must use a valid company email for email changes.')

        return email


class ChangeEmailVerifyOTPSerializer(serializers.Serializer):
    new_email = serializers.EmailField()
    otp = serializers.CharField(max_length=6, min_length=6)

    def validate_otp(self, value):
        value = value.strip()
        if not value.isdigit() or len(value) != 6:
            raise serializers.ValidationError('Verification code must be 6 digits.')
        return value


class ChangeEmailConfirmSerializer(serializers.Serializer):
    new_email = serializers.EmailField()
    verification_token = serializers.CharField()


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    new_password2 = serializers.CharField(write_only=True)

    def validate_current_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is incorrect.')
        return value

    def validate(self, data):
        if data['new_password'] != data['new_password2']:
            raise serializers.ValidationError({'new_password2': "Passwords don't match."})

        if any(ch.isspace() for ch in data['new_password']):
            raise serializers.ValidationError({'new_password': 'Password cannot contain spaces.'})
        if any(ch.isspace() for ch in data['new_password2']):
            raise serializers.ValidationError({'new_password2': 'Password cannot contain spaces.'})
        if any(ch.isspace() for ch in data['current_password']):
            raise serializers.ValidationError({'current_password': 'Password cannot contain spaces.'})

        from .password_rules import password_charset_ok, PASSWORD_CHARSET_ERROR
        if data['current_password'] and not password_charset_ok(data['current_password']):
            raise serializers.ValidationError({'current_password': PASSWORD_CHARSET_ERROR})
        if data['new_password2'] and not password_charset_ok(data['new_password2']):
            raise serializers.ValidationError({'new_password2': PASSWORD_CHARSET_ERROR})

        from .password_rules import validate_strong_password
        # pyrefly: ignore [missing-import]
        from django.core.exceptions import ValidationError as DjangoValidationError
        user = self.context['request'].user
        if user.check_password(data['new_password']):
            raise serializers.ValidationError({
                'new_password': 'New password cannot be the same as your current password.',
            })

        try:
            validate_strong_password(data['new_password'], username=user.username)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'new_password': list(exc.messages)}) from exc

        return data

    def save(self, **kwargs):
        user = self.context['request'].user
        user.set_password(self.validated_data['new_password'])
        user.save()
        return user


class DeleteAccountSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True)

    def validate_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Password is incorrect.')
        return value


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetVerifyOTPSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp = serializers.CharField(max_length=6, min_length=6)

    def validate_otp(self, value):
        value = value.strip()
        if not value.isdigit() or len(value) != 6:
            raise serializers.ValidationError('Verification code must be 6 digits.')
        return value


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(required=False, allow_blank=True)
    token = serializers.CharField(required=False, allow_blank=True)
    email = serializers.EmailField(required=False, allow_blank=True)
    reset_token = serializers.CharField(required=False, allow_blank=True)
    new_password = serializers.CharField(write_only=True, min_length=8)
    new_password2 = serializers.CharField(write_only=True)

    def validate(self, data):
        if not (data.get('uid') and data.get('token')) and not (data.get('email') and data.get('reset_token')):
            raise serializers.ValidationError('Either uid/token or email/reset_token is required.')

        if data.get('new_password') != data.get('new_password2'):
            raise serializers.ValidationError({'new_password2': "Passwords don't match."})
        if any(ch.isspace() for ch in data.get('new_password') or ''):
            raise serializers.ValidationError({'new_password': 'Password cannot contain spaces.'})
        from .password_rules import password_charset_ok, PASSWORD_CHARSET_ERROR, validate_strong_password
        # pyrefly: ignore [missing-import]
        from django.core.exceptions import ValidationError as DjangoValidationError
        if data.get('new_password') and not password_charset_ok(data.get('new_password')):
            raise serializers.ValidationError({'new_password': PASSWORD_CHARSET_ERROR})
        try:
            validate_strong_password(data.get('new_password'))
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'new_password': list(exc.messages)}) from exc
        return data


from .models import ContactMessage, DirectMessage


class ContactMessageSerializer(serializers.ModelSerializer):
    user_detail = UserSerializer(source='user', read_only=True)

    class Meta:
        model = ContactMessage
        fields = [
            'id', 'user', 'user_detail', 'name', 'email', 'subject',
            'category', 'description', 'attachment_url', 'status',
            'admin_notes', 'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'user', 'created_at', 'updated_at']


class DirectMessageSerializer(serializers.ModelSerializer):
    sender_detail = UserSerializer(source='sender', read_only=True)
    recipient_detail = UserSerializer(source='recipient', read_only=True)

    class Meta:
        model = DirectMessage
        fields = [
            'id', 'sender', 'sender_detail', 'recipient', 'recipient_detail',
            'subject', 'body', 'is_read', 'created_at',
        ]
        read_only_fields = ['id', 'sender', 'created_at']


class AdminUserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'role', 'is_active', 'is_staff', 'is_superuser']