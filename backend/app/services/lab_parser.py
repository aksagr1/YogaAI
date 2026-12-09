"""Extract lab biomarkers from uploaded PDFs or lab photos using PyMuPDF + Multimodal Gemini."""

import re
import pymupdf

from app.schemas.domain import BiomarkerInput
from app.services.gemini_resilient import generate_gemini_content


def extract_biomarkers_from_pdf(pdf_bytes: bytes) -> tuple[BiomarkerInput, list[str]]:
    """Parse selectable text from a PDF lab report via regex."""
    doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    full_text = "\n".join(page.get_text("text") for page in doc)
    doc.close()

    extracted: dict[str, float | int] = {}
    matched_fields: list[str] = []

    bp_match = re.search(
        r"(?:blood\s*pressure|bp)\s*[:\-]?\s*(\d{2,3})\s*/\s*(\d{2,3})",
        full_text,
        re.IGNORECASE,
    )
    if bp_match:
        extracted["systolic_bp"] = int(bp_match.group(1))
        extracted["diastolic_bp"] = int(bp_match.group(2))
        matched_fields.extend(["systolic_bp", "diastolic_bp"])

    patterns: list[tuple[str, str, type[int] | type[float]]] = [
        ("resting_hr", r"(?:resting\s*heart\s*rate|rhr|pulse)\s*[:\-]?\s*(\d{2,3})", int),
        ("hrv_ms", r"(?:hrv|rmssd)\s*[:\-]?\s*(\d{1,3}(?:\.\d+)?)", float),
        ("fasting_glucose", r"(?:fasting\s*(?:blood\s*)?glucose|fbs)\s*[:\-]?\s*(\d{2,3}(?:\.\d+)?)", float),
        ("hba1c", r"(?:hba1c|a1c)\s*[:\-]?\s*(\d{1,2}(?:\.\d+)?)", float),
        ("cortisol_ug_dl", r"(?:cortisol)\s*[:\-]?\s*(\d{1,2}(?:\.\d+)?)", float),
        ("tsh", r"(?:tsh|thyroid\s*stimulating\s*hormone)\s*[:\-]?\s*(\d{1,2}(?:\.\d+)?)", float),
        ("vitamin_d", r"(?:vitamin\s*d|25-oh\s*vitamin\s*d)\s*[:\-]?\s*(\d{1,3}(?:\.\d+)?)", float),
    ]

    for field_name, pattern, caster in patterns:
        match = re.search(pattern, full_text, re.IGNORECASE)
        if match:
            try:
                extracted[field_name] = caster(match.group(1))
                matched_fields.append(field_name)
            except ValueError:
                continue

    return BiomarkerInput(**extracted), matched_fields


def extract_biomarkers_multimodal(
    file_bytes: bytes,
    mime_type: str,
    filename: str,
) -> tuple[BiomarkerInput, list[str], str]:
    """Use free-tier local PyMuPDF regex first for text PDFs, and Multimodal Gemini for images or scanned PDFs."""
    is_pdf = mime_type == "application/pdf" or filename.lower().endswith(".pdf")

    if is_pdf:
        local_bio, local_matched = extract_biomarkers_from_pdf(file_bytes)
        if local_matched:
            return local_bio, local_matched, "pymupdf_regex"

    prompt = (
        "Extract clinical lab & wearable biomarkers from this medical report document or photo. "
        "Only fill fields that are explicitly visible; leave missing fields null and conditions empty unless clearly listed."
    )
    text, used_model = generate_gemini_content(
        prompt,
        response_schema=BiomarkerInput,
        media_bytes=file_bytes,
        media_mime=mime_type,
        use_cache=False,
    )
    if text:
        try:
            parsed = BiomarkerInput.model_validate_json(text)
            matched = [
                k
                for k, v in parsed.model_dump().items()
                if k != "conditions" and v is not None
            ]
            return parsed, matched, f"gemini_multimodal:{used_model}"
        except Exception:
            pass

    return BiomarkerInput(), [], "none_matched"
