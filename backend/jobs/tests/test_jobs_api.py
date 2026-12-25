import pytest
# pyrefly: ignore [missing-import]
from rest_framework import status
from jobs.models import Job
from applications.models import Application
from accounts.models import ActivityLog

@pytest.mark.django_db
class TestJobsAPI:

    def test_list_jobs_is_public(self, api_client, sample_job):
        response = api_client.get("/api/jobs/")
        assert response.status_code == status.HTTP_200_OK
        # Check pagination wrapper or direct list
        if isinstance(response.data, dict) and "results" in response.data:
            assert len(response.data["results"]) >= 1
            assert response.data["results"][0]["title"] == sample_job.title
        else:
            assert len(response.data) >= 1
            assert response.data[0]["title"] == sample_job.title

    def test_create_job_requires_company_role(self, auth_company_client):
        data = {
            "title": "React Engineer",
            "description": "Build premium UIs",
            "responsibilities": "- Build accessible React interfaces\n- Review pull requests",
            "requirements": "React mastery",
            "location": "Kathmandu",
            "is_remote": False,
            "job_type": "full-time",
            "experience_level": "junior",
            "tech_stack": ["React", "CSS"]
        }
        response = auth_company_client.post("/api/jobs/", data, format="json")
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["title"] == "React Engineer"
        assert response.data["responsibilities"] == data["responsibilities"]

    def test_create_job_allows_negotiable_salary_without_range(self, auth_company_client):
        response = auth_company_client.post(
            "/api/jobs/",
            {
                "title": "Backend Engineer",
                "description": "Build backend services for our product.",
                "responsibilities": "- Build and maintain API endpoints.",
                "requirements": "Experience with Python and Django.",
                "location": "Kathmandu",
                "is_remote": False,
                "job_type": "full-time",
                "experience_level": "mid",
                "tech_stack": ["Python", "Django"],
                "salary_negotiable": True,
            },
            format="json",
        )

        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["responsibilities"] == "- Build and maintain API endpoints."
        assert response.data["salary_min"] is None
        assert response.data["salary_max"] is None
        assert response.data["salary_negotiable"] is True

    def test_developer_cannot_create_job(self, auth_dev_client):
        data = {
            "title": "Malicious Post",
            "description": "Build premium UIs",
            "requirements": "React mastery",
            "location": "Kathmandu",
            "is_remote": False,
            "job_type": "full-time",
            "experience_level": "junior",
            "tech_stack": ["React", "CSS"]
        }
        response = auth_dev_client.post("/api/jobs/", data, format="json")
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_only_owner_can_modify_job(self, auth_company_client, auth_dev_client, sample_job):
        # Developer tries to update company's job (should fail)
        response_dev = auth_dev_client.patch(f"/api/jobs/{sample_job.id}/", {"title": "Hacked Title"}, format="json")
        assert response_dev.status_code == status.HTTP_403_FORBIDDEN

        # Owner company updates job (should succeed)
        response_owner = auth_company_client.patch(
            f"/api/jobs/{sample_job.id}/",
            {"location": "Pokhara"},
            format="json",
        )
        assert response_owner.status_code == status.HTTP_200_OK
        assert response_owner.data["location"] == "Pokhara"

    def test_company_cannot_change_job_title(self, auth_company_client, sample_job):
        response = auth_company_client.patch(
            f"/api/jobs/{sample_job.id}/",
            {"title": "A Different Job Title"},
            format="json",
        )

        assert response.status_code == status.HTTP_400_BAD_REQUEST
        assert "title" in response.data
        sample_job.refresh_from_db()
        assert sample_job.title == "Software Engineer (Python)"

    def test_company_job_update_creates_activity(self, auth_company_client, sample_job):
        response = auth_company_client.patch(
            f"/api/jobs/{sample_job.id}/",
            {"location": "Pokhara"},
            format="json",
        )

        assert response.status_code == status.HTTP_200_OK
        activity = ActivityLog.objects.get(
            user=sample_job.company,
            action="company_job_updated",
        )
        assert activity.category == "job"
        assert activity.metadata["job_id"] == sample_job.id
        assert activity.metadata["job_title"] == sample_job.title
        assert "location" in activity.metadata["changed_fields"]

    def test_deleting_company_job_also_deletes_applications_and_logs_activity(
        self, auth_company_client, sample_job, sample_application
    ):
        response = auth_company_client.delete(f"/api/jobs/{sample_job.id}/")

        assert response.status_code == status.HTTP_204_NO_CONTENT
        assert not Job.objects.filter(pk=sample_job.id).exists()
        assert not Application.objects.filter(pk=sample_application.id).exists()
        activity = ActivityLog.objects.get(
            user=sample_job.company,
            action="company_job_deleted",
        )
        assert activity.metadata == {
            "job_id": sample_job.id,
            "job_title": sample_job.title,
            "deleted_applications": 1,
        }

    def test_company_cannot_delete_another_companys_job(
        self, auth_company_client, sample_job, sample_application, django_user_model
    ):
        other_company = django_user_model.objects.create_user(
            username="another_company",
            email="another-company@example.com",
            password="Password123!",
            role="company",
        )
        auth_company_client.force_authenticate(user=other_company)

        response = auth_company_client.delete(f"/api/jobs/{sample_job.id}/")

        assert response.status_code == status.HTTP_403_FORBIDDEN
        assert Job.objects.filter(pk=sample_job.id).exists()
        assert Application.objects.filter(pk=sample_application.id).exists()

    def test_company_view_their_own_jobs(self, auth_company_client, sample_job):
        response = auth_company_client.get("/api/jobs/my_jobs/")
        assert response.status_code == status.HTTP_200_OK
        if isinstance(response.data, dict) and "results" in response.data:
            assert len(response.data["results"]) >= 1
        else:
            assert len(response.data) >= 1

    def test_closed_deadline_jobs_excluded_from_find_opportunities(self, api_client, auth_dev_client, auth_company_client, company_user):
        from datetime import timedelta
        from django.utils import timezone

        today = timezone.localdate()
        expired_job = Job.objects.create(
            company=company_user,
            title="Expired Job",
            description="Past deadline",
            requirements="Python",
            location="Kathmandu",
            deadline=today - timedelta(days=1),
            is_active=True,
        )
        open_job = Job.objects.create(
            company=company_user,
            title="Open Job",
            description="Future deadline",
            requirements="Python",
            location="Kathmandu",
            deadline=today + timedelta(days=5),
            is_active=True,
        )
        closing_today_job = Job.objects.create(
            company=company_user,
            title="Closing Today Job",
            description="Deadline today",
            requirements="Python",
            location="Kathmandu",
            deadline=today,
            is_active=True,
        )

        # Public, developer, and company Find Opportunities list should hide expired_job
        for client in (api_client, auth_dev_client, auth_company_client):
            res = client.get("/api/jobs/")
            assert res.status_code == status.HTTP_200_OK
            items = res.data["results"] if isinstance(res.data, dict) and "results" in res.data else res.data
            titles = [item["title"] for item in items]
            assert expired_job.title not in titles
            assert open_job.title in titles
            assert closing_today_job.title in titles

        # Company's own my_jobs dashboard still includes the expired job
        my_jobs_res = auth_company_client.get("/api/jobs/my_jobs/")
        assert my_jobs_res.status_code == status.HTTP_200_OK
        my_items = my_jobs_res.data["results"] if isinstance(my_jobs_res.data, dict) and "results" in my_jobs_res.data else my_jobs_res.data
        my_titles = [item["title"] for item in my_items]
        assert expired_job.title in my_titles

    def test_admin_find_opportunities_list_also_excludes_closed_jobs(
        self, api_client, django_user_model, company_user
    ):
        from datetime import timedelta
        from django.utils import timezone
        from rest_framework.test import APIClient

        today = timezone.localdate()
        expired_job = Job.objects.create(
            company=company_user,
            title="Admin Hidden Expired Job",
            description="Past deadline",
            requirements="Python",
            location="Remote",
            deadline=today - timedelta(days=2),
            is_active=True,
        )
        inactive_job = Job.objects.create(
            company=company_user,
            title="Admin Hidden Inactive Job",
            description="Closed manually",
            requirements="Python",
            location="Remote",
            is_active=False,
        )
        open_job = Job.objects.create(
            company=company_user,
            title="Admin Visible Open Job",
            description="Still open",
            requirements="Python",
            location="Remote",
            deadline=today + timedelta(days=3),
            is_active=True,
        )

        admin_user = django_user_model.objects.create_user(
            username="admin_jobs_test",
            email="admin_jobs@test.com",
            password="Password123!",
            role="admin",
            is_staff=True,
        )
        admin_client = APIClient()
        admin_client.force_authenticate(user=admin_user)

        res = admin_client.get("/api/jobs/")
        assert res.status_code == status.HTTP_200_OK
        items = res.data["results"] if isinstance(res.data, dict) and "results" in res.data else res.data
        titles = [item["title"] for item in items]
        assert expired_job.title not in titles
        assert inactive_job.title not in titles
        assert open_job.title in titles
            
    def test_developer_cannot_view_company_own_jobs(self, auth_dev_client, sample_job):
        response = auth_dev_client.get("/api/jobs/my_jobs/")
        assert response.status_code == status.HTTP_403_FORBIDDEN

    def test_job_experience_years_and_openings(self, auth_company_client):
        base_payload = {
            "title": "Backend Engineer",
            "description": "Build REST APIs with Django and PostgreSQL.",
            "requirements": "Python, Django",
            "location": "Kathmandu",
            "is_remote": True,
            "job_type": "full-time",
            "experience_level": "mid",
            "tech_stack": ["Python", "Django"],
        }

        # Range 2-3 years and custom openings=4
        res_range = auth_company_client.post(
            "/api/jobs/",
            {**base_payload, "experience_years_min": 2, "experience_years_max": 3, "openings": 4},
            format="json",
        )
        assert res_range.status_code == status.HTTP_201_CREATED
        assert res_range.data["experience_years_min"] == 2
        assert res_range.data["experience_years_max"] == 3
        assert res_range.data["openings"] == 4
        assert res_range.data["experience_level"] == "mid"

        # Single value (3 only) and default openings=1
        res_single = auth_company_client.post(
            "/api/jobs/",
            {**base_payload, "experience_years_min": 3},
            format="json",
        )
        assert res_single.status_code == status.HTTP_201_CREATED
        assert res_single.data["experience_years_min"] == 3
        assert res_single.data["experience_years_max"] is None
        assert res_single.data["openings"] == 1

        # Invalid range: max < min -> 400
        res_bad_range = auth_company_client.post(
            "/api/jobs/",
            {**base_payload, "experience_years_min": 4, "experience_years_max": 2},
            format="json",
        )
        assert res_bad_range.status_code == status.HTTP_400_BAD_REQUEST
        assert "experience_years_max" in res_bad_range.data

        # Invalid openings (< 1) -> 400
        res_bad_openings = auth_company_client.post(
            "/api/jobs/",
            {**base_payload, "openings": 0},
            format="json",
        )
        assert res_bad_openings.status_code == status.HTTP_400_BAD_REQUEST
        assert "openings" in res_bad_openings.data

    def test_filter_jobs_by_company(self, auth_dev_client, company_user, django_user_model):
        other_company = django_user_model.objects.create_user(
            username="other_co",
            email="other@co.com",
            password="Password123!",
            role="company",
            company_name="Other Co",
        )
        j1 = Job.objects.create(
            company=company_user,
            title="Company 1 Job",
            description="Build backend services",
            requirements="Python",
            location="Remote",
        )
        j2 = Job.objects.create(
            company=other_company,
            title="Company 2 Job",
            description="Build frontend services",
            requirements="React",
            location="Remote",
        )

        res = auth_dev_client.get(f"/api/jobs/?company={company_user.id}")
        assert res.status_code == status.HTTP_200_OK
        items = res.data["results"] if isinstance(res.data, dict) and "results" in res.data else res.data
        titles = [item["title"] for item in items]
        assert j1.title in titles
        assert j2.title not in titles
  
    def test_job_server_side_validation_rules(self, auth_company_client):
        from datetime import timedelta
        from django.utils import timezone

        base = {
            "title": "Senior Backend Engineer",
            "description": "Build scalable REST APIs.",
            "requirements": "Python, Django",
            "location": "Remote",
            "tech_stack": ["Python", "Django"],
        }

        # Short title (< 5 chars) -> 400
        res_title = auth_company_client.post("/api/jobs/", {**base, "title": "Dev"}, format="json")
        assert res_title.status_code == status.HTTP_400_BAD_REQUEST
        assert "title" in res_title.data

        # Empty tech_stack -> 400
        res_stack = auth_company_client.post("/api/jobs/", {**base, "tech_stack": []}, format="json")
        assert res_stack.status_code == status.HTTP_400_BAD_REQUEST
        assert "tech_stack" in res_stack.data

        # salary_max <= salary_min -> 400
        res_sal = auth_company_client.post(
            "/api/jobs/",
            {**base, "salary_min": 100000, "salary_max": 80000},
            format="json",
        )
        assert res_sal.status_code == status.HTTP_400_BAD_REQUEST
        assert "salary_max" in res_sal.data

        # Past deadline -> 400
        past = (timezone.localdate() - timedelta(days=1)).isoformat()
        res_deadline = auth_company_client.post("/api/jobs/", {**base, "deadline": past}, format="json")
        assert res_deadline.status_code == status.HTTP_400_BAD_REQUEST
        assert "deadline" in res_deadline.data

    def test_job_uuid7_public_id_and_slug_security(self, api_client, auth_company_client):
        import uuid

        res = auth_company_client.post(
            "/api/jobs/",
            {
                "title": "Performance Marketer",
                "description": "Drive growth and acquisition campaigns.",
                "requirements": "3+ years in digital marketing",
                "location": "Kathmandu",
                "is_remote": False,
                "job_type": "full-time",
                "experience_level": "senior",
                "tech_stack": ["SEO", "Analytics"],
                "slug": "forged-slug",
                "public_id": "00000000-0000-4000-8000-000000000000",
            },
            format="json",
        )
        assert res.status_code == status.HTTP_201_CREATED
        assert res.data["slug"] != "forged-slug"
        assert res.data["slug"].startswith("performance-marketer-senior-fulltime-onsite-")
        parsed_uuid = uuid.UUID(res.data["public_id"])
        assert parsed_uuid.version == 7

        # Lookup by slug and by UUIDv7 public_id
        assert api_client.get(f"/api/jobs/{res.data['slug']}/").status_code == status.HTTP_200_OK
        assert api_client.get(f"/api/jobs/{res.data['public_id']}/").status_code == status.HTTP_200_OK
        assert api_client.get("/api/jobs/non-existent-slug-999/").status_code == status.HTTP_404_NOT_FOUND

        # PATCH cannot overwrite slug or public_id
        patch_res = auth_company_client.patch(
            f"/api/jobs/{res.data['slug']}/",
            {"slug": "hacked-slug", "public_id": "11111111-1111-4111-8111-111111111111"},
            format="json",
        )
        assert patch_res.status_code == status.HTTP_200_OK
        assert patch_res.data["slug"] == res.data["slug"]
        assert patch_res.data["public_id"] == res.data["public_id"]
