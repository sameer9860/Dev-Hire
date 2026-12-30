# pyrefly: ignore [missing-import]
from rest_framework import generics, permissions, status
# pyrefly: ignore [missing-import]
from rest_framework.response import Response
# pyrefly: ignore [missing-import]
from rest_framework.views import APIView
# pyrefly: ignore [missing-import]
from rest_framework.parsers import MultiPartParser, FormParser
# pyrefly: ignore [missing-import]
from rest_framework_simplejwt.views import TokenObtainPairView
import random
import re
from .serializers import EmailTokenObtainPairSerializer
# pyrefly: ignore [missing-import]
from .serializers import (
    RegisterSerializer,
    UserSerializer,
    DeveloperProfileSerializer,
    CompanyProfileSerializer,
    AdminProfileSerializer,
    PublicProfileSerializer,
    ChangePasswordSerializer,
    DeleteAccountSerializer,
)
from .serializers import PasswordResetSerializer, PasswordResetVerifyOTPSerializer, PasswordResetConfirmSerializer
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.utils.encoding import force_bytes, force_str
from django.contrib.auth.tokens import default_token_generator
from django.conf import settings
from django.core.mail import send_mail
from .email_utils import generate_otp, send_mail_async
from django.db.models import Q
from django.core.cache import cache
import logging
import secrets

logger = logging.getLogger(__name__)
# pyrefly: ignore [missing-import]
from .oauth import (
    exchange_google_code,
    exchange_github_code,
    get_or_create_developer_from_oauth,
    issue_tokens_for_user,
)
# pyrefly: ignore [missing-import]
from django.contrib.auth import get_user_model

User = get_user_model()


class LoginRateLimiter:
    """In-memory rate limiter: max 3 failed login attempts per IP per hour."""
    _attempts: dict[str, list[float]] = {}
    MAX_ATTEMPTS = 3
    WINDOW = 3600  # 1 hour in seconds

    @classmethod
    def _clean(cls, key: str) -> list[float]:
        import time
        now = time.time()
        cls._attempts[key] = [t for t in cls._attempts.get(key, []) if now - t < cls.WINDOW]
        return cls._attempts[key]

    @classmethod
    def is_locked(cls, key: str) -> bool:
        return len(cls._clean(key)) >= cls.MAX_ATTEMPTS

    @classmethod
    def remaining(cls, key: str) -> int:
        return max(0, cls.MAX_ATTEMPTS - len(cls._clean(key)))

    @classmethod
    def seconds_until_reset(cls, key: str) -> int:
        import time
        attempts = cls._clean(key)
        if not attempts:
            return 0
        return max(0, int(cls.WINDOW - (time.time() - attempts[0])))

    @classmethod
    def record_failure(cls, key: str) -> None:
        import time
        cls._clean(key)
        cls._attempts.setdefault(key, []).append(time.time())

    @classmethod
    def reset(cls, key: str) -> None:
        cls._attempts.pop(key, None)


def _get_client_ip(request) -> str:
    xff = request.META.get('HTTP_X_FORWARDED_FOR')
    if xff:
        return xff.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '')


class PasswordResetRateLimiter:
    """Simple in-memory rate limiter for password reset requests."""
    _requests: dict[str, list[float]] = {}

    @classmethod
    def _clean(cls, key: str) -> list[float]:
        import time
        now = time.time()
        window = getattr(settings, 'PASSWORD_RESET_REQUEST_WINDOW', 3600)
        cls._requests[key] = [t for t in cls._requests.get(key, []) if now - t < window]
        return cls._requests[key]

    @classmethod
    def is_limited(cls, key: str) -> bool:
        limit = getattr(settings, 'PASSWORD_RESET_REQUEST_LIMIT', 5)
        return len(cls._clean(key)) >= limit

    @classmethod
    def seconds_until_reset(cls, key: str) -> int:
        import time
        attempts = cls._clean(key)
        if not attempts:
            return 0
        window = getattr(settings, 'PASSWORD_RESET_REQUEST_WINDOW', 3600)
        return max(0, int(window - (time.time() - attempts[0])))

    @classmethod
    def record(cls, key: str) -> None:
        import time
        cls._clean(key)
        cls._requests.setdefault(key, []).append(time.time())


def _otp_rate_limit_response(scope: str, identifier: str, request, detail: str):
    """Return a 429 Response if the OTP request exceeds rate limits, else None."""
    ip = _get_client_ip(request)
    id_key = f'{scope}:id:{identifier}'
    ip_key = f'{scope}:ip:{ip}'
    if PasswordResetRateLimiter.is_limited(id_key) or PasswordResetRateLimiter.is_limited(ip_key):
        retry_seconds = max(
            PasswordResetRateLimiter.seconds_until_reset(id_key),
            PasswordResetRateLimiter.seconds_until_reset(ip_key),
        )
        return Response(
            {'detail': detail, 'retry_after': retry_seconds},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
        )
    return None


def _record_otp_rate_limit(scope: str, identifier: str, request) -> None:
    ip = _get_client_ip(request)
    PasswordResetRateLimiter.record(f'{scope}:id:{identifier}')
    PasswordResetRateLimiter.record(f'{scope}:ip:{ip}')


class EmailTokenObtainPairView(TokenObtainPairView):
    serializer_class = EmailTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        ip = _get_client_ip(request)
        if LoginRateLimiter.is_locked(ip):
            remaining_seconds = LoginRateLimiter.seconds_until_reset(ip)
            remaining_minutes = max(1, (remaining_seconds + 59) // 60)
            return Response(
                {
                    'detail': f'Too many failed login attempts. Please try again in {remaining_minutes} minute{"s" if remaining_minutes != 1 else ""}.',
                    'retry_after': remaining_seconds,
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        try:
            response = super().post(request, *args, **kwargs)
        except Exception:
            LoginRateLimiter.record_failure(ip)
            raise
        if response.status_code == 200:
            LoginRateLimiter.reset(ip)
        else:
            LoginRateLimiter.record_failure(ip)
        return response


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = serializer.validated_data

        is_developer_manual = (
            validated.get('role', 'developer') == 'developer'
            and not validated.get('oauth_provider')
        )

        if is_developer_manual:
            # Create account as inactive; require OTP to activate
            user = serializer.save()
            user.is_active = False
            user.save(update_fields=['is_active'])

            otp_code = generate_otp()
            cache_key = f"registration_otp:{user.email.strip().lower()}"
            cache.set(
                cache_key,
                {'otp': otp_code, 'user_id': user.id, 'attempts': 0},
                timeout=600,
            )

            send_mail_async(
                subject="Verify your DevHire account",
                message=(
                    f"Hi {user.username},\n\n"
                    f"Welcome to DevHire! Please verify your email address.\n\n"
                    f"Your verification code is: {otp_code}\n\n"
                    f"This code expires in 10 minutes.\n\n"
                    f"If you did not sign up for DevHire, you can safely ignore this email."
                ),
                from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@devhire.com'),
                recipient_list=[user.email],
                fail_silently=True,
            )

            return Response(
                {
                    'otp_required': True,
                    'email': user.email,
                    'detail': 'A 6-digit verification code has been sent to your email. Please enter it to activate your account.',
                },
                status=status.HTTP_201_CREATED,
            )

        # Company / non-developer: activate immediately (existing behaviour)
        user = serializer.save()
        return Response(
            {'id': user.id, 'username': user.username, 'email': user.email, 'role': user.role},
            status=status.HTTP_201_CREATED,
        )


class VerifyRegistrationOTPView(APIView):
    """POST /api/auth/verify-registration-otp/
    Accepts { email, otp } — activates the account if the code is correct.
    Returns the same 201 payload as normal registration on success.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        otp_input = (request.data.get('otp') or '').strip()

        if not email or not otp_input:
            return Response({'detail': 'Email and OTP are required.'}, status=status.HTTP_400_BAD_REQUEST)

        cache_key = f"registration_otp:{email}"
        data = cache.get(cache_key)

        if not data:
            return Response(
                {'detail': 'Verification code has expired. Please register again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        attempts = data.get('attempts', 0)
        if attempts >= 5:
            cache.delete(cache_key)
            return Response(
                {'detail': 'Too many incorrect attempts. Please register again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if data['otp'] != otp_input:
            data['attempts'] = attempts + 1
            cache.set(cache_key, data, timeout=600)
            remaining = 5 - data['attempts']
            return Response(
                {'detail': f'Incorrect verification code. {remaining} attempt(s) remaining.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # OTP correct — activate the user
        try:
            user = User.objects.get(id=data['user_id'], is_active=False)
        except User.DoesNotExist:
            cache.delete(cache_key)
            return Response(
                {'detail': 'Account not found or already activated.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.is_active = True
        user.save(update_fields=['is_active'])
        cache.delete(cache_key)

        return Response(
            {'id': user.id, 'username': user.username, 'email': user.email, 'role': user.role},
            status=status.HTTP_200_OK,
        )


class ResendRegistrationOTPView(APIView):
    """POST /api/auth/resend-registration-otp/
    Accepts { email } — resends a fresh OTP if the account is still unverified.
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = (request.data.get('email') or '').strip().lower()
        if not email:
            return Response({'detail': 'Email is required.'}, status=status.HTTP_400_BAD_REQUEST)

        limited = _otp_rate_limit_response(
            'resend_reg', email, request, 'Too many verification code requests. Try again later.'
        )
        if limited:
            return limited

        try:
            user = User.objects.get(email__iexact=email, is_active=False)
        except User.DoesNotExist:
            _record_otp_rate_limit('resend_reg', email, request)
            # Don't reveal whether the account exists
            return Response({'detail': 'If an unverified account exists for this email, a new code has been sent.'})

        otp_code = generate_otp()
        cache_key = f"registration_otp:{email}"
        cache.set(
            cache_key,
            {'otp': otp_code, 'user_id': user.id, 'attempts': 0},
            timeout=600,
        )

        send_mail_async(
            subject="Your new DevHire verification code",
            message=(
                f"Hi {user.username},\n\n"
                f"Here is your new verification code: {otp_code}\n\n"
                f"This code expires in 10 minutes."
            ),
            from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'noreply@devhire.com'),
            recipient_list=[user.email],
            fail_silently=True,
        )
        _record_otp_rate_limit('resend_reg', email, request)

        return Response({'detail': 'A new verification code has been sent to your email.'})

class MeView(generics.RetrieveUpdateAPIView):
       serializer_class = UserSerializer
       permission_classes = [permissions.IsAuthenticated]

       def get_object(self):
           return self.request.user


class ProfileUpdateView(generics.RetrieveUpdateAPIView):
    """
    GET/PUT/PATCH /api/auth/profile/
    Returns role-appropriate serializer so developers can't edit company fields and vice versa.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get_serializer_class(self):
        user = self.request.user
        if user.role == 'admin' or user.is_staff or user.is_superuser:
            return AdminProfileSerializer
        if user.role == 'company':
            return CompanyProfileSerializer
        return DeveloperProfileSerializer

    def get_object(self):
        return self.request.user

    def perform_update(self, serializer):
        from .activity import PROFILE_FIELD_MESSAGES, log_profile_changes

        user = self.request.user
        tracked = list(PROFILE_FIELD_MESSAGES.keys())
        previous = {field: getattr(user, field, None) for field in tracked}
        serializer.save()
        user.refresh_from_db()
        updated = {field: getattr(user, field, None) for field in tracked}
        # Only log fields present in the request payload
        payload_fields = set(getattr(serializer, 'validated_data', {}).keys())
        log_profile_changes(
            user,
            previous,
            {field: updated[field] for field in tracked if field in payload_fields},
        )


class PublicProfileView(generics.RetrieveAPIView):
    """
    GET /api/auth/profile/<username>/
    Public profile — anyone can view.
    """
    serializer_class = PublicProfileSerializer
    permission_classes = [permissions.AllowAny]
    lookup_field = 'username'

    def get_queryset(self):
        return User.objects.exclude(
            Q(role='admin') | Q(is_staff=True) | Q(is_superuser=True)
        )


class CompanyPhotoUploadView(APIView):
    """POST /api/auth/company-photos/ — upload a company gallery image."""
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        if getattr(request.user, 'role', None) != 'company':
            return Response({'detail': 'Only company accounts can upload photos.'}, status=status.HTTP_403_FORBIDDEN)

        uploaded_file = request.FILES.get('file')
        if not uploaded_file:
            return Response({'detail': 'No file uploaded.'}, status=status.HTTP_400_BAD_REQUEST)

        if uploaded_file.size > 1 * 1024 * 1024:
            return Response({'detail': 'Each photo must be smaller than 1MB.'}, status=status.HTTP_400_BAD_REQUEST)

        import os
        ext = os.path.splitext(uploaded_file.name or '')[1].lower()
        if ext not in {'.jpg', '.jpeg', '.png', '.webp', '.gif'}:
            return Response(
                {'detail': 'Only image files (JPG, PNG, WebP, GIF) are allowed for company photos.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .storage import save_file_to_supabase_or_local
        photo_url = save_file_to_supabase_or_local(uploaded_file, request=request, folder='company-photos')
        photos = list(request.user.company_photos or [])

        replace_index = request.POST.get('index')
        if replace_index is not None and str(replace_index).isdigit():
            idx = int(replace_index)
            if 0 <= idx < len(photos):
                photos[idx] = photo_url
            else:
                photos.append(photo_url)
        else:
            if len(photos) >= 5:
                return Response({'detail': 'A company can have at most 5 photos.'}, status=status.HTTP_400_BAD_REQUEST)
            photos.append(photo_url)

        request.user.company_photos = photos
        request.user.save(update_fields=['company_photos'])
        from .activity import log_activity
        is_replace = replace_index is not None and str(replace_index).isdigit()
        log_activity(
            request.user,
            category='profile',
            action='company_gallery_updated',
            message='Replaced company gallery photo' if is_replace else 'Added photo to company gallery',
            metadata={
                'photo_count': len(photos),
                'action_type': 'replace' if is_replace else 'add',
            },
        )
        return Response({'url': photo_url, 'company_photos': photos}, status=status.HTTP_201_CREATED)


class ChangePasswordView(APIView):
    """POST /api/auth/change-password/"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        from .activity import log_activity
        log_activity(
            request.user,
            category='security',
            action='password_changed',
            message='Changed password',
        )
        return Response({'detail': 'Password updated successfully.'}, status=status.HTTP_200_OK)


class DeleteAccountView(APIView):
    """DELETE /api/auth/delete-account/ — requires password confirmation."""
    permission_classes = [permissions.IsAuthenticated]

    def delete(self, request):
        serializer = DeleteAccountSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.delete()
        return Response({'detail': 'Account deleted successfully.'}, status=status.HTTP_204_NO_CONTENT)


def _email_change_cache_key(user_id, email: str) -> str:
    return f'change_email_otp:{user_id}:{(email or "").strip().lower()}'


def _email_change_verified_key(user_id, email: str) -> str:
    return f'change_email_verified:{user_id}:{(email or "").strip().lower()}'


class ChangeEmailRequestView(APIView):
    """POST /api/auth/change-email/request/ — body: { "new_email": "user@example.com" }"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from .serializers import ChangeEmailRequestSerializer
        serializer = ChangeEmailRequestSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        new_email = serializer.validated_data['new_email']
        user = request.user
        limited = _otp_rate_limit_response(
            'change_email', str(user.pk), request, 'Too many email verification requests. Try again later.'
        )
        if limited:
            return limited

        otp_code = generate_otp()
        verification_token = secrets.token_urlsafe(32)
        cache_key = _email_change_cache_key(user.pk, new_email)
        cache.set(
            cache_key,
            {
                'otp': otp_code,
                'verification_token': verification_token,
                'user_id': user.pk,
                'attempts': 0,
            },
            timeout=600,
        )

        subject = 'Verify your new DevHire email address'
        message = (
            f"Hi {user.username},\n\n"
            f"You requested to change your DevHire email to {new_email}.\n"
            f"Your 6-digit verification code is: {otp_code}\n\n"
            f"Enter this code in Settings to confirm the change.\n"
            f"This code will expire in 10 minutes.\n"
            f"If you did not request this change, please ignore this email."
        )
        from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None)
        send_mail_async(subject, message, from_email, [new_email], fail_silently=True)
        _record_otp_rate_limit('change_email', str(user.pk), request)

        return Response(
            {'detail': 'Verification code sent to your new email. Confirm it before the email is updated.'},
            status=status.HTTP_200_OK,
        )


class ChangeEmailVerifyOTPView(APIView):
    """POST /api/auth/change-email/verify-otp/ — body: { "new_email": "user@example.com", "otp": "123456" }"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from .serializers import ChangeEmailVerifyOTPSerializer
        serializer = ChangeEmailVerifyOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_email = serializer.validated_data['new_email']
        otp = serializer.validated_data['otp']
        cache_key = _email_change_cache_key(request.user.pk, new_email)
        change_data = cache.get(cache_key)

        if not change_data:
            return Response(
                {'detail': 'Verification code has expired or is invalid. Please request a new one.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if change_data.get('attempts', 0) >= 5:
            cache.delete(cache_key)
            return Response(
                {'detail': 'Too many failed verification attempts. Please request a new verification email.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if change_data.get('otp') != otp:
            change_data['attempts'] = change_data.get('attempts', 0) + 1
            cache.set(cache_key, change_data, timeout=600)
            return Response(
                {'detail': 'Invalid verification code. Please check and try again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        verified_key = _email_change_verified_key(request.user.pk, new_email)
        verification_token = change_data.get('verification_token') or secrets.token_urlsafe(32)
        cache.set(
            verified_key,
            {
                'new_email': new_email,
                'verification_token': verification_token,
                'user_id': request.user.pk,
            },
            timeout=600,
        )
        cache.delete(cache_key)

        return Response(
            {
                'detail': 'New email verified successfully.',
                'verification_token': verification_token,
            },
            status=status.HTTP_200_OK,
        )


class ChangeEmailConfirmView(APIView):
    """POST /api/auth/change-email/confirm/ — body: { "new_email": "user@example.com", "verification_token": "..." }"""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from .serializers import ChangeEmailConfirmSerializer
        serializer = ChangeEmailConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_email = serializer.validated_data['new_email']
        verification_token = serializer.validated_data['verification_token']
        verified_key = _email_change_verified_key(request.user.pk, new_email)
        verified_data = cache.get(verified_key)

        if not verified_data or verified_data.get('verification_token') != verification_token:
            return Response(
                {'detail': 'Email verification is invalid or expired. Please verify the new email again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        request.user.email = new_email
        request.user.save(update_fields=['email'])
        cache.delete(verified_key)

        from .activity import log_activity
        log_activity(
            request.user,
            category='security',
            action='email_changed',
            message='Email address updated after verification',
        )

        return Response({'detail': 'Email changed successfully.'}, status=status.HTTP_200_OK)


def _username_suggestions(base: str, count: int = 3) -> list[str]:
    """Build related unused usernames from a taken base (no spaces)."""
    cleaned = re.sub(r'\s+', '', base or '').strip()[:40]
    if not cleaned:
        return []

    suffixes = [
        str(random.randint(10, 99)),
        str(random.randint(100, 999)),
        str(random.randint(1000, 9999)),
        '1',
        '2',
        'x',
        'dev',
        'hq',
        'co',
        'pro',
        str(random.randint(10, 99)) + 'x',
    ]
    random.shuffle(suffixes)

    suggestions: list[str] = []
    for suffix in suffixes:
        candidate = f'{cleaned}{suffix}'[:50]
        if candidate.lower() == cleaned.lower():
            continue
        if User.objects.filter(username__iexact=candidate).exists():
            continue
        if candidate not in suggestions:
            suggestions.append(candidate)
        if len(suggestions) >= count:
            break

    # Fallback numeric loop if still short
    n = 1
    while len(suggestions) < count and n < 500:
        candidate = f'{cleaned}{n}'[:50]
        n += 1
        if User.objects.filter(username__iexact=candidate).exists():
            continue
        if candidate not in suggestions:
            suggestions.append(candidate)

    return suggestions[:count]


class CheckUsernameView(APIView):
    """
    GET /api/auth/check-username/?username=foo
    Returns availability and up to 3 related suggestions when taken.
    Works for both developer and company registration.
    """
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        username = (request.query_params.get('username') or '').strip()
        if not username:
            return Response(
                {'available': False, 'detail': 'Username is required.', 'suggestions': []},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if any(ch.isspace() for ch in username):
            return Response(
                {'available': False, 'detail': 'Username cannot contain spaces.', 'suggestions': []},
                status=status.HTTP_400_BAD_REQUEST,
            )
        from .password_rules import password_charset_ok, USERNAME_CHARSET_ERROR
        if not password_charset_ok(username):
            return Response(
                {'available': False, 'detail': USERNAME_CHARSET_ERROR, 'suggestions': []},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(username) < 3:
            return Response(
                {'available': False, 'detail': 'Username must be at least 3 characters.', 'suggestions': []},
                status=status.HTTP_400_BAD_REQUEST,
            )

        taken = User.objects.filter(username__iexact=username).exists()
        if taken:
            return Response({
                'available': False,
                'username': username,
                'detail': 'Username is already taken.',
                'suggestions': _username_suggestions(username, 3),
            })

        return Response({
            'available': True,
            'username': username,
            'detail': 'Username is available.',
            'suggestions': [],
        })


class CheckEmailView(APIView):
    """GET /api/auth/check-email/?email=user@example.com"""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        email = (request.query_params.get('email') or '').strip()
        if not email:
            return Response(
                {'available': False, 'detail': 'Email is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if any(ch.isspace() for ch in email):
            return Response(
                {'available': False, 'detail': 'Email cannot contain spaces.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if '@' not in email or '.' not in email.rsplit('@', 1)[-1]:
            return Response(
                {'available': False, 'detail': 'Enter a valid email address.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .availability import email_taken
        taken = email_taken(email)
        return Response({
            'available': not taken,
            'email': email,
            'detail': 'This email is already registered.' if taken else 'Email is available.',
        })


class CheckCompanyNameView(APIView):
    """GET /api/auth/check-company-name/?company_name=Acme"""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        name = (request.query_params.get('company_name') or '').strip()
        if not name:
            return Response(
                {'available': False, 'detail': 'Company name is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if any(ch.isspace() for ch in name):
            return Response(
                {'available': False, 'detail': 'Company name cannot contain spaces.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .availability import company_name_taken
        taken = company_name_taken(name)
        return Response({
            'available': not taken,
            'company_name': name,
            'detail': 'This company name is already taken.' if taken else 'Company name is available.',
        })


class CheckCompanyWebsiteView(APIView):
    """GET /api/auth/check-company-website/?company_website=https://acme.com"""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        website = (request.query_params.get('company_website') or '').strip()
        if not website:
            return Response(
                {'available': False, 'detail': 'Company website is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if any(ch.isspace() for ch in website):
            return Response(
                {'available': False, 'detail': 'Company website cannot contain spaces.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from .availability import company_website_taken, normalize_website
        if not normalize_website(website):
            return Response(
                {'available': False, 'detail': 'Enter a valid website URL.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        taken = company_website_taken(website)
        return Response({
            'available': not taken,
            'company_website': website,
            'detail': (
                'This company website is already registered.'
                if taken
                else 'Company website is available.'
            ),
        })


class DeveloperOAuthView(APIView):
    """
    POST /api/auth/oauth/<provider>/
    Body: { "code": "...", "redirect_uri": "..." }
    Exchanges OAuth code and returns JWT for a developer account (create or login).
    Providers: google, github
    """
    permission_classes = [permissions.AllowAny]

    def post(self, request, provider: str):
        provider = (provider or '').lower()
        if provider not in ('google', 'github'):
            return Response({'detail': 'Unsupported provider.'}, status=status.HTTP_400_BAD_REQUEST)

        code = request.data.get('code')
        redirect_uri = request.data.get('redirect_uri')
        if not code or not redirect_uri:
            return Response(
                {'detail': 'code and redirect_uri are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if provider == 'google':
            identity = exchange_google_code(code, redirect_uri)
        else:
            identity = exchange_github_code(code, redirect_uri)

        user = get_or_create_developer_from_oauth(identity)
        return Response(issue_tokens_for_user(user), status=status.HTTP_200_OK)


class OAuthConfigView(APIView):
    """GET /api/auth/oauth/config/ — public client IDs for the frontend."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        # pyrefly: ignore [missing-import]
        from django.conf import settings
        return Response({
            'google_client_id': getattr(settings, 'GOOGLE_CLIENT_ID', '') or '',
            'github_client_id': getattr(settings, 'GITHUB_CLIENT_ID', '') or '',
        })


class FileUploadView(APIView):
    """
    POST /api/auth/upload/
    Accepts a multipart file upload and saves it to Supabase Storage (or local storage fallback).
    """
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]
    
    def post(self, request):
        from .storage import save_file_to_supabase_or_local
        
        uploaded_file = request.FILES.get('file')
        if not uploaded_file:
            return Response({'detail': 'No file uploaded.'}, status=status.HTTP_400_BAD_REQUEST)

        max_bytes = 10 * 1024 * 1024  # 10 MB
        if uploaded_file.size and uploaded_file.size > max_bytes:
            return Response({'detail': 'File size must not exceed 10 MB.'}, status=status.HTTP_400_BAD_REQUEST)

        import os
        ext = os.path.splitext(uploaded_file.name or '')[1].lower()
        allowed_exts = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf'}
        if ext not in allowed_exts:
            return Response(
                {'detail': 'Unsupported file type. Allowed types: JPG, PNG, WebP, GIF, PDF.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        file_url = save_file_to_supabase_or_local(uploaded_file, request=request)
        return Response({'url': file_url}, status=status.HTTP_201_CREATED)


class ResumeParserView(APIView):
    """
    POST /api/auth/resume/parse/
    Accepts a multipart PDF resume file, uploads it to storage, extracts its text,
    and uses Gemini AI to parse structured developer profile fields.
    """
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        if request.user.role not in ('developer', 'admin'):
            return Response(
                {'detail': 'Only developer accounts can parse resumes.'},
                status=status.HTTP_403_FORBIDDEN
            )

        uploaded_file = request.FILES.get('file')
        if not uploaded_file:
            return Response({'detail': 'No file uploaded.'}, status=status.HTTP_400_BAD_REQUEST)

        name = uploaded_file.name.lower()
        if not name.endswith('.pdf'):
            return Response(
                {'detail': 'Only PDF files are currently supported for AI parsing.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if uploaded_file.size > 10 * 1024 * 1024:
            return Response(
                {'detail': 'File size must be under 10MB.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        gemini_api_key = getattr(settings, 'GEMINI_API_KEY', '')
        if not gemini_api_key:
            return Response(
                {'detail': 'AI service is temporarily unavailable. Please try again later.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        from .storage import save_file_to_supabase_or_local
        from .resume_parser import extract_text_from_pdf, parse_resume_with_gemini

        try:
            resume_text = extract_text_from_pdf(uploaded_file)
            if not resume_text or len(resume_text.strip()) < 20:
                return Response(
                    {'detail': 'Could not extract readable text from the uploaded PDF. Please ensure the PDF is not an image-only scan.'},
                    status=status.HTTP_400_BAD_REQUEST
                )

            parsed_data = parse_resume_with_gemini(resume_text, api_key=gemini_api_key)

            file_url = save_file_to_supabase_or_local(uploaded_file, request=request, folder='resumes')

            return Response({
                'resume_url': file_url,
                'parsed_data': parsed_data,
            }, status=status.HTTP_200_OK)

        except ValueError as e:
            return Response({'detail': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            logger.error(f"Error parsing resume: {e}", exc_info=True)
            return Response(
                {'detail': f'AI parsing failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class EnhanceBioView(APIView):
    """
    POST /api/auth/enhance-bio/
    Accepts:
      - bio (optional draft notes)
      - headline (optional)
      - skills (optional list)
    Returns:
      - enhanced_bio: str
      - ai_enhanced: bool
    """
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        if request.user.role not in ('developer', 'admin'):
            return Response(
                {'detail': 'Only developer accounts can enhance their bio.'},
                status=status.HTTP_403_FORBIDDEN
            )

        bio = request.data.get('bio', '')
        headline = request.data.get('headline') or getattr(request.user, 'headline', '')
        skills = request.data.get('skills')
        if skills is None:
            skills = getattr(request.user, 'skills', [])

        if not bio and not headline and not skills:
            return Response(
                {'detail': 'Please provide bio notes, a headline, or skills to enhance.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        gemini_api_key = getattr(settings, 'GEMINI_API_KEY', '')

        from .bio_enhancer import enhance_developer_bio
        try:
            result = enhance_developer_bio(
                bio=bio,
                headline=headline,
                skills=skills,
                api_key=gemini_api_key,
            )
            return Response(result, status=status.HTTP_200_OK)
        except Exception as e:
            logger.error("Error enhancing bio: %s", e, exc_info=True)
            return Response(
                {'detail': f'Bio enhancement failed: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


class ActivityLogListView(generics.ListAPIView):
    """GET /api/auth/activity/ — recent account activity for the current user."""
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        from .models import ActivityLog
        return ActivityLog.objects.filter(user=self.request.user)[:50]

    def list(self, request, *args, **kwargs):
        from .models import ActivityLog
        logs = list(self.get_queryset())
        unread_count = ActivityLog.objects.filter(user=request.user, is_read=False).count()
        data = [
            {
                'id': log.id,
                'category': log.category,
                'action': log.action,
                'message': log.message,
                'metadata': log.metadata,
                'is_read': log.is_read,
                'created_at': log.created_at,
            }
            for log in logs
        ]
        return Response({
            'count': len(data),
            'unread_count': unread_count,
            'results': data,
        })


class MarkActivityReadView(APIView):
    """POST /api/auth/activity/read-all/ — mark all activity as read."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from .models import ActivityLog
        updated = ActivityLog.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({'updated': updated}, status=status.HTTP_200_OK)


class MarkSingleActivityReadView(APIView):
    """POST /api/auth/activity/<int:pk>/read/ — mark a single activity item as read."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        from .models import ActivityLog
        updated = ActivityLog.objects.filter(id=pk, user=request.user, is_read=False).update(is_read=True)
        unread_count = ActivityLog.objects.filter(user=request.user, is_read=False).count()
        return Response({'updated': updated, 'unread_count': unread_count}, status=status.HTTP_200_OK)



class PasswordResetRequestView(APIView):
    """POST /api/auth/password-reset/ — body: { "email": "user@example.com" }"""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()
        user = User.objects.filter(email__iexact=email).first()

        # Rate limit password reset requests per email and per IP
        ip = _get_client_ip(request)
        email_key = f'pwreset:email:{email}'
        ip_key = f'pwreset:ip:{ip}'

        if PasswordResetRateLimiter.is_limited(email_key) or PasswordResetRateLimiter.is_limited(ip_key):
            retry_seconds = max(PasswordResetRateLimiter.seconds_until_reset(email_key), PasswordResetRateLimiter.seconds_until_reset(ip_key))
            return Response({'detail': 'Too many password reset requests. Try again later.', 'retry_after': retry_seconds}, status=status.HTTP_429_TOO_MANY_REQUESTS)

        if not user:
            return Response(
                {'detail': 'This email is not registered.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Generate 6-digit numeric OTP code
        otp_code = generate_otp()
        cache_key = f'pwreset_otp:{email}'
        cache.set(
            cache_key,
            {
                'otp': otp_code,
                'user_id': user.pk,
                'attempts': 0,
            },
            timeout=600,  # 10 minutes TTL
        )

        subject = 'Your DevHire Password Reset Verification Code'
        message = (
            f"Hi {user.username},\n\n"
            f"You requested a password reset for your DevHire account.\n"
            f"Your 6-digit verification code is: {otp_code}\n\n"
            f"This code will expire in 10 minutes.\n"
            f"If you did not request this password reset, please ignore this email."
        )
        from_email = getattr(settings, 'DEFAULT_FROM_EMAIL', None)
        send_mail_async(subject, message, from_email, [user.email], fail_silently=True)

        PasswordResetRateLimiter.record(email_key)
        PasswordResetRateLimiter.record(ip_key)

        return Response(
            {'detail': 'A 6-digit verification code has been sent to your email.'},
            status=status.HTTP_200_OK,
        )


class PasswordResetVerifyOTPView(APIView):
    """POST /api/auth/password-reset-verify-otp/ — body: { "email": "user@example.com", "otp": "123456" }"""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetVerifyOTPSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].strip().lower()
        otp = serializer.validated_data['otp'].strip()

        cache_key = f'pwreset_otp:{email}'
        otp_data = cache.get(cache_key)

        if not otp_data:
            return Response(
                {'detail': 'Verification code has expired or is invalid. Please request a new code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if otp_data.get('attempts', 0) >= 5:
            cache.delete(cache_key)
            return Response(
                {'detail': 'Too many failed verification attempts. Please request a new code.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if otp_data.get('otp') != otp:
            otp_data['attempts'] = otp_data.get('attempts', 0) + 1
            cache.set(cache_key, otp_data, timeout=300)
            return Response(
                {'detail': 'Invalid verification code. Please check and try again.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Code is valid! Create a temporary single-use reset_token
        reset_token = secrets.token_urlsafe(32)
        verified_key = f'pwreset_verified:{email}'
        cache.set(
            verified_key,
            {
                'user_id': otp_data['user_id'],
                'reset_token': reset_token,
            },
            timeout=600,  # 10 minutes to complete password reset
        )
        # Clear the OTP code so it cannot be reused
        cache.delete(cache_key)

        return Response(
            {
                'detail': 'Verification code confirmed successfully.',
                'reset_token': reset_token,
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    """POST /api/auth/password-reset-confirm/ — body: { email, reset_token, new_password, new_password2 }"""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = (serializer.validated_data.get('email') or '').strip().lower()
        reset_token = serializer.validated_data.get('reset_token')
        uid = serializer.validated_data.get('uid')
        token = serializer.validated_data.get('token')
        new_password = serializer.validated_data.get('new_password')

        user = None
        verified_key = None

        # Method 1: OTP Verified Token (Email + Reset Token)
        if email and reset_token:
            verified_key = f'pwreset_verified:{email}'
            verified_data = cache.get(verified_key)
            if not verified_data or verified_data.get('reset_token') != reset_token:
                return Response(
                    {'detail': 'Invalid or expired reset session. Please verify your OTP code again.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            user = User.objects.filter(pk=verified_data.get('user_id')).first()

        # Method 2: Legacy UID + Token direct link
        elif uid and token:
            try:
                uid_decoded = force_str(urlsafe_base64_decode(uid))
                user = User.objects.filter(pk=uid_decoded).first()
            except Exception:
                return Response({'detail': 'Invalid reset link.'}, status=status.HTTP_400_BAD_REQUEST)

            if not user or not default_token_generator.check_token(user, token):
                return Response({'detail': 'Invalid or expired reset token.'}, status=status.HTTP_400_BAD_REQUEST)

        if not user:
            return Response({'detail': 'User not found or session invalid.'}, status=status.HTTP_400_BAD_REQUEST)

        if user.check_password(new_password):
            return Response(
                {'new_password': ['New password cannot be the same as your current password.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if verified_key:
            cache.delete(verified_key)

        user.set_password(new_password)
        user.save()

        from .activity import log_activity
        log_activity(
            user,
            category='security',
            action='password_reset',
            message='Password reset via OTP verification',
        )
        return Response({'detail': 'Password has been reset successfully.'}, status=status.HTTP_200_OK)


from .serializers import (
    ContactMessageSerializer,
    DirectMessageSerializer,
    AdminUserUpdateSerializer,
)
from .models import ContactMessage, DirectMessage


class IsAdminUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return bool(
            request.user and
            request.user.is_authenticated and
            (request.user.is_staff or request.user.is_superuser or getattr(request.user, 'role', '') == 'admin')
        )


class ContactCreateView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        name = (request.data.get('name') or '').strip()
        email = (request.data.get('email') or '').strip()
        subject = (request.data.get('subject') or '').strip()
        category = request.data.get('category') or 'others'
        description = (request.data.get('description') or '').strip()
        attachment_url = (request.data.get('attachment_url') or '').strip()

        if request.user and request.user.is_authenticated:
            if not name:
                name = request.user.username
            if not email:
                email = request.user.email

        if not name or not email or not subject or not description:
            return Response(
                {'detail': 'Name, email, subject, and description are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from django.core.validators import validate_email as django_validate_email
        from django.core.exceptions import ValidationError as DjangoValidationError
        try:
            django_validate_email(email)
        except DjangoValidationError:
            return Response(
                {'email': ['Enter a valid email address.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        valid_categories = {choice[0] for choice in ContactMessage.CATEGORY_CHOICES}
        if category not in valid_categories:
            return Response(
                {'category': [f'Invalid category. Choose from: {", ".join(sorted(valid_categories))}.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if len(subject) > 255:
            return Response(
                {'subject': ['Subject cannot exceed 255 characters.']},
                status=status.HTTP_400_BAD_REQUEST,
            )

        contact_msg = ContactMessage.objects.create(
            user=request.user if (request.user and request.user.is_authenticated) else None,
            name=name,
            email=email,
            subject=subject,
            category=category,
            description=description,
            attachment_url=attachment_url,
        )

        if request.user and request.user.is_authenticated:
            from .activity import log_activity
            log_activity(
                request.user,
                category='profile',
                action='contact_submission',
                message=f'Contact submission sent: {subject[:30]}',
            )

        # Notify all admins when a contact form is submitted
        admin_users = User.objects.filter(
            Q(role='admin') | Q(is_staff=True) | Q(is_superuser=True)
        ).distinct()
        from .activity import log_activity
        sender_label = name or (request.user.username if (request.user and request.user.is_authenticated) else email)
        for admin in admin_users:
            log_activity(
                admin,
                category='security',
                action='contact_form_submitted',
                message=f'Contact submission from {sender_label}: "{subject[:30]}"',
                metadata={
                    'contact_id': contact_msg.id,
                    'email': email,
                    'subject': subject,
                    'category': category,
                },
            )

        serializer = ContactMessageSerializer(contact_msg)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AdminStatsView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        sync_inactive_users()
        from jobs.models import Job
        from applications.models import Application

        total_users = User.objects.count()
        total_developers = User.objects.filter(role='developer').count()
        total_companies = User.objects.filter(role='company').count()
        total_admins = User.objects.filter(Q(role='admin') | Q(is_staff=True) | Q(is_superuser=True)).distinct().count()

        total_jobs = Job.objects.count()
        active_jobs = Job.objects.filter(is_active=True).count()
        closed_jobs = Job.objects.filter(is_active=False).count()

        total_applications = Application.objects.count()
        pending_applications = Application.objects.filter(status='pending').count()
        accepted_applications = Application.objects.filter(status='accepted').count()

        total_contact_messages = ContactMessage.objects.count()
        pending_contact_messages = ContactMessage.objects.filter(status='pending').count()

        unread_direct_messages = DirectMessage.objects.filter(recipient=request.user, is_read=False).count()

        return Response({
            'total_users': total_users,
            'total_developers': total_developers,
            'total_companies': total_companies,
            'total_admins': total_admins,
            'total_jobs': total_jobs,
            'active_jobs': active_jobs,
            'closed_jobs': closed_jobs,
            'total_applications': total_applications,
            'pending_applications': pending_applications,
            'accepted_applications': accepted_applications,
            'total_contact_messages': total_contact_messages,
            'pending_contact_messages': pending_contact_messages,
            'unread_direct_messages': unread_direct_messages,
        })


def sync_inactive_users():
    """Auto-disable company and developer accounts inactive for > 30 days based on last_login or date_joined.
    Admin accounts are protected and must always remain active.
    """
    from datetime import timedelta
    from django.utils import timezone
    cutoff = timezone.now() - timedelta(days=30)

    # 1. Ensure all admin accounts (role='admin', is_staff=True, or is_superuser=True) are ALWAYS active
    User.objects.filter(
        Q(role='admin') | Q(is_staff=True) | Q(is_superuser=True),
        is_active=False
    ).update(is_active=True)

    # 2. Deactivate company and developer accounts inactive for > 30 days
    User.objects.filter(
        role__in=['developer', 'company'],
        is_staff=False,
        is_superuser=False,
        is_active=True
    ).filter(
        Q(last_login__lt=cutoff) | Q(last_login__isnull=True, date_joined__lt=cutoff)
    ).update(is_active=False)


class AdminUserListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        sync_inactive_users()
        queryset = User.objects.all().order_by('-date_joined')
        role = request.query_params.get('role')
        search = request.query_params.get('search')
        is_active = request.query_params.get('is_active')

        if role:
            queryset = queryset.filter(role=role)
        if is_active is not None:
            if is_active.lower() == 'true':
                queryset = queryset.filter(is_active=True)
            elif is_active.lower() == 'false':
                queryset = queryset.filter(is_active=False)
        if search:
            queryset = queryset.filter(
                Q(username__icontains=search) |
                Q(email__icontains=search) |
                Q(company_name__icontains=search) |
                Q(headline__icontains=search)
            )

        serializer = UserSerializer(queryset, many=True)
        return Response({'results': serializer.data, 'count': queryset.count()})


class AdminUserDetailView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        target_user = generics.get_object_or_404(User, pk=pk)
        is_active = request.data.get('is_active')
        role = request.data.get('role')

        if is_active is not None:
            if isinstance(is_active, str):
                is_active_bool = is_active.lower() in ('true', '1')
            else:
                is_active_bool = bool(is_active)

            is_target_admin = (
                target_user.role == 'admin' or target_user.is_staff or target_user.is_superuser
            )
            if is_target_admin and not is_active_bool:
                return Response(
                    {'detail': 'Admin accounts must always remain active and cannot be deactivated.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            target_user.is_active = is_active_bool
            if target_user.is_active:
                from django.utils import timezone
                target_user.last_login = timezone.now()
        if role in ['developer', 'company', 'admin']:
            target_user.role = role
            if role == 'admin':
                target_user.is_staff = True
                target_user.is_active = True

        target_user.save()
        serializer = UserSerializer(target_user)
        return Response(serializer.data)

    def delete(self, request, pk):
        target_user = generics.get_object_or_404(User, pk=pk)
        if target_user.pk == request.user.pk:
            return Response({'detail': 'Cannot delete your own admin account.'}, status=status.HTTP_400_BAD_REQUEST)
        target_user.delete()
        return Response({'detail': 'User account deleted successfully.'}, status=status.HTTP_200_OK)


class AdminJobListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        from jobs.models import Job
        from jobs.serializers import JobSerializer

        queryset = Job.objects.all().select_related('company').order_by('-created_at')
        search = request.query_params.get('search')
        is_active = request.query_params.get('is_active')
        moderation_status = request.query_params.get('moderation_status')
        is_flagged = request.query_params.get('is_flagged')

        if is_active is not None:
            if is_active.lower() == 'true':
                queryset = queryset.filter(is_active=True)
            elif is_active.lower() == 'false':
                queryset = queryset.filter(is_active=False)
        if moderation_status:
            queryset = queryset.filter(moderation_status=moderation_status)
        if is_flagged is not None:
            if is_flagged.lower() == 'true':
                queryset = queryset.filter(is_flagged_for_review=True)
            elif is_flagged.lower() == 'false':
                queryset = queryset.filter(is_flagged_for_review=False)
        if search:
            queryset = queryset.filter(
                Q(title__icontains=search) |
                Q(company__company_name__icontains=search) |
                Q(location__icontains=search)
            )

        serializer = JobSerializer(queryset, many=True)
        return Response({'results': serializer.data, 'count': queryset.count()})


class AdminJobDetailView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        from jobs.models import Job
        from jobs.serializers import JobSerializer

        job = generics.get_object_or_404(Job, pk=pk)
        is_active = request.data.get('is_active')
        moderation_status = request.data.get('moderation_status')
        moderator_notes = request.data.get('moderator_notes')

        if is_active is not None:
            job.is_active = bool(is_active)
        if moderation_status in ('approved', 'flagged', 'rejected'):
            job.moderation_status = moderation_status
            if moderation_status == 'approved':
                job.is_flagged_for_review = False
            elif moderation_status == 'rejected':
                job.is_flagged_for_review = False
                job.is_active = False
            elif moderation_status == 'flagged':
                job.is_flagged_for_review = True
        if moderator_notes is not None:
            job.moderator_notes = moderator_notes

        job.save()

        serializer = JobSerializer(job)
        return Response(serializer.data)

    def delete(self, request, pk):
        from jobs.models import Job

        job = generics.get_object_or_404(Job, pk=pk)
        job.delete()
        return Response({'detail': 'Job posting deleted.'}, status=status.HTTP_200_OK)


class AdminContactMessageListView(APIView):
    permission_classes = [IsAdminUser]

    def get(self, request):
        queryset = ContactMessage.objects.all().select_related('user').order_by('-created_at')
        category = request.query_params.get('category')
        msg_status = request.query_params.get('status')
        search = request.query_params.get('search')

        if category:
            queryset = queryset.filter(category=category)
        if msg_status:
            queryset = queryset.filter(status=msg_status)
        if search:
            queryset = queryset.filter(
                Q(subject__icontains=search) |
                Q(name__icontains=search) |
                Q(email__icontains=search) |
                Q(description__icontains=search)
            )

        serializer = ContactMessageSerializer(queryset, many=True)
        return Response({'results': serializer.data, 'count': queryset.count()})


class AdminContactMessageDetailView(APIView):
    permission_classes = [IsAdminUser]

    def patch(self, request, pk):
        msg = generics.get_object_or_404(ContactMessage, pk=pk)
        old_status = msg.status
        msg_status = request.data.get('status')
        admin_notes = request.data.get('admin_notes')
        reply_body = (request.data.get('reply') or '').strip()

        if msg_status:
            msg.status = msg_status
        if admin_notes is not None:
            msg.admin_notes = admin_notes
        msg.save()

        recipient_user = msg.user
        if not recipient_user and msg.email:
            recipient_user = User.objects.filter(email__iexact=msg.email).first()

        from .activity import log_activity

        # Notify user via ActivityLog notification on status change
        if recipient_user and msg_status and msg_status != old_status:
            if msg_status == 'in_progress':
                log_activity(
                    recipient_user,
                    category='support',
                    action='contact_in_progress',
                    message=f'Support Admin updated your contact submission "{msg.subject}" status to In Progress.'
                )
            elif msg_status == 'resolved':
                log_activity(
                    recipient_user,
                    category='support',
                    action='contact_resolved',
                    message=f'Support Admin marked your contact submission "{msg.subject}" as Resolved.'
                )
            elif msg_status == 'pending':
                log_activity(
                    recipient_user,
                    category='support',
                    action='contact_pending',
                    message=f'Support Admin updated your contact submission "{msg.subject}" status to Pending.'
                )

        if reply_body:
            if recipient_user:
                DirectMessage.objects.create(
                    sender=request.user,
                    recipient=recipient_user,
                    subject=f"Re: {msg.subject}",
                    body=reply_body,
                )
                log_activity(
                    recipient_user,
                    category='support',
                    action='contact_reply',
                    message=f'Support Admin replied to your contact submission "{msg.subject}": {reply_body[:60]}...'
                )

        serializer = ContactMessageSerializer(msg)
        return Response(serializer.data)


class ReactivateRequestOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        identifier = (
            request.data.get('email') or
            request.data.get('username') or
            request.data.get('identifier') or
            ''
        ).strip().lower()

        if not identifier:
            return Response({'detail': 'Email or username is required.'}, status=status.HTTP_400_BAD_REQUEST)

        limited = _otp_rate_limit_response(
            'reactivate', identifier, request, 'Too many reactivation requests. Try again later.'
        )
        if limited:
            return limited

        generic_response = {
            'detail': 'If an inactive account exists for this email or username, a verification code has been sent.'
        }

        user = User.objects.filter(email__iexact=identifier).first()
        if not user:
            user = User.objects.filter(username__iexact=identifier).first()

        if not user or user.is_active:
            _record_otp_rate_limit('reactivate', identifier, request)
            return Response(generic_response)

        clean_email = (user.email or '').strip().lower()
        otp_code = generate_otp()
        otp_payload = {'otp': otp_code, 'user_id': user.id, 'attempts': 0, 'email': user.email}

        cache_key = f"reactivate_otp:{clean_email}"
        cache.set(cache_key, otp_payload, timeout=600)
        if user.username:
            cache.set(f"reactivate_otp:{user.username.lower()}", otp_payload, timeout=600)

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

        _record_otp_rate_limit('reactivate', identifier, request)
        return Response(generic_response)


class ReactivateVerifyOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        identifier = (
            request.data.get('email') or
            request.data.get('username') or
            request.data.get('identifier') or
            ''
        ).strip().lower()
        otp = (request.data.get('otp') or '').strip()

        if not identifier or not otp:
            return Response({'detail': 'Email/username and OTP verification code are required.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(email__iexact=identifier).first()
        if not user:
            user = User.objects.filter(username__iexact=identifier).first()

        cache_key = f"reactivate_otp:{identifier}"
        otp_data = cache.get(cache_key)

        if not otp_data and user and user.email:
            clean_email = user.email.strip().lower()
            cache_key = f"reactivate_otp:{clean_email}"
            otp_data = cache.get(cache_key)

        if not otp_data:
            return Response({'detail': 'Verification code expired or invalid. Please request a new code.'}, status=status.HTTP_400_BAD_REQUEST)

        if otp_data.get('attempts', 0) >= 5:
            cache.delete(cache_key)
            return Response({'detail': 'Too many failed verification attempts. Please request a new code.'}, status=status.HTTP_400_BAD_REQUEST)

        if otp_data.get('otp') != otp:
            otp_data['attempts'] = otp_data.get('attempts', 0) + 1
            cache.set(cache_key, otp_data, timeout=600)
            return Response({'detail': 'Invalid verification code. Please check your email and try again.'}, status=status.HTTP_400_BAD_REQUEST)

        if not user:
            user = User.objects.filter(pk=otp_data['user_id']).first()

        if not user:
            return Response({'detail': 'User account not found.'}, status=status.HTTP_404_NOT_FOUND)

        from django.utils import timezone
        user.is_active = True
        user.last_login = timezone.now()
        user.save()

        # Clean up cache keys
        cache.delete(cache_key)
        if user.email:
            cache.delete(f"reactivate_otp:{user.email.strip().lower()}")
        if user.username:
            cache.delete(f"reactivate_otp:{user.username.strip().lower()}")

        from .activity import log_activity
        log_activity(
            user,
            category='security',
            action='account_reactivated',
            message='Account reactivated successfully via email OTP verification.'
        )

        tokens = issue_tokens_for_user(user)
        user_data = UserSerializer(user).data
        return Response({
            'access': tokens['access'],
            'refresh': tokens['refresh'],
            'user': user_data,
            'detail': 'Account reactivated and signed in successfully.'
        })


class MessageableUsersView(APIView):
    """Return users that the current user is allowed to message."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        is_admin = user.is_staff or user.is_superuser or user.role == 'admin'
        search = request.query_params.get('search', '').strip()

        if is_admin:
            # Admin can message ALL registered developers and companies (and admins) except self
            qs = User.objects.exclude(pk=user.pk)
        elif user.role == 'company':
            # Companies can message candidates who APPLIED to their jobs + Admins
            from applications.models import Application
            applied_dev_ids = Application.objects.filter(
                job__company=user
            ).values_list('developer_id', flat=True)

            qs = User.objects.filter(
                Q(id__in=applied_dev_ids) | Q(role='admin') | Q(is_staff=True) | Q(is_superuser=True)
            ).exclude(pk=user.pk)
        else:
            # Developers cannot initiate direct messages to anyone
            return Response({'results': [], 'count': 0})

        if search:
            qs = qs.filter(
                Q(username__icontains=search) | Q(email__icontains=search)
            )

        qs = qs.filter(is_active=True).distinct().order_by('username')[:50]
        serializer = UserSerializer(qs, many=True)
        return Response({'results': serializer.data, 'count': len(serializer.data)})


class DirectMessageListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        target_user_id = request.query_params.get('user_id')

        if target_user_id:
            # Filter conversation with a specific user
            messages_qs = DirectMessage.objects.filter(
                (Q(sender=user) & Q(recipient_id=target_user_id)) |
                (Q(sender_id=target_user_id) & Q(recipient=user))
            ).select_related('sender', 'recipient').order_by('created_at')
        else:
            # Return all messages for this user
            messages_qs = DirectMessage.objects.filter(
                Q(sender=user) | Q(recipient=user)
            ).select_related('sender', 'recipient').order_by('-created_at')

        serializer = DirectMessageSerializer(messages_qs, many=True)
        return Response({'results': serializer.data, 'count': messages_qs.count()})

    def post(self, request):
        sender = request.user
        recipient_id = request.data.get('recipient_id')
        subject = (request.data.get('subject') or '').strip()
        body = (request.data.get('body') or '').strip()

        if not body:
            return Response({'detail': 'Message body is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(subject) > 255:
            return Response({'subject': ['Subject cannot exceed 255 characters.']}, status=status.HTTP_400_BAD_REQUEST)

        # Developers cannot send messages
        if sender.role == 'developer' and not (sender.is_staff or sender.is_superuser):
            return Response(
                {'detail': 'Developers are not permitted to send direct messages. You can only receive messages from companies and admins.'},
                status=status.HTTP_403_FORBIDDEN
            )

        recipient = None
        if recipient_id:
            recipient = User.objects.filter(pk=recipient_id).first()

        if not recipient:
            admin_user = User.objects.filter(
                Q(role='admin') | Q(is_staff=True) | Q(is_superuser=True)
            ).first()
            if not admin_user:
                return Response({'detail': 'No admin user found to receive your message.'}, status=status.HTTP_404_NOT_FOUND)
            recipient = admin_user

        # Enforce recipient authorization rules for company
        if not (sender.is_staff or sender.is_superuser or sender.role == 'admin'):
            is_admin_recipient = recipient.is_staff or recipient.is_superuser or recipient.role == 'admin'

            if sender.role == 'company':
                from applications.models import Application
                applied = Application.objects.filter(job__company=sender, developer=recipient).exists()
                if not (is_admin_recipient or applied):
                    return Response(
                        {'detail': 'Companies can only message candidates who applied to their job listings or system admins.'},
                        status=status.HTTP_403_FORBIDDEN
                    )

        message_obj = DirectMessage.objects.create(
            sender=sender,
            recipient=recipient,
            subject=subject,
            body=body,
        )

        # Notify recipient of incoming direct message
        from .activity import log_activity
        log_activity(
            recipient,
            category='security',
            action='direct_message_received',
            message=f'New message from {sender.username}: "{(subject or body)[:40]}"',
            metadata={
                'sender_id': sender.id,
                'sender_username': sender.username,
                'message_id': message_obj.id,
            },
        )

        serializer = DirectMessageSerializer(message_obj)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class MarkMessagesReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request):
        DirectMessage.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
        return Response({'detail': 'Messages marked as read.'}, status=status.HTTP_200_OK)



