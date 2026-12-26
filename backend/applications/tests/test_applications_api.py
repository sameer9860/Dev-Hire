import pytest
# pyrefly: ignore [missing-import]
from rest_framework import status
from applications.models import Application

@pytest.mark.django_db
class TestApplicationsAPI:

    def test_developer_can_apply_to_job(self, auth_dev_client, sample_job, developer_user):
        from django.core import mail
        mail.outbox = []

        data = {
            "job": sample_job.id,
            "cover_letter": "I love Django, let me join!",
            "resume_url": "https://resume.com/john.pdf"
        }
        response = auth_dev_client.post("/api/applications/", data, format="json")
        assert response.status_code == status.HTTP_201_CREATED
        assert response.data["status"] == "pending"

        # Check confirmation email sent to developer
        assert len(mail.outbox) == 1
        sent_email = mail.outbox[0]
        assert developer_user.email in sent_email.to
        assert sent_email.subject == "Job Application - DevHire"
        assert "https://devhire-frontend-gamma.vercel.app/contact" in sent_email.body
        assert f"ID #{sample_job.id}" not in sent_email.subject
        assert f"ID-{sample_job.id}" not in sent_email.body

    def test_prevent_duplicate_applications(self, auth_dev_client, sample_job):
        data = {
            "job": sample_job.id,
            "cover_letter": "First apply",
            "resume_url": "https://resume.com/john.pdf"
        }
        # First submission
        res1 = auth_dev_client.post("/api/applications/", data, format="json")
        assert res1.status_code == status.HTTP_201_CREATED

        # Second submission (should fail due to unique constraint)
        res2 = auth_dev_client.post("/api/applications/", data, format="json")
        assert res2.status_code == status.HTTP_400_BAD_REQUEST

    def test_role_based_applications_query(self, auth_dev_client, auth_company_client, sample_job, developer_user):
        # Create an application
        Application.objects.create(
            developer=developer_user,
            job=sample_job,
            cover_letter="Apply text",
            resume_url="https://resume.com"
        )
        
        # Developer retrieves applications (sees their own)
        dev_res = auth_dev_client.get("/api/applications/")
        assert dev_res.status_code == status.HTTP_200_OK
        # Check pagination wrapper or direct list
        if isinstance(dev_res.data, dict) and "results" in dev_res.data:
            assert len(dev_res.data["results"]) >= 1
        else:
            assert len(dev_res.data) >= 1

        # Company retrieves applications (sees applications sent to their jobs)
        co_res = auth_company_client.get("/api/applications/")
        assert co_res.status_code == status.HTTP_200_OK
        if isinstance(co_res.data, dict) and "results" in co_res.data:
            assert len(co_res.data["results"]) >= 1
        else:
            assert len(co_res.data) >= 1

    def test_company_can_update_application_status(self, auth_company_client, auth_dev_client, sample_job, developer_user):
        app = Application.objects.create(
            developer=developer_user,
            job=sample_job,
            status="pending"
        )

        # Developer tries to update status (should fail)
        dev_res = auth_dev_client.patch(f"/api/applications/{app.id}/status/", {"status": "accepted"}, format="json")
        assert dev_res.status_code == status.HTTP_403_FORBIDDEN

        # Job Owner Company updates status to reviewing (should succeed)
        co_res = auth_company_client.patch(f"/api/applications/{app.id}/status/", {"status": "shortlisted"}, format="json")
        assert co_res.status_code == status.HTTP_200_OK
        assert co_res.data["status"] == "shortlisted"

        # Check ActivityLog was created for developer
        from accounts.models import ActivityLog
        log = ActivityLog.objects.filter(user=developer_user, action="application_shortlisted").first()
        assert log is not None
        assert "shortlisted" in log.message.lower()

    def test_cannot_apply_as_company_or_to_closed_or_expired_job(
        self, auth_company_client, auth_dev_client, company_user
    ):
        from datetime import timedelta
        from django.utils import timezone
        from jobs.models import Job

        open_job = Job.objects.create(
            company=company_user,
            title="Open Role",
            description="Open job",
            requirements="Python",
            location="Remote",
            is_active=True,
        )
        closed_job = Job.objects.create(
            company=company_user,
            title="Closed Role",
            description="Closed job",
            requirements="Python",
            location="Remote",
            is_active=False,
        )
        expired_job = Job.objects.create(
            company=company_user,
            title="Expired Role",
            description="Expired job",
            requirements="Python",
            location="Remote",
            is_active=True,
            deadline=timezone.localdate() - timedelta(days=1),
        )

        # Company cannot apply
        res_co = auth_company_client.post("/api/applications/", {"job": open_job.id}, format="json")
        assert res_co.status_code == status.HTTP_400_BAD_REQUEST

        # Developer cannot apply to inactive job
        res_closed = auth_dev_client.post("/api/applications/", {"job": closed_job.id}, format="json")
        assert res_closed.status_code == status.HTTP_400_BAD_REQUEST

        # Developer cannot apply to expired job
        res_expired = auth_dev_client.post("/api/applications/", {"job": expired_job.id}, format="json")
        assert res_expired.status_code == status.HTTP_400_BAD_REQUEST

        # Developer cover_letter > 2000 chars -> 400
        res_long_cl = auth_dev_client.post(
            "/api/applications/",
            {"job": open_job.id, "cover_letter": "x" * 2001},
            format="json",
        )
        assert res_long_cl.status_code == status.HTTP_400_BAD_REQUEST
        assert "cover_letter" in res_long_cl.data

    def test_withdraw_poke_and_delete_application_rules(
        self, auth_dev_client, developer_user, company_user, mailoutbox
    ):
        from accounts.models import ActivityLog
        from applications.models import Application
        from jobs.models import Job

        job1 = Job.objects.create(
            company=company_user, title="Job 1", description="Desc", requirements="Req", location="Remote"
        )
        job2 = Job.objects.create(
            company=company_user, title="Job 2", description="Desc", requirements="Req", location="Remote"
        )
        job3 = Job.objects.create(
            company=company_user, title="Job 3", description="Desc", requirements="Req", location="Remote"
        )
        job4 = Job.objects.create(
            company=company_user, title="Job 4", description="Desc", requirements="Req", location="Remote"
        )

        app_pending = Application.objects.create(developer=developer_user, job=job1, status="pending")
        app_reviewing = Application.objects.create(developer=developer_user, job=job2, status="reviewing")
        app_shortlisted = Application.objects.create(developer=developer_user, job=job3, status="shortlisted")
        app_accepted = Application.objects.create(developer=developer_user, job=job4, status="accepted")

        # Poke: pending succeeds, reviewing/shortlisted fail
        res_poke_ok = auth_dev_client.post(f"/api/applications/{app_pending.id}/poke/")
        assert res_poke_ok.status_code == status.HTTP_200_OK
        assert ActivityLog.objects.filter(user=company_user, action="application_poked").exists()
        assert ActivityLog.objects.filter(user=developer_user, action="application_poked_self").exists()

        res_poke_rev = auth_dev_client.post(f"/api/applications/{app_reviewing.id}/poke/")
        assert res_poke_rev.status_code == status.HTTP_400_BAD_REQUEST

        # Withdraw: reason > 500 chars -> 400
        res_long_reason = auth_dev_client.post(
            f"/api/applications/{app_reviewing.id}/withdraw/",
            {"reason": "r" * 501},
            format="json",
        )
        assert res_long_reason.status_code == status.HTTP_400_BAD_REQUEST

        # Withdraw: reviewing succeeds and deletes from DB
        res_withdraw_rev = auth_dev_client.post(
            f"/api/applications/{app_reviewing.id}/withdraw/",
            {"reason": "Accepted another offer"},
            format="json",
        )
        assert res_withdraw_rev.status_code == status.HTTP_200_OK
        assert not Application.objects.filter(pk=app_reviewing.id).exists()
        assert ActivityLog.objects.filter(user=company_user, action="application_withdrawn").exists()
        assert ActivityLog.objects.filter(user=developer_user, action="application_withdrawn_self").exists()
        assert any(
            developer_user.email in msg.to and "Job 2" in msg.subject
            for msg in mailoutbox
        )

        # Withdraw: shortlisted and accepted fail -> 400
        assert auth_dev_client.post(f"/api/applications/{app_shortlisted.id}/withdraw/", {}, format="json").status_code == status.HTTP_400_BAD_REQUEST
        assert auth_dev_client.post(f"/api/applications/{app_accepted.id}/withdraw/", {}, format="json").status_code == status.HTTP_400_BAD_REQUEST

        # Delete: shortlisted fails -> 400, pending succeeds -> 204
        assert auth_dev_client.delete(f"/api/applications/{app_shortlisted.id}/").status_code == status.HTTP_400_BAD_REQUEST
        assert auth_dev_client.delete(f"/api/applications/{app_pending.id}/").status_code == status.HTTP_204_NO_CONTENT
        assert not Application.objects.filter(pk=app_pending.id).exists()

    def test_application_uuid4_public_id_security(
        self, auth_dev_client, auth_company_client, sample_job, django_user_model
    ):
        import uuid
        from rest_framework.test import APIClient

        res = auth_dev_client.post(
            "/api/applications/",
            {
                "job": sample_job.id,
                "cover_letter": "Excited to apply",
                "public_id": "00000000-0000-4000-8000-000000000000",
            },
            format="json",
        )
        assert res.status_code == status.HTTP_201_CREATED
        assert res.data["public_id"] != "00000000-0000-4000-8000-000000000000"
        parsed = uuid.UUID(res.data["public_id"])
        assert parsed.version == 4

        pub_id = res.data["public_id"]
        # Company owner and applicant can retrieve via UUIDv4 public_id
        assert auth_company_client.get(f"/api/applications/{pub_id}/").status_code == status.HTTP_200_OK
        assert auth_dev_client.get(f"/api/applications/{pub_id}/").status_code == status.HTTP_200_OK

        # Unrelated user cannot access via public_id -> 404
        other_dev = django_user_model.objects.create_user(
            username="other_dev_uuid",
            email="other_dev_uuid@test.com",
            password="Password123!",
            role="developer",
        )
        other_client = APIClient()
        other_client.force_authenticate(user=other_dev)
        assert other_client.get(f"/api/applications/{pub_id}/").status_code == status.HTTP_404_NOT_FOUND

        # Invalid lookup -> 404
        assert auth_company_client.get("/api/applications/not-a-uuid/").status_code == status.HTTP_404_NOT_FOUND

        # Company cannot overwrite public_id via PATCH
        patch_res = auth_company_client.patch(
            f"/api/applications/{pub_id}/",
            {"public_id": "11111111-1111-4111-8111-111111111111"},
            format="json",
        )
        assert patch_res.status_code == status.HTTP_200_OK
        assert patch_res.data["public_id"] == pub_id

