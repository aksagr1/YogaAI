"""API v1 endpoints: auth, asanas, PDF lab extraction, and three-stage prescriptions."""

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from slowapi import Limiter
from slowapi.util import get_remote_address
from sqlalchemy.orm import Session

from app.api.v1.deps import get_current_user, get_optional_user
from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.engine.chat_assistant import answer_wellness_doubt
from app.engine.dosha import compute_dosha_scores
from app.engine.food_prescriber import build_food_prescription, load_foods_from_seed
from app.engine.guardrails import apply_clinical_guardrails
from app.engine.synthesizer import MEDICAL_DISCLAIMER, synthesize_prescription
from app.models.entities import AsanaMaster, BiomarkerLog, DoshaProfile, Prescription, User
from app.schemas.domain import (
    AsanaItem,
    BiomarkerInput,
    ChatRequest,
    ChatResponse,
    FoodItem,
    FoodPrescriptionRequest,
    FoodPrescriptionResponse,
    PrescriptionRequest,
    PrescriptionResponse,
    TokenResponse,
    UserCreate,
    UserLogin,
    UserOut,
)
from app.services.asana_loader import load_asanas_from_seed
from app.services.lab_parser import extract_biomarkers_multimodal


router = APIRouter(prefix="/api/v1", tags=["v1"])
limiter = Limiter(key_func=get_remote_address)


@router.post("/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> TokenResponse:
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered")

    user = User(
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
        full_name=payload.full_name,
        age=payload.age,
        biological_sex=payload.biological_sex,
        experience_level=payload.experience_level,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id, {"email": user.email})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.post("/auth/login", response_model=TokenResponse)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.query(User).filter(User.email == payload.email.lower()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token(user.id, {"email": user.email})
    return TokenResponse(access_token=token, user=UserOut.model_validate(user))


@router.get("/auth/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)


@router.get("/asanas", response_model=list[AsanaItem])
def list_asanas(category: str | None = None, db: Session = Depends(get_db)) -> list[AsanaItem]:
    rows = db.query(AsanaMaster).all()
    if rows:
        items = [
            AsanaItem(
                id=r.id,
                sanskrit_name=r.sanskrit_name,
                english_name=r.english_name,
                category=r.category,
                phase=r.phase,  # type: ignore[arg-type]
                vata_effect=r.vata_effect,
                pitta_effect=r.pitta_effect,
                kapha_effect=r.kapha_effect,
                difficulty=r.difficulty,
                intensity=r.intensity,
                default_duration_sec=r.default_duration_sec,
                contraindications=r.contraindications or [],
                tags=r.tags or [],
                breath_cues=r.breath_cues,
                modifications=r.modifications,
                benefits=r.benefits or [],
                anatomical_notes=r.anatomical_notes,
            )
            for r in rows
        ]
    else:
        items = load_asanas_from_seed()

    if category:
        items = [item for item in items if item.category == category]
    return items


@router.post("/biomarkers/parse-pdf")
async def parse_lab_pdf(file: UploadFile = File(...)) -> dict[str, object]:
    filename = file.filename or ""
    allowed_exts = (".pdf", ".png", ".jpg", ".jpeg", ".webp")
    if not filename.lower().endswith(allowed_exts):
        raise HTTPException(
            status_code=400,
            detail="Please upload a PDF lab report or PNG/JPG screenshot.",
        )
    raw = await file.read()
    if len(raw) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 8 MB limit.")
    mime = file.content_type or (
        "application/pdf" if filename.lower().endswith(".pdf") else "image/jpeg"
    )
    biomarkers, matched, extraction_mode = extract_biomarkers_multimodal(raw, mime, filename)
    return {
        "biomarkers": biomarkers.model_dump(),
        "matched_fields": matched,
        "extraction_mode": extraction_mode,
    }


@router.post("/prescriptions/generate", response_model=PrescriptionResponse)
@limiter.limit("20/minute")
def generate_prescription(
    request: Request,
    payload: PrescriptionRequest,
    db: Session = Depends(get_db),
    current_user: User | None = Depends(get_optional_user),
) -> PrescriptionResponse:
    """Execute the Three-Stage Clinical Yoga Prescriber Pipeline."""
    all_asanas = load_asanas_from_seed()

    # Stage 1: Deterministic Clinical Contraindication & Biomarker Guardrails
    guardrail = apply_clinical_guardrails(
        asanas=all_asanas,
        biomarkers=payload.biomarkers,
        experience_level=payload.experience_level,
    )

    # Stage 2: Tridosha Scoring & Balancing Vector
    dosha_scores = compute_dosha_scores(payload.assessment, payload.biomarkers)

    # Stage 3: Structured AI Synthesis (or deterministic clinical fallback)
    sequence, synthesis_mode = synthesize_prescription(payload, dosha_scores, guardrail)

    saved_id = None
    created_at = None

    if current_user is not None:
        dosha_row = DoshaProfile(
            user_id=current_user.id,
            vata_score=dosha_scores.vata_score,
            pitta_score=dosha_scores.pitta_score,
            kapha_score=dosha_scores.kapha_score,
            dominant_prakriti=dosha_scores.dominant_prakriti,
            current_vikriti=dosha_scores.current_vikriti,
            questionnaire_answers=payload.assessment.model_dump(),
        )
        db.add(dosha_row)

        bio_data = payload.biomarkers.model_dump()
        bio_row = BiomarkerLog(user_id=current_user.id, **bio_data)
        db.add(bio_row)
        db.flush()

        rx_row = Prescription(
            user_id=current_user.id,
            dosha_profile_id=dosha_row.id,
            biomarker_log_id=bio_row.id,
            duration_mins=payload.duration_mins,
            sequence_json=sequence.model_dump(),
            ai_rationale=sequence.clinical_ayurvedic_rationale,
        )
        db.add(rx_row)
        db.commit()
        db.refresh(rx_row)
        saved_id = rx_row.id
        created_at = rx_row.created_at

    return PrescriptionResponse(
        id=saved_id,
        created_at=created_at,
        dosha_scores=dosha_scores,
        biomarker_flags=guardrail.biomarker_flags,
        excluded_contraindications=guardrail.active_contraindications,
        guardrail_summary=guardrail.guardrail_summary,
        excluded_asana_count=len(guardrail.excluded_asanas),
        candidate_asana_count=len(guardrail.safe_asanas),
        duration_mins=payload.duration_mins,
        title=sequence.title,
        focus_summary=sequence.focus_summary,
        warmup=sequence.warmup,
        core_sequence=sequence.core_sequence,
        pranayama_and_dhyana=sequence.pranayama_and_dhyana,
        clinical_ayurvedic_rationale=sequence.clinical_ayurvedic_rationale,
        synthesis_mode=synthesis_mode,
        medical_disclaimer=MEDICAL_DISCLAIMER,
    )


@router.get("/prescriptions/history")
def list_prescription_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict[str, object]]:
    rows = (
        db.query(Prescription)
        .filter(Prescription.user_id == current_user.id)
        .order_by(Prescription.created_at.desc())
        .limit(20)
        .all()
    )
    return [
        {
            "id": r.id,
            "duration_mins": r.duration_mins,
            "title": r.sequence_json.get("title", "Yoga Sequence"),
            "ai_rationale": r.ai_rationale,
            "created_at": r.created_at,
        }
        for r in rows
    ]


@router.get("/food/catalog", response_model=list[FoodItem])
def list_indian_foods(meal_slot: str | None = None) -> list[FoodItem]:
    items = load_foods_from_seed()
    if meal_slot:
        items = [item for item in items if item.meal_slot == meal_slot]
    return items


@router.post("/food/prescribe", response_model=FoodPrescriptionResponse)
@limiter.limit("30/minute")
def prescribe_food(
    request: Request,
    payload: FoodPrescriptionRequest,
) -> FoodPrescriptionResponse:
    """Generate Ayurvedic & clinically screened Indian diet recommendations."""
    return build_food_prescription(payload)


@router.post("/chat/ask", response_model=ChatResponse)
@limiter.limit("30/minute")
def ask_wellness_chat(
    request: Request,
    payload: ChatRequest,
) -> ChatResponse:
    """Context-aware Q&A for YogaAI & FoodAI doubts."""
    return answer_wellness_doubt(payload)


@router.post("/chat/ask-multimodal", response_model=ChatResponse)
@limiter.limit("20/minute")
async def ask_wellness_chat_multimodal(
    request: Request,
    payload_json: str = Form(...),
    file: UploadFile | None = File(default=None),
) -> ChatResponse:
    """Multimodal Q&A supporting optional meal, lab, or posture image attachments."""
    payload = ChatRequest.model_validate_json(payload_json)
    media_bytes: bytes | None = None
    media_mime: str | None = None
    if file is not None:
        raw = await file.read()
        if len(raw) > 6 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Attachment exceeds 6 MB limit.")
        media_bytes = raw
        media_mime = file.content_type or "image/jpeg"
    return answer_wellness_doubt(payload, media_bytes=media_bytes, media_mime=media_mime)


@router.get("/biomarkers/history")
def list_biomarker_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict[str, object]]:
    rows = (
        db.query(BiomarkerLog)
        .filter(BiomarkerLog.user_id == current_user.id)
        .order_by(BiomarkerLog.recorded_at.asc())
        .limit(30)
        .all()
    )
    return [
        {
            "id": r.id,
            "systolic_bp": r.systolic_bp,
            "diastolic_bp": r.diastolic_bp,
            "resting_hr": r.resting_hr,
            "hrv_ms": r.hrv_ms,
            "fasting_glucose": r.fasting_glucose,
            "hba1c": r.hba1c,
            "tsh": r.tsh,
            "vitamin_d": r.vitamin_d,
            "recorded_at": r.recorded_at,
        }
        for r in rows
    ]


@router.get("/food/catalog", response_model=list[FoodItem])
def list_indian_foods(meal_slot: str | None = None) -> list[FoodItem]:
    items = load_foods_from_seed()
    if meal_slot:
        items = [item for item in items if item.meal_slot == meal_slot]
    return items


@router.post("/food/prescribe", response_model=FoodPrescriptionResponse)
@limiter.limit("30/minute")
def prescribe_food(
    request: Request,
    payload: FoodPrescriptionRequest,
) -> FoodPrescriptionResponse:
    """Generate Ayurvedic & clinically screened Indian diet recommendations."""
    return build_food_prescription(payload)


@router.post("/chat/ask", response_model=ChatResponse)
@limiter.limit("30/minute")
def ask_wellness_chat(
    request: Request,
    payload: ChatRequest,
) -> ChatResponse:
    """Context-aware Q&A for YogaAI & FoodAI doubts."""
    return answer_wellness_doubt(payload)


@router.post("/chat/ask-multimodal", response_model=ChatResponse)
@limiter.limit("20/minute")
async def ask_wellness_chat_multimodal(
    request: Request,
    payload_json: str = Form(...),
    file: UploadFile | None = File(default=None),
) -> ChatResponse:
    """Multimodal Q&A supporting optional meal, lab, or posture image attachments."""
    payload = ChatRequest.model_validate_json(payload_json)
    media_bytes: bytes | None = None
    media_mime: str | None = None
    if file is not None:
        raw = await file.read()
        if len(raw) > 6 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Attachment exceeds 6 MB limit.")
        media_bytes = raw
        media_mime = file.content_type or "image/jpeg"
    return answer_wellness_doubt(payload, media_bytes=media_bytes, media_mime=media_mime)
