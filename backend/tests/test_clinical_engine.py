"""Tests for the Three-Stage Clinical Yoga Prescriber Engine and API."""

from types import SimpleNamespace
import pytest
from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.engine.dosha import compute_dosha_scores, rank_safe_asanas
from app.engine.guardrails import apply_clinical_guardrails
from app.main import app
from app.schemas.domain import BiomarkerInput, DoshaAssessmentInput, PrescriptionRequest
from app.services.asana_loader import load_asanas_from_seed
from app.services.gemini_resilient import (
    generate_gemini_content,
    get_gemini_status,
    reset_gemini_state,
)


@pytest.fixture(autouse=True)
def _isolate_offline_tests(monkeypatch: pytest.MonkeyPatch) -> None:
    """Keep unit tests fast and deterministic without hitting external APIs."""
    reset_gemini_state()
    settings = get_settings()
    monkeypatch.setattr(settings, "gemini_api_key", "")
    monkeypatch.setattr(settings, "groq_api_key", "")


def test_seed_dataset_loads_and_validates() -> None:
    asanas = load_asanas_from_seed()
    assert len(asanas) >= 55
    ids = {a.id for a in asanas}
    assert "sirsasana" in ids
    assert "anulom_vilom" in ids
    assert "viparita_karani" in ids


def test_high_bp_excludes_inversions_and_breath_retention() -> None:
    asanas = load_asanas_from_seed()
    biomarkers = BiomarkerInput(systolic_bp=148, diastolic_bp=94)
    result = apply_clinical_guardrails(asanas, biomarkers, experience_level="advanced")

    safe_ids = {a.id for a in result.safe_asanas}
    assert "sirsasana" not in safe_ids
    assert "sarvangasana" not in safe_ids
    assert "halasana" not in safe_ids
    assert "kapalabhati" not in safe_ids
    assert "bhastrika" not in safe_ids
    assert "anulom_vilom" in safe_ids
    assert "high_bp" in result.active_contraindications


def test_low_hrv_high_cortisol_suppresses_vigorous_flows() -> None:
    asanas = load_asanas_from_seed()
    biomarkers = BiomarkerInput(hrv_ms=24.0, cortisol_ug_dl=26.5)
    result = apply_clinical_guardrails(asanas, biomarkers, experience_level="intermediate")

    safe_ids = {a.id for a in result.safe_asanas}
    assert "surya_namaskar_slow" not in safe_ids
    assert "kapalabhati" not in safe_ids
    assert "viparita_karani" in safe_ids
    assert "balasana" in safe_ids

    dosha = compute_dosha_scores(DoshaAssessmentInput(), biomarkers)
    ranked = rank_safe_asanas(result.safe_asanas, dosha, result.priority_tags)
    top_pranayama_ids = [a.id for a, _ in ranked["pranayama_dhyana"][:5]]
    assert "anulom_vilom" in top_pranayama_ids or "bhramari" in top_pranayama_ids


def test_thyroid_tsh_guardrails() -> None:
    asanas = load_asanas_from_seed()

    hypo = apply_clinical_guardrails(asanas, BiomarkerInput(tsh=6.8), "advanced")
    hypo_safe_ids = {a.id for a in hypo.safe_asanas}
    assert "sarvangasana" not in hypo_safe_ids
    assert "halasana" not in hypo_safe_ids

    hyper = apply_clinical_guardrails(asanas, BiomarkerInput(tsh=0.12), "advanced")
    hyper_safe_ids = {a.id for a in hyper.safe_asanas}
    assert "ustrasana" not in hyper_safe_ids
    assert "ujjayi_gentle" not in hyper_safe_ids


def test_elevated_glucose_boosts_metabolic_twists() -> None:
    asanas = load_asanas_from_seed()
    biomarkers = BiomarkerInput(fasting_glucose=138, hba1c=6.9)
    assessment = DoshaAssessmentInput(
        lethargy_heaviness=8,
        sluggish_digestion=8,
        congestion_oversleeping=7,
    )
    guardrail = apply_clinical_guardrails(asanas, biomarkers, "beginner")
    dosha = compute_dosha_scores(assessment, biomarkers)
    assert dosha.current_vikriti == "Kapha"

    ranked = rank_safe_asanas(guardrail.safe_asanas, dosha, guardrail.priority_tags)
    top_core_ids = [a.id for a, _ in ranked["core"][:5]]
    assert "ardha_matsyendrasana" in top_core_ids or "bharadvajasana" in top_core_ids


def test_api_prescription_generation_end_to_end() -> None:
    with TestClient(app) as client:
        health = client.get("/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"

        asanas_res = client.get("/api/v1/asanas")
        assert asanas_res.status_code == 200
        assert len(asanas_res.json()) >= 55

        req = PrescriptionRequest(
            assessment=DoshaAssessmentInput(
                acidity_heat_inflammation=8,
                irritability_perfectionism=7,
            ),
            biomarkers=BiomarkerInput(systolic_bp=142, diastolic_bp=90, hrv_ms=30),
            duration_mins=30,
            experience_level="beginner",
            focus_intention="Evening nervous system recovery",
        )
        res = client.post("/api/v1/prescriptions/generate", json=req.model_dump())
        assert res.status_code == 200
        body = res.json()
        assert body["duration_mins"] == 30
        assert len(body["warmup"]) >= 1
        assert len(body["core_sequence"]) >= 1
        assert len(body["pranayama_and_dhyana"]) >= 1
        all_ids = {
            item["asana_id"]
            for item in (body["warmup"] + body["core_sequence"] + body["pranayama_and_dhyana"])
        }
        assert "sirsasana" not in all_ids
        assert "sarvangasana" not in all_ids
        assert "kapalabhati" not in all_ids


def test_foodai_indian_diet_prescriber_glycemic_and_gerd() -> None:
    with TestClient(app) as client:
        catalog = client.get("/api/v1/food/catalog")
        assert catalog.status_code == 200
        assert len(catalog.json()) >= 25

        payload = {
            "assessment": DoshaAssessmentInput(
                lethargy_heaviness=8,
                sluggish_digestion=8,
            ).model_dump(),
            "biomarkers": BiomarkerInput(
                fasting_glucose=138,
                hba1c=6.8,
                conditions=["acid_reflux_gerd"],
            ).model_dump(),
            "dietary_preference": "vegetarian",
        }
        res = client.post("/api/v1/food/prescribe", json=payload)
        assert res.status_code == 200
        data = res.json()
        assert len(data["breakfast"]) >= 1
        assert len(data["lunch"]) >= 1
        assert len(data["snack_beverage"]) >= 1
        assert len(data["dinner"]) >= 1

        all_food_ids = {
            item["food_id"]
            for slot in ("breakfast", "lunch", "snack_beverage", "dinner")
            for item in data[slot]
        }
        # Sweet almond date porridge excluded for high glucose; sour/spicy items excluded for GERD
        assert "warm_spiced_almond_dalia" not in all_food_ids
        assert "kokum_fennel_cooler" not in all_food_ids
        assert "horsegram_kulthi_rasam" not in all_food_ids


def test_wellness_chat_endpoint_clarifies_doubts() -> None:
    with TestClient(app) as client:
        res = client.post(
            "/api/v1/chat/ask",
            json={
                "message": "Why are headstands excluded for high blood pressure?",
                "biomarkers": {"systolic_bp": 145, "diastolic_bp": 92},
                "active_section": "prescription",
            },
        )
        assert res.status_code == 200
        body = res.json()
        assert "135" in body["reply"] or "pressure" in body["reply"].lower()
        assert len(body["suggested_followups"]) >= 1

        food_res = client.post(
            "/api/v1/chat/ask",
            json={
                "message": "Can I eat curd at night?",
                "active_section": "foodai",
            },
        )
        assert food_res.status_code == 200
        assert "lunch" in food_res.json()["reply"].lower() or "chaas" in food_res.json()["reply"].lower()


def test_gemini_free_plan_cascade_and_cooldown(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify 429 on primary model cascades to lite model and puts primary in cooldown."""
    import google.genai as genai

    settings = get_settings()
    monkeypatch.setattr(settings, "gemini_api_key", "test-key")
    monkeypatch.setattr(settings, "gemini_model", "gemini-2.5-flash")
    monkeypatch.setattr(
        settings,
        "gemini_model_chain",
        "gemini-2.5-flash,gemini-2.5-flash-lite,gemini-2.0-flash",
    )

    called_models: list[str] = []

    class FakeModels:
        def generate_content(self, model: str, contents, config=None):
            called_models.append(model)
            if model == "gemini-2.5-flash":
                raise RuntimeError("429 RESOURCE_EXHAUSTED: quota exceeded")
            return SimpleNamespace(text="Safe cascaded response")

    class FakeClient:
        def __init__(self, api_key: str) -> None:
            self.models = FakeModels()

    monkeypatch.setattr(genai, "Client", FakeClient)

    text, used_model = generate_gemini_content("Test prompt for cascade")
    assert text == "Safe cascaded response"
    assert used_model == "gemini-2.5-flash-lite"
    assert called_models == ["gemini-2.5-flash", "gemini-2.5-flash-lite"]

    status = get_gemini_status()
    assert status["models"]["gemini-2.5-flash"] == "cooldown"
    assert status["models"]["gemini-2.5-flash-lite"] == "ready"

    # Cached response avoids burning extra quota
    cached_text, cached_model = generate_gemini_content("Test prompt for cascade")
    assert cached_text == "Safe cascaded response"
    assert cached_model == "gemini-2.5-flash-lite"
    assert len(called_models) == 2


def test_gemini_all_busy_gracefully_returns_none(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify 503/429 across every model falls back cleanly without crashing."""
    import google.genai as genai

    settings = get_settings()
    monkeypatch.setattr(settings, "gemini_api_key", "test-key")

    class AlwaysBusyModels:
        def generate_content(self, model: str, contents, config=None):
            raise RuntimeError("503 UNAVAILABLE: server is busy")

    class FakeClient:
        def __init__(self, api_key: str) -> None:
            self.models = AlwaysBusyModels()

    monkeypatch.setattr(genai, "Client", FakeClient)

    text, used_model = generate_gemini_content("All models busy test", use_cache=False)
    assert text is None
    assert used_model is None


