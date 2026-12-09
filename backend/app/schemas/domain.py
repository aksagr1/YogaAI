"""Pydantic v2 schemas for clinical guardrails, dosha scoring, auth, and prescriptions."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, EmailStr, Field


ExperienceLevel = Literal["beginner", "intermediate", "advanced"]
DoshaType = Literal["Vata", "Pitta", "Kapha"]
SessionDuration = Literal[15, 30, 45]
DietaryPreference = Literal["vegetarian", "vegan", "satvik_no_onion_garlic"]
MealSlot = Literal["breakfast", "lunch", "snack_beverage", "dinner"]


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="Practitioner", min_length=1, max_length=120)
    age: int | None = Field(default=None, ge=12, le=110)
    biological_sex: str | None = Field(default=None, max_length=32)
    experience_level: ExperienceLevel = "beginner"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(BaseModel):
    id: int
    email: str
    full_name: str
    age: int | None = None
    biological_sex: str | None = None
    experience_level: str

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class DoshaAssessmentInput(BaseModel):
    """Prakriti (baseline) & Vikriti (current state) assessment inputs."""

    # Baseline Prakriti traits (vata / pitta / kapha choices)
    body_frame: DoshaType = "Vata"
    skin_tendency: DoshaType = "Vata"
    climate_preference: DoshaType = "Vata"
    baseline_temperament: DoshaType = "Pitta"

    # Current Vikriti state (0-10 symptom intensity scales)
    anxiety_restlessness: int = Field(default=4, ge=0, le=10)
    dryness_bloating: int = Field(default=3, ge=0, le=10)
    irregular_sleep: int = Field(default=4, ge=0, le=10)

    acidity_heat_inflammation: int = Field(default=3, ge=0, le=10)
    irritability_perfectionism: int = Field(default=4, ge=0, le=10)
    loose_digestion: int = Field(default=2, ge=0, le=10)

    lethargy_heaviness: int = Field(default=3, ge=0, le=10)
    sluggish_digestion: int = Field(default=3, ge=0, le=10)
    congestion_oversleeping: int = Field(default=2, ge=0, le=10)


class DoshaScores(BaseModel):
    vata_score: float = Field(ge=0, le=100)
    pitta_score: float = Field(ge=0, le=100)
    kapha_score: float = Field(ge=0, le=100)
    dominant_prakriti: DoshaType
    current_vikriti: DoshaType
    balancing_goal: str


class BiomarkerInput(BaseModel):
    systolic_bp: int | None = Field(default=None, ge=60, le=260)
    diastolic_bp: int | None = Field(default=None, ge=35, le=160)
    resting_hr: int | None = Field(default=None, ge=30, le=200)
    hrv_ms: float | None = Field(default=None, ge=5, le=250)
    fasting_glucose: float | None = Field(default=None, ge=40, le=500)
    hba1c: float | None = Field(default=None, ge=3.0, le=18.0)
    cortisol_ug_dl: float | None = Field(default=None, ge=0.5, le=80.0)
    tsh: float | None = Field(default=None, ge=0.01, le=100.0)
    vitamin_d: float | None = Field(default=None, ge=2.0, le=180.0)
    conditions: list[str] = Field(
        default_factory=list,
        description="Self-reported flags e.g. pregnancy, knee_injury, wrist_injury, acute_lower_back_pain, cervical_spondylosis, glaucoma_or_retinal, acid_reflux_gerd",
    )


class BiomarkerFlag(BaseModel):
    metric: str
    value: str
    status: Literal["optimal", "borderline", "elevated", "low"]
    clinical_note: str


class AsanaItem(BaseModel):
    id: str
    sanskrit_name: str
    english_name: str
    category: str
    phase: Literal["warmup", "core", "cooldown", "pranayama_dhyana"]
    vata_effect: int
    pitta_effect: int
    kapha_effect: int
    difficulty: str
    intensity: str
    default_duration_sec: int
    contraindications: list[str] = Field(default_factory=list)
    tags: list[str] = Field(default_factory=list)
    breath_cues: str = ""
    modifications: str = ""
    benefits: list[str] = Field(default_factory=list)
    anatomical_notes: str = ""


class PrescriptionItem(BaseModel):
    asana_id: str
    sanskrit_name: str
    english_name: str
    phase: Literal["warmup", "core", "cooldown", "pranayama_dhyana"]
    duration_sec: int = Field(ge=20, le=600)
    breath_count_or_cue: str
    target_dosha_effect: str
    modification_note: str
    anatomical_safety_note: str


class StructuredLLMSequence(BaseModel):
    """Schema strictly enforced on Stage 3 LLM Structured Output."""

    title: str
    focus_summary: str
    warmup: list[PrescriptionItem]
    core_sequence: list[PrescriptionItem]
    pranayama_and_dhyana: list[PrescriptionItem]
    clinical_ayurvedic_rationale: str


class PrescriptionRequest(BaseModel):
    assessment: DoshaAssessmentInput
    biomarkers: BiomarkerInput
    duration_mins: SessionDuration = 30
    experience_level: ExperienceLevel = "beginner"
    focus_intention: str | None = Field(default=None, max_length=200)


class PrescriptionResponse(BaseModel):
    id: int | None = None
    created_at: datetime | None = None
    dosha_scores: DoshaScores
    biomarker_flags: list[BiomarkerFlag]
    excluded_contraindications: list[str]
    guardrail_summary: list[str]
    excluded_asana_count: int
    candidate_asana_count: int
    duration_mins: int
    title: str
    focus_summary: str
    warmup: list[PrescriptionItem]
    core_sequence: list[PrescriptionItem]
    pranayama_and_dhyana: list[PrescriptionItem]
    clinical_ayurvedic_rationale: str
    synthesis_mode: Literal["gemini", "groq", "deterministic_clinical"]
    medical_disclaimer: str


class FoodItem(BaseModel):
    id: str
    name: str
    hindi_ayurvedic_name: str
    meal_slot: MealSlot
    dietary_tags: list[str] = Field(default_factory=list)
    rasa: list[str] = Field(default_factory=list)
    virya: str
    vata_effect: int
    pitta_effect: int
    kapha_effect: int
    glycemic_impact: str
    sodium_level: str
    digestibility: str
    contraindications: list[str] = Field(default_factory=list)
    beneficial_conditions: list[str] = Field(default_factory=list)
    spices_herbs: list[str] = Field(default_factory=list)
    indian_prep_tip: str
    avoid_pairing_note: str


class FoodRecommendationItem(BaseModel):
    food_id: str
    name: str
    hindi_ayurvedic_name: str
    meal_slot: MealSlot
    virya: str
    rasa: list[str]
    target_dosha_effect: str
    why_recommended: str
    spices_herbs: list[str]
    indian_prep_tip: str
    avoid_pairing_note: str


class FoodPrescriptionRequest(BaseModel):
    assessment: DoshaAssessmentInput
    biomarkers: BiomarkerInput
    dietary_preference: DietaryPreference = "vegetarian"


class FoodPrescriptionResponse(BaseModel):
    dosha_scores: DoshaScores
    biomarker_flags: list[BiomarkerFlag]
    dietary_preference: DietaryPreference
    dietary_guardrails: list[str]
    breakfast: list[FoodRecommendationItem]
    lunch: list[FoodRecommendationItem]
    snack_beverage: list[FoodRecommendationItem]
    dinner: list[FoodRecommendationItem]
    foods_to_favor: list[str]
    foods_to_avoid: list[str]
    ayurvedic_dinacharya_tip: str
    medical_disclaimer: str


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    history: list[ChatMessage] = Field(default_factory=list)
    assessment: DoshaAssessmentInput | None = None
    biomarkers: BiomarkerInput | None = None
    active_section: str = "general"
    prescription_title: str | None = None


class ChatResponse(BaseModel):
    reply: str
    mode: Literal["gemini", "groq", "clinical_knowledge_engine"]
    suggested_followups: list[str] = Field(default_factory=list)
    safety_note: str
