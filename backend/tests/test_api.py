from datetime import date, time, timedelta
from types import SimpleNamespace
import pymupdf
from fastapi.testclient import TestClient
from app.ai.health_assistant import answer_healthcare_query
from app.ai.report_summarizer import build_report_summary_preview, redact_sensitive_identifiers
from app.main import app
from app.models import DoctorSchedule
from app.services.appointment_service import compute_schedule_slots
from app.utils.file_storage import extract_pdf_text
from app.utils.pdf_generator import generate_prescription_pdf
from app.utils.security import create_access_token, decode_access_token, hash_password, verify_password


client = TestClient(app)


def test_health_endpoint():
    resp = client.get("/api/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"


def test_argon2_password_hashing_and_verification():
    hashed = hash_password("StrongPass@2026")
    assert hashed.startswith("$argon2")
    assert verify_password("StrongPass@2026", hashed) is True
    assert verify_password("WrongPass", hashed) is False


def test_jwt_token_roundtrip():
    token = create_access_token(subject="42", role="DOCTOR")
    payload = decode_access_token(token)
    assert payload["sub"] == "42"
    assert payload["role"] == "DOCTOR"


def test_compute_schedule_slots_excludes_booked_and_past():
    sched = DoctorSchedule(
        doctor_id=1,
        day_of_week=0,
        start_time=time(9, 0),
        end_time=time(11, 0),
        slot_duration_minutes=30,
        is_active=True,
    )
    future_date = date.today() + timedelta(days=3)
    slots = compute_schedule_slots(
        sched,
        future_date,
        booked_ranges=[(time(9, 30), time(10, 0))],
    )
    assert len(slots) == 4
    assert slots[0]["start_time"] == "09:00" and slots[0]["is_available"] is True
    assert slots[1]["start_time"] == "09:30" and slots[1]["is_available"] is False
    assert slots[2]["start_time"] == "10:00" and slots[2]["is_available"] is True

    past_slots = compute_schedule_slots(sched, date.today() - timedelta(days=1), [])
    assert past_slots == []


def test_unauthenticated_protected_routes_return_401():
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/patients/me/dashboard").status_code == 401
    assert client.get("/api/doctors/me/dashboard").status_code == 401
    assert client.get("/api/admin/dashboard").status_code == 401


def test_prescription_pdf_generation_produces_valid_pdf():
    fake_rx = SimpleNamespace(
        prescription_code="RX-TEST-001",
        consultation_date=date(2026, 12, 8),
        additional_notes="Take after meals.",
        patient=SimpleNamespace(
            full_name="Jordan Taylor",
            patient_code="PAT-2001",
            gender=SimpleNamespace(value="MALE"),
            blood_group="O+",
        ),
        doctor=SimpleNamespace(
            full_name="Dr. Elena Vance",
            doctor_code="DOC-1001",
            qualification="MD, FACC",
            specialization="Cardiology",
            department=SimpleNamespace(name="Cardiology"),
        ),
        items=[
            SimpleNamespace(
                medicine_name="Amlodipine",
                dosage="5 mg",
                frequency="Once daily",
                duration="30 days",
                instructions="Morning",
            )
        ],
    )
    pdf_stream = generate_prescription_pdf(fake_rx)
    data = pdf_stream.read()
    assert data.startswith(b"%PDF-")
    assert len(data) > 1000


def test_pymupdf_text_extraction_and_ai_guardrails(tmp_path):
    pdf_path = tmp_path / "sample_lab.pdf"
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Hemoglobin: 13.8 g/dL\nContact: patient@example.com\nPhone: +1-555-0199")
    doc.save(str(pdf_path))
    doc.close()

    extracted = extract_pdf_text(pdf_path)
    assert "Hemoglobin" in extracted

    redacted = redact_sensitive_identifiers(extracted)
    assert "patient@example.com" not in redacted
    assert "[REDACTED_EMAIL]" in redacted

    preview = build_report_summary_preview(extracted, "CBC Panel")
    assert "disclaimer" in preview

    ai_res = answer_healthcare_query("Can you diagnose my fever and prescribe an antibiotic?")
    assert ai_res["category"] == "clinical_guardrail"
    assert "cannot" in ai_res["answer"].lower()
