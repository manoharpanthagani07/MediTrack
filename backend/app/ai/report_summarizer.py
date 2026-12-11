"""
Future AI Medical Report Summarizer interface.
Reads PyMuPDF-extracted text, applies basic PII masking before external transmission,
and returns structured preview metadata with a mandatory non-diagnostic disclaimer.
"""

import re
from app.config import get_settings

SUMMARY_DISCLAIMER = (
    "Informational Summary Only: AI-generated summaries are not a medical diagnosis and do not "
    "replace review by your attending physician."
)


def redact_sensitive_identifiers(text: str) -> str:
    redacted = re.sub(r"[\w.+-]+@[\w-]+\.[\w.-]+", "[REDACTED_EMAIL]", text)
    redacted = re.sub(r"\b\+?\d[\d\s\-()]{7,15}\d\b", "[REDACTED_PHONE]", redacted)
    return redacted


def build_report_summary_preview(extracted_text: str | None, report_title: str) -> dict:
    settings = get_settings()
    clean_text = (extracted_text or "").strip()
    if not clean_text:
        return {
            "ai_enabled": settings.AI_ENABLED,
            "status": "NO_TEXT_EXTRACTED",
            "summary": "No machine-readable text was found in this PDF (it may be a scanned image). A doctor can still download and inspect the original PDF directly.",
            "out_of_range_indicators": [],
            "disclaimer": SUMMARY_DISCLAIMER,
        }

    sanitized = redact_sensitive_identifiers(clean_text)
    lines = [ln.strip() for ln in sanitized.splitlines() if ln.strip()]
    preview_excerpt = " ".join(lines[:6])[:600]

    # Simple deterministic highlight of lines mentioning common flag words (not clinical diagnosis)
    flagged = [
        ln for ln in lines
        if any(tok in ln.lower() for tok in ("high", "low", "abnormal", "elevated", "borderline"))
    ][:5]

    return {
        "ai_enabled": settings.AI_ENABLED,
        "status": "READY_FOR_AI_INTEGRATION" if not settings.AI_ENABLED else "SUMMARIZED",
        "report_title": report_title,
        "character_count": len(clean_text),
        "preview_excerpt": preview_excerpt,
        "flagged_lines_preview": flagged,
        "summary": (
            f"Text extraction completed ({len(clean_text)} characters). "
            "External AI summarization is currently disabled (AI_ENABLED=false); "
            "configure AI_ENABLED=true and an AI provider key in .env to enable LLM-based patient-friendly summaries."
        ),
        "disclaimer": SUMMARY_DISCLAIMER,
    }
