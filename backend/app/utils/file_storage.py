from pathlib import Path
import uuid
import pymupdf as fitz
from fastapi import HTTPException, UploadFile, status
from app.config import get_settings

settings = get_settings()


async def save_medical_report_pdf(file: UploadFile) -> tuple[str, str, int, str]:
    """
    Validates, saves a PDF file to protected storage, and extracts text via PyMuPDF.
    Returns (original_filename, stored_filename, file_size_bytes, extracted_text).
    """
    original_filename = Path(file.filename or "report.pdf").name
    if not original_filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files (.pdf) are allowed for medical report uploads.",
        )

    content = await file.read()
    file_size = len(content)
    if file_size == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty.")

    if file_size > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    if not content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF file content. File signature verification failed.",
        )

    stored_filename = f"{uuid.uuid4().hex}.pdf"
    dest_path = settings.upload_path / stored_filename
    dest_path.write_bytes(content)

    extracted_text = extract_pdf_text(dest_path)
    return original_filename, stored_filename, file_size, extracted_text


def extract_pdf_text(file_path: Path, max_chars: int = 100000) -> str:
    try:
        chunks = []
        with fitz.open(str(file_path)) as doc:
            for page in doc:
                text = page.get_text("text") or ""
                if text.strip():
                    chunks.append(text.strip())
                if sum(len(c) for c in chunks) >= max_chars:
                    break
        combined = "\n\n".join(chunks)
        return combined[:max_chars]
    except Exception:
        return ""


def get_report_file_path(stored_filename: str) -> Path:
    safe_name = Path(stored_filename).name
    path = settings.upload_path / safe_name
    if not path.exists() or not path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Stored report file not found.")
    return path
