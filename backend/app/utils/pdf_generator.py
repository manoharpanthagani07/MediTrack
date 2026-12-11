import html
from io import BytesIO
import pymupdf
from app.models import Prescription


def generate_prescription_pdf(prescription: Prescription) -> BytesIO:
    doctor = prescription.doctor
    patient = prescription.patient
    dept_name = doctor.department.name if doctor and doctor.department else "General"
    gender_val = patient.gender.value if patient and patient.gender else "N/A"
    blood_val = patient.blood_group or "N/A"

    rows_html = []
    for idx, item in enumerate(prescription.items, start=1):
        rows_html.append(
            f"""
            <tr>
              <td>{idx}</td>
              <td><b>{html.escape(item.medicine_name)}</b></td>
              <td>{html.escape(item.dosage)}</td>
              <td>{html.escape(item.frequency)}</td>
              <td>{html.escape(item.duration)}</td>
              <td>{html.escape(item.instructions or '-')}</td>
            </tr>
            """
        )

    notes_html = ""
    if prescription.additional_notes:
        notes_html = f"""
        <div class="notes-box">
          <div class="notes-title">Additional Doctor Notes</div>
          <p>{html.escape(prescription.additional_notes)}</p>
        </div>
        """

    doc_html = f"""
    <html>
    <head>
      <style>
        body {{ font-family: sans-serif; color: #0F172A; font-size: 10pt; line-height: 1.4; }}
        .header {{ border-bottom: 2px solid #2563EB; padding-bottom: 8px; margin-bottom: 14px; }}
        .clinic {{ font-size: 18pt; font-weight: bold; color: #1E3A8A; margin: 0; }}
        .sub {{ font-size: 9pt; color: #475569; margin-top: 2px; }}
        .meta-table {{ width: 100%; border-collapse: collapse; margin-bottom: 16px; background: #F8FAFC; }}
        .meta-table td {{ border: 1px solid #CBD5E1; padding: 6px 8px; font-size: 9.5pt; width: 50%; }}
        h3 {{ font-size: 11pt; color: #0F172A; margin: 12px 0 6px 0; }}
        .rx-table {{ width: 100%; border-collapse: collapse; }}
        .rx-table th {{ background: #EFF6FF; color: #1E3A8A; border: 1px solid #CBD5E1; padding: 6px; text-align: left; font-size: 9pt; }}
        .rx-table td {{ border: 1px solid #E2E8F0; padding: 6px; font-size: 9pt; vertical-align: top; }}
        .notes-box {{ margin-top: 14px; padding: 10px; background: #F8FAFC; border: 1px solid #CBD5E1; }}
        .notes-title {{ font-weight: bold; font-size: 9.5pt; margin-bottom: 4px; }}
        .footer {{ margin-top: 24px; font-size: 8.5pt; color: #64748B; border-top: 1px solid #E2E8F0; padding-top: 8px; }}
      </style>
    </head>
    <body>
      <div class="header">
        <div class="clinic">MediTrack Medical Center</div>
        <div class="sub">Smart Healthcare Management System &bull; Official Digital Prescription</div>
      </div>

      <table class="meta-table">
        <tr>
          <td><b>Prescription ID:</b> {html.escape(prescription.prescription_code)}</td>
          <td><b>Consultation Date:</b> {html.escape(prescription.consultation_date.isoformat())}</td>
        </tr>
        <tr>
          <td><b>Patient:</b> {html.escape(patient.full_name)} ({html.escape(patient.patient_code)})</td>
          <td><b>Doctor:</b> {html.escape(doctor.full_name)} ({html.escape(doctor.qualification)})</td>
        </tr>
        <tr>
          <td><b>Gender / Blood Group:</b> {html.escape(gender_val)} / {html.escape(blood_val)}</td>
          <td><b>Department:</b> {html.escape(dept_name)} &mdash; {html.escape(doctor.specialization)}</td>
        </tr>
      </table>

      <h3>Prescribed Medications (Rx)</h3>
      <table class="rx-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Medicine Name</th>
            <th>Dosage</th>
            <th>Frequency</th>
            <th>Duration</th>
            <th>Instructions</th>
          </tr>
        </thead>
        <tbody>
          {''.join(rows_html)}
        </tbody>
      </table>

      {notes_html}

      <div class="footer">
        Digitally issued by <b>{html.escape(doctor.full_name)}</b> ({html.escape(doctor.doctor_code)}) via MediTrack.
        Verify prescription code before dispensing.
      </div>
    </body>
    </html>
    """

    doc = pymupdf.open()
    page = doc.new_page(width=595, height=842)  # A4
    rect = pymupdf.Rect(42, 42, 553, 800)
    page.insert_htmlbox(rect, doc_html)
    pdf_bytes = doc.tobytes()
    doc.close()

    buffer = BytesIO(pdf_bytes)
    buffer.seek(0)
    return buffer
