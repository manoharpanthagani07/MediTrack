"""
Future AI Healthcare Information Assistant module.
Provides platform usage guidance and general clinic-approved informational answers.
Explicitly prohibits diagnosing conditions or prescribing/recommending medications.
"""

DISCLAIMER = (
    "Informational Assistant Notice: This assistant provides general platform help and "
    "clinic-approved educational information only. It cannot diagnose conditions, "
    "interpret symptoms clinically, or prescribe medications. Please consult a licensed doctor."
)

CLINIC_KNOWLEDGE_BASE = [
    (
        ("book", "appointment", "schedule", "slot"),
        "To book an appointment: go to 'Find Doctors' in your Patient Portal, choose a department or specialist, open their profile, select an available date and open time slot, describe your visit reason, and submit your request. You will receive an in-app notification once the doctor confirms.",
    ),
    (
        ("cancel", "reschedule"),
        "You can cancel any PENDING or CONFIRMED appointment from 'My Appointments'. To request a schedule change, click 'Request Reschedule' on your appointment card so your doctor or clinic coordinator is notified.",
    ),
    (
        ("prescription", "medicine", "rx", "pdf", "download"),
        "Your digital prescriptions issued by your doctor appear under 'Prescriptions' in your portal. You can inspect all prescribed medicines and click 'Download PDF' to save an official copy.",
    ),
    (
        ("report", "upload", "lab", "pdf"),
        "You can upload PDF lab reports or scan summaries under 'Medical Reports'. Uploaded reports are stored securely and are only accessible to you, your treating doctors, and authorized clinic administrators.",
    ),
    (
        ("emergency", "urgent", "chest pain", "bleeding", "unconscious"),
        "If you are experiencing a medical emergency, severe chest pain, difficulty breathing, or sudden acute symptoms, please call your local emergency services or visit the nearest emergency department immediately.",
    ),
    (
        ("hours", "timing", "clinic", "open"),
        "MediTrack Clinic operates Monday through Saturday from 08:30 AM to 06:00 PM. Individual doctor consultation hours vary by department and are visible on each doctor's profile.",
    ),
    (
        ("profile", "blood", "contact", "update"),
        "You can update your phone number, address, blood group, date of birth, and emergency contact details anytime from the 'My Profile' page.",
    ),
]

CLINICAL_GUARDRAIL_KEYWORDS = (
    "diagnose",
    "what disease",
    "which medicine",
    "what medication",
    "prescribe",
    "dosage",
    "should i take",
    "antibiotic",
    "tablet for",
)


def answer_healthcare_query(question: str) -> dict:
    q_lower = question.strip().lower()

    if any(kw in q_lower for kw in CLINICAL_GUARDRAIL_KEYWORDS):
        return {
            "answer": (
                "I cannot provide medical diagnoses, recommend treatments, or suggest medications/dosages. "
                "Please book an appointment with a qualified MediTrack physician for personalized medical evaluation."
            ),
            "category": "clinical_guardrail",
            "disclaimer": DISCLAIMER,
        }

    for keywords, response in CLINIC_KNOWLEDGE_BASE:
        if any(kw in q_lower for kw in keywords):
            return {
                "answer": response,
                "category": "platform_and_clinic_info",
                "disclaimer": DISCLAIMER,
            }

    return {
        "answer": (
            "I can help you navigate MediTrack — including booking or managing appointments, "
            "uploading PDF medical reports, downloading digital prescriptions, and finding clinic departments. "
            "For any clinical questions or symptoms, please schedule a consultation with one of our doctors."
        ),
        "category": "general_help",
        "disclaimer": DISCLAIMER,
    }
