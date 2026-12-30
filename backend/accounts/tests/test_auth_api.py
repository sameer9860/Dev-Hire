import pytest
# pyrefly: ignore [missing-import]
from django.contrib.auth import get_user_model
# pyrefly: ignore [missing-import]
from rest_framework import status

User = get_user_model()

@pytest.mark.django_db
class TestAuthenticationAPI:
    
    def test_register_developer(self, api_client):
        data = {
            "username": "new_dev",
            "email": "dev@test.com",
            "password": "Password1!",
            "password2": "Password1!",
            "role": "developer"
        }
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data.get("otp_required") is True
        assert response.data.get("email") == "dev@test.com"

        # Verify OTP activates the developer
        from django.core.cache import cache
        otp_data = cache.get("registration_otp:dev@test.com")
        assert otp_data is not None
        otp_res = api_client.post("/api/auth/verify-registration-otp/", {
            "email": "dev@test.com",
            "otp": otp_data["otp"],
        })
        assert otp_res.status_code == status.HTTP_200_OK
        assert otp_res.data["username"] == "new_dev"
        assert otp_res.data["role"] == "developer"

    def test_register_company(self, api_client):
        data = {
            "username": "new_co",
            "email": "co@test.com",
            "password": "Password1!",
            "password2": "Password1!",
            "role": "company",
            "company_name": "TestCompanyInc",
            "company_website": "https://testcompany.com"
        }
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["username"] == "new_co"
        assert response.data["role"] == "company"

    def test_register_company_accepts_domain_without_scheme(self, api_client):
        data = {
            "username": "new_co2",
            "email": "co2@test.com",
            "password": "Password1!",
            "password2": "Password1!",
            "role": "company",
            "company_name": "TestCompanyInc2",
            "company_website": "codynn.com.np"
        }
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_201_CREATED
        created_user = User.objects.get(username="new_co2")
        assert created_user.company_website.startswith("https://")
        assert "codynn.com.np" in created_user.company_website

    def test_register_passwords_dont_match(self, api_client):
        data = {
            "username": "mismatch_dev",
            "email": "mismatch@test.com",
            "password": "Password1!",
            "password2": "Password2!",
            "role": "developer"
        }
        response = api_client.post("/api/auth/register/", data)
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "non_field_errors" in response.data or "password" in response.data or "detail" in response.data or any("Passwords don't match" in str(v) for v in response.data.values())

    def test_login_returns_jwt_tokens(self, api_client, developer_user):
        data = {
            "username": "dev_john",
            "password": "securepass123"
        }
        response = api_client.post("/api/auth/login/", data)
        assert response.status_code == status.HTTP_200_OK
        assert "access" in response.data
        assert "refresh" in response.data

    def test_login_accepts_email(self, api_client, developer_user):
        data = {
            "email": developer_user.email,
            "password": "securepass123"
        }
        response = api_client.post("/api/auth/login/", data)
        assert response.status_code == status.HTTP_200_OK
        assert "access" in response.data
        assert "refresh" in response.data

    def test_get_current_user_profile(self, auth_dev_client, developer_user):
        response = auth_dev_client.get("/api/auth/me/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["username"] == developer_user.username

    def test_update_profile_based_on_role(self, auth_dev_client, auth_company_client):
        # Developer updating skills (allowed)
        dev_response = auth_dev_client.patch("/api/auth/profile/", {"skills": ["Django", "Docker"]}, format="json")
        assert dev_response.status_code == status.HTTP_200_OK
        assert "Django" in dev_response.data["skills"]

        # Company updating company website (allowed)
        co_response = auth_company_client.patch("/api/auth/profile/", {"company_website": "https://careers.google.com"}, format="json")
        assert co_response.status_code == status.HTTP_200_OK
        assert co_response.data["company_website"] == "https://careers.google.com"

    def test_admin_private_profile_updates_and_creates_bell_activity(self, api_client):
        from accounts.models import ActivityLog

        admin = User.objects.create_user(
            username='profile_admin',
            email='profile-admin@test.com',
            password='Password123!',
            role='admin',
            is_staff=True,
        )
        api_client.force_authenticate(user=admin)

        response = api_client.get('/api/auth/profile/')
        assert response.status_code == status.HTTP_200_OK
        assert response.data['role'] == 'admin'
        assert 'skills' not in response.data

        response = api_client.patch('/api/auth/profile/', {
            'first_name': 'Admin',
            'last_name': 'User',
            'bio': 'DevHire platform administrator.',
            'username': 'changed_username',
            'email': 'changed@example.com',
        }, format='json')
        assert response.status_code == status.HTTP_200_OK
        assert response.data['first_name'] == 'Admin'
        assert response.data['last_name'] == 'User'
        assert response.data['username'] == 'profile_admin'
        assert response.data['email'] == 'profile-admin@test.com'
        assert not User.objects.get(pk=admin.pk).skills

        activity = api_client.get('/api/auth/activity/')
        assert activity.status_code == status.HTTP_200_OK
        assert activity.data['unread_count'] == 3
        assert {item['action'] for item in activity.data['results']} >= {
            'first_name_changed',
            'last_name_changed',
            'bio_changed',
        }

        invalid_response = api_client.patch(
            '/api/auth/profile/',
            {'bio': 'x' * 501},
            format='json',
        )
        assert invalid_response.status_code == status.HTTP_400_BAD_REQUEST

        public_response = api_client.get('/api/auth/profile/profile_admin/')
        assert public_response.status_code == status.HTTP_404_NOT_FOUND

    def test_public_profile_view(self, api_client, developer_user):
        response = api_client.get(f"/api/auth/profile/{developer_user.username}/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data["username"] == developer_user.username

    def test_company_profile_supports_metadata_and_gallery(self, auth_company_client, company_user):
        response = auth_company_client.patch('/api/auth/profile/', {
            'contact_person': 'Jane Doe',
            'company_category': 'Technology',
            'company_founded': '2020',
            'company_province': 'Bagmati',
            'company_district': 'Kathmandu',
            'company_location': 'Kathmandu, Nepal',
            'company_address': '123 Tech Plaza',
            'company_photos': ['https://example.com/1.jpg', 'https://example.com/2.jpg'],
            'company_email': 'info@techcorp.com',
            'company_phone': '+977-1-4000000',
            'company_social_links': [
                {'platform': 'linkedin', 'url': 'https://linkedin.com/company/example'},
                {'platform': 'github', 'url': 'https://github.com/example'},
            ],
        }, format='json')
        assert response.status_code == status.HTTP_200_OK
        assert response.data['contact_person'] == 'Jane Doe'
        assert response.data['company_category'] == 'Technology'
        assert response.data['company_founded'] == '2020'
        assert response.data['company_province'] == 'Bagmati'
        assert response.data['company_district'] == 'Kathmandu'
        assert response.data['company_location'] == 'Kathmandu, Nepal'
        assert response.data['company_address'] == '123 Tech Plaza'
        assert len(response.data['company_photos']) == 2
        assert response.data['company_email'] == 'info@techcorp.com'
        assert response.data['company_phone'] == '+977-1-4000000'
        assert response.data['company_social_links'][0]['platform'] == 'linkedin'

    def test_public_company_profile_includes_recent_jobs(self, api_client, company_user, sample_job):
        response = api_client.get(f"/api/auth/profile/{company_user.username}/")
        assert response.status_code == status.HTTP_200_OK
        assert 'recent_jobs' in response.data
        assert response.data['recent_jobs'][0]['title'] == sample_job.title

    def test_change_password(self, auth_dev_client, developer_user):
        response = auth_dev_client.post("/api/auth/change-password/", {
            "current_password": "securepass123",
            "new_password": "NewSecure1!",
            "new_password2": "NewSecure1!",
        }, format="json")
        assert response.status_code == status.HTTP_200_OK
        developer_user.refresh_from_db()
        assert developer_user.check_password("NewSecure1!")

    def test_change_password_wrong_current(self, auth_dev_client):
        response = auth_dev_client.post("/api/auth/change-password/", {
            "current_password": "wrongpassword",
            "new_password": "NewSecure1!",
            "new_password2": "NewSecure1!",
        }, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_change_password_rejects_same_as_current(self, auth_dev_client):
        response = auth_dev_client.post("/api/auth/change-password/", {
            "current_password": "securepass123",
            "new_password": "securepass123",
            "new_password2": "securepass123",
        }, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "same as your current password" in str(response.data["new_password"]).lower()

    def test_change_password_rejects_weak_password(self, auth_dev_client):
        response = auth_dev_client.post("/api/auth/change-password/", {
            "current_password": "securepass123",
            "new_password": "password123",
            "new_password2": "password123",
        }, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "new_password" in response.data

    def test_register_rejects_weak_password(self, api_client):
        response = api_client.post("/api/auth/register/", {
            "username": "weak_dev",
            "email": "weak@test.com",
            "password": "password123",
            "password2": "password123",
            "role": "developer",
        })
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "password" in response.data

    def test_register_rejects_password_same_as_username(self, api_client):
        response = api_client.post("/api/auth/register/", {
            "username": "asdf",
            "email": "same@test.com",
            "password": "Asdf@123",
            "password2": "Asdf@123",
            "role": "developer",
        })
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "password" in response.data

    def test_register_rejects_password_related_to_username(self, api_client):
        response = api_client.post("/api/auth/register/", {
            "username": "asdf",
            "email": "related@test.com",
            "password": "Asdfgh@123",
            "password2": "Asdfgh@123",
            "role": "developer",
        })
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "password" in response.data

    def test_check_email_taken(self, api_client, developer_user):
        response = api_client.get("/api/auth/check-email/", {"email": developer_user.email})
        assert response.status_code == status.HTTP_200_OK
        assert response.data["available"] is False

    def test_check_email_available(self, api_client):
        response = api_client.get("/api/auth/check-email/", {"email": "fresh@example.com"})
        assert response.status_code == status.HTTP_200_OK
        assert response.data["available"] is True

    def test_check_company_name_taken(self, api_client, company_user):
        response = api_client.get(
            "/api/auth/check-company-name/",
            {"company_name": company_user.company_name},
        )
        assert response.status_code == status.HTTP_200_OK
        assert response.data["available"] is False

    def test_check_company_website_taken(self, api_client, company_user):
        response = api_client.get(
            "/api/auth/check-company-website/",
            {"company_website": "https://www.google.com"},
        )
        assert response.status_code == status.HTTP_200_OK
        assert response.data["available"] is False

    def test_register_rejects_duplicate_email(self, api_client, developer_user):
        response = api_client.post("/api/auth/register/", {
            "username": "other_dev",
            "email": developer_user.email,
            "password": "Password1!",
            "password2": "Password1!",
            "role": "developer",
        })
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "email" in response.data

    def test_delete_account_requires_password(self, auth_dev_client, developer_user):
        response = auth_dev_client.delete("/api/auth/delete-account/", {
            "password": "wrongpassword",
        }, format="json")
        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert User.objects.filter(pk=developer_user.pk).exists()

    def test_delete_account_success(self, auth_dev_client, developer_user):
        user_id = developer_user.pk
        response = auth_dev_client.delete("/api/auth/delete-account/", {
            "password": "securepass123",
        }, format="json")
        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not User.objects.filter(pk=user_id).exists()

    def test_check_username_available(self, api_client):
        response = api_client.get("/api/auth/check-username/", {"username": "freshuser99"})
        assert response.status_code == status.HTTP_200_OK
        assert response.data["available"] is True
        assert response.data["suggestions"] == []

    def test_check_username_taken_returns_suggestions(self, api_client, developer_user):
        response = api_client.get("/api/auth/check-username/", {"username": developer_user.username})
        assert response.status_code == status.HTTP_200_OK
        assert response.data["available"] is False
        assert len(response.data["suggestions"]) == 3
        for suggestion in response.data["suggestions"]:
            assert " " not in suggestion
            assert not User.objects.filter(username__iexact=suggestion).exists()

    def test_company_register_rejects_free_email(self, api_client):
        response = api_client.post("/api/auth/register/", {
            "username": "acmecorp",
            "email": "hr@gmail.com",
            "password": "Password1!",
            "password2": "Password1!",
            "role": "company",
            "company_name": "Acme",
        })
        assert response.status_code == status.HTTP_400_BAD_REQUEST

    def test_company_register_accepts_company_email(self, api_client):
        response = api_client.post("/api/auth/register/", {
            "username": "acmecorp2",
            "email": "hr@acme.io",
            "password": "Password1!",
            "password2": "Password1!",
            "role": "company",
            "company_name": "Acme",
        })
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["role"] == "company"

    def test_oauth_config_endpoint(self, api_client):
        response = api_client.get("/api/auth/oauth/config/")
        assert response.status_code == status.HTTP_200_OK
        assert "google_client_id" in response.data
        assert "github_client_id" in response.data

    def test_file_upload_local_fallback(self, auth_dev_client, tmp_path, settings):
        from django.core.files.uploadedfile import SimpleUploadedFile
        settings.SUPABASE_URL = ""
        settings.SUPABASE_KEY = ""
        dummy_file = SimpleUploadedFile("resume.pdf", b"%PDF-1.4 dummy content", content_type="application/pdf")
        response = auth_dev_client.post("/api/auth/upload/", {"file": dummy_file}, format="multipart")
        assert response.status_code == status.HTTP_201_CREATED
        assert "url" in response.data
        assert "uploads/" in response.data["url"]

    def test_file_upload_supabase_success(self, auth_dev_client, settings, monkeypatch):
        from django.core.files.uploadedfile import SimpleUploadedFile
        import requests

        settings.SUPABASE_URL = "https://testproject.supabase.co"
        settings.SUPABASE_KEY = "test-api-key"
        settings.SUPABASE_STORAGE_BUCKET = "test-bucket"

        class DummyResponse:
            status_code = 201
            text = '{"message": "Uploaded"}'

        def mock_post(url, data=None, headers=None, timeout=None):
            assert "https://testproject.supabase.co/storage/v1/object/test-bucket/uploads/" in url
            assert headers["Authorization"] == "Bearer test-api-key"
            assert headers["apiKey"] == "test-api-key"
            return DummyResponse()

        monkeypatch.setattr(requests, "post", mock_post)

        dummy_file = SimpleUploadedFile("avatar.png", b"fake image content", content_type="image/png")
        response = auth_dev_client.post("/api/auth/upload/", {"file": dummy_file}, format="multipart")
        assert response.status_code == status.HTTP_201_CREATED
        assert "https://testproject.supabase.co/storage/v1/object/public/test-bucket/uploads/" in response.data["url"]

    def test_inactivity_autodisable_and_otp_reactivation(self, api_client, django_user_model):
        from datetime import timedelta
        from django.utils import timezone
        from django.core.cache import cache

        user = django_user_model.objects.create_user(
            username="inactive_dev",
            email="inactive@test.com",
            password="Password1!",
            role="developer"
        )
        user.last_login = timezone.now() - timedelta(days=35)
        user.save()

        resp = api_client.post("/api/auth/login/", {"email": "inactive@test.com", "password": "Password1!"})
        assert resp.status_code == status.HTTP_400_BAD_REQUEST
        assert bool(resp.data.get("inactive_verification_required")) is True

        user.refresh_from_db()
        assert user.is_active is False

        cache_key = "reactivate_otp:inactive@test.com"
        otp_data = cache.get(cache_key)
        assert otp_data is not None
        otp_code = otp_data["otp"]

        reactivate_resp = api_client.post("/api/auth/reactivate/verify-otp/", {
            "email": "inactive@test.com",
            "otp": otp_code
        })
        assert reactivate_resp.status_code == status.HTTP_200_OK
        assert "access" in reactivate_resp.data

        user.refresh_from_db()
        assert user.is_active is True

    def test_mark_single_activity_read(self, auth_dev_client, developer_user):
        from accounts.models import ActivityLog
        log = ActivityLog.objects.create(
            user=developer_user,
            category='job',
            action='job_alert',
            message='New matching job found',
            is_read=False,
        )
        assert ActivityLog.objects.filter(user=developer_user, is_read=False).count() >= 1

        response = auth_dev_client.post(f"/api/auth/activity/{log.id}/read/")
        assert response.status_code == status.HTTP_200_OK
        assert response.data['updated'] == 1
        log.refresh_from_db()
        assert log.is_read is True

    def test_register_rejects_admin_role_and_validates_dev_profile_urls(
        self, api_client, auth_dev_client
    ):
        res_admin = api_client.post(
            "/api/auth/register/",
            {
                "username": "fakeadmin1",
                "email": "fakeadmin1@example.com",
                "password": "StrongPassword123!",
                "password2": "StrongPassword123!",
                "role": "admin",
            },
            format="json",
        )
        assert res_admin.status_code == status.HTTP_400_BAD_REQUEST
        assert "role" in res_admin.data

        res_url = auth_dev_client.patch(
            "/api/auth/profile/",
            {"github_url": "not-a-url", "skills": ["Python"]},
            format="json",
        )
        assert res_url.status_code == status.HTTP_400_BAD_REQUEST
        assert "github_url" in res_url.data

    def test_remaining_server_side_validations(self, api_client, auth_dev_client, auth_company_client):
        from django.core.files.uploadedfile import SimpleUploadedFile

        # Username too short (< 3)
        res_short_user = api_client.post(
            "/api/auth/register/",
            {
                "username": "ab",
                "email": "ab@example.com",
                "password": "StrongPassword123!",
                "password2": "StrongPassword123!",
                "role": "developer",
            },
            format="json",
        )
        assert res_short_user.status_code == status.HTTP_400_BAD_REQUEST
        assert "username" in res_short_user.data

        # Developer bio > 2000 chars
        res_dev_bio = auth_dev_client.patch(
            "/api/auth/profile/",
            {"bio": "a" * 2001},
            format="json",
        )
        assert res_dev_bio.status_code == status.HTTP_400_BAD_REQUEST
        assert "bio" in res_dev_bio.data

        # Company bio > 500 chars and invalid company_email
        res_co = auth_company_client.patch(
            "/api/auth/profile/",
            {"bio": "b" * 501, "company_email": "bad-email"},
            format="json",
        )
        assert res_co.status_code == status.HTTP_400_BAD_REQUEST
        assert "bio" in res_co.data
        assert "company_email" in res_co.data

        # File upload rejects unsupported extension (.exe)
        bad_file = SimpleUploadedFile("malware.exe", b"MZ", content_type="application/octet-stream")
        res_upload = auth_dev_client.post("/api/auth/upload/", {"file": bad_file}, format="multipart")
        assert res_upload.status_code == status.HTTP_400_BAD_REQUEST

        # Company photo upload rejects non-image (.pdf)
        bad_photo = SimpleUploadedFile("doc.pdf", b"%PDF-1.4", content_type="application/pdf")
        res_photo = auth_company_client.post("/api/auth/company-photos/", {"file": bad_photo}, format="multipart")
        assert res_photo.status_code == status.HTTP_400_BAD_REQUEST

    def test_otp_request_rate_limits_and_no_enumeration(self, api_client, developer_user):
        from django.core.cache import cache
        from accounts import views as accounts_views

        accounts_views.PasswordResetRateLimiter._requests.clear()
        cache.clear()

        # ReactivateRequestOTPView must not leak email/username or send OTP for active accounts
        res_active = api_client.post(
            "/api/auth/reactivate/request-otp/",
            {"identifier": developer_user.username},
            format="json",
        )
        assert res_active.status_code == status.HTTP_200_OK
        assert "email" not in res_active.data
        assert "username" not in res_active.data
        assert cache.get(f"reactivate_otp:{developer_user.email.lower()}") is None

        # Inactive account gets same generic response without leaking email/username
        inactive = User.objects.create_user(
            username="inactivedev",
            email="inactivedev@example.com",
            password="Password123!",
            role="developer",
            is_active=False,
        )
        res_inactive = api_client.post(
            "/api/auth/reactivate/request-otp/",
            {"identifier": inactive.username},
            format="json",
        )
        assert res_inactive.status_code == status.HTTP_200_OK
        assert res_inactive.data == res_active.data
        assert "otp" not in res_inactive.data
        assert cache.get("reactivate_otp:inactivedev@example.com") is not None

        # ResendRegistrationOTPView enforces rate limit (429 after 5 requests)
        accounts_views.PasswordResetRateLimiter._requests.clear()
        for _ in range(5):
            r = api_client.post("/api/auth/resend-registration-otp/", {"email": "inactivedev@example.com"})
            assert r.status_code == status.HTTP_200_OK
            assert "otp" not in r.data
        r_limited = api_client.post("/api/auth/resend-registration-otp/", {"email": "inactivedev@example.com"})
        assert r_limited.status_code == status.HTTP_429_TOO_MANY_REQUESTS

