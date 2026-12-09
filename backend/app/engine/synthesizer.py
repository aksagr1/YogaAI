"""Stage 3: Structured AI Synthesis with Deterministic Safety Whitelist Verification."""

import json
import logging
from typing import Literal

from app.core.config import get_settings
from app.engine.dosha import rank_safe_asanas
from app.engine.guardrails import GuardrailResult
from app.services.gemini_resilient import generate_gemini_content
from app.schemas.domain import (
    AsanaItem,
    DoshaScores,
    PrescriptionItem,
    PrescriptionRequest,
    StructuredLLMSequence,
)

logger = logging.getLogger(__name__)

MEDICAL_DISCLAIMER = (
    "Educational Wellness Tool: YogaAI provides Ayurvedic and lifestyle-informed movement guidance. "
    "It is not a medical diagnosis or treatment plan. Consult a licensed clinician before starting new exercise or breathwork, "
    "especially with hypertension, cardiac, endocrine, spinal, or metabolic conditions."
)


def _format_dosha_effect(asana: AsanaItem, dominant_vikriti: str) -> str:
    effects = []
    if asana.vata_effect == -1:
        effects.append("Pacifies Vata")
    if asana.pitta_effect == -1:
        effects.append("Pacifies Pitta")
    if asana.kapha_effect == -1:
        effects.append("Pacifies Kapha")
    if not effects:
        return f"Supports {dominant_vikriti} balance"
    return " · ".join(effects)


def _to_prescription_item(
    asana: AsanaItem,
    dominant_vikriti: str,
    extra_safety_notes: dict[str, str],
    duration_override: int | None = None,
) -> PrescriptionItem:
    safety_note = asana.anatomical_notes
    if asana.id in extra_safety_notes:
        safety_note = f"{extra_safety_notes[asana.id]} {safety_note}".strip()
    return PrescriptionItem(
        asana_id=asana.id,
        sanskrit_name=asana.sanskrit_name,
        english_name=asana.english_name,
        phase=asana.phase,
        duration_sec=duration_override or asana.default_duration_sec,
        breath_count_or_cue=asana.breath_cues,
        target_dosha_effect=_format_dosha_effect(asana, dominant_vikriti),
        modification_note=asana.modifications,
        anatomical_safety_note=safety_note,
    )


def _build_deterministic_sequence(
    request: PrescriptionRequest,
    dosha_scores: DoshaScores,
    guardrail: GuardrailResult,
) -> StructuredLLMSequence:
    """Fallback deterministic clinical sequence builder when no LLM key is set or LLM fails."""
    ranked = rank_safe_asanas(guardrail.safe_asanas, dosha_scores, guardrail.priority_tags)

    counts_by_duration = {
        15: {"warmup": 1, "core": 3, "cooldown": 1, "pranayama": 2},
        30: {"warmup": 2, "core": 5, "cooldown": 2, "pranayama": 3},
        45: {"warmup": 3, "core": 7, "cooldown": 3, "pranayama": 3},
    }
    counts = counts_by_duration[request.duration_mins]

    warmups = [
        _to_prescription_item(a, dosha_scores.current_vikriti, guardrail.extra_safety_notes)
        for a, _ in ranked.get("warmup", [])[: counts["warmup"]]
    ]
    core_items = [
        _to_prescription_item(a, dosha_scores.current_vikriti, guardrail.extra_safety_notes)
        for a, _ in ranked.get("core", [])[: counts["core"]]
    ]
    cooldown_items = [
        _to_prescription_item(a, dosha_scores.current_vikriti, guardrail.extra_safety_notes)
        for a, _ in ranked.get("cooldown", [])[: counts["cooldown"]]
    ]
    pranayama_items = [
        _to_prescription_item(a, dosha_scores.current_vikriti, guardrail.extra_safety_notes)
        for a, _ in ranked.get("pranayama_dhyana", [])[: counts["pranayama"]]
    ]

    # Combine core + cooldown into core_sequence cleanly in order
    combined_core = core_items + cooldown_items

    flag_notes = "; ".join(
        f"{f.metric}: {f.value} ({f.status})" for f in guardrail.biomarker_flags
    ) or "No out-of-range biomarkers reported"

    rationale = (
        f"Your current Vikriti indicates primary {dosha_scores.current_vikriti} aggravation "
        f"(Vata {dosha_scores.vata_score}% / Pitta {dosha_scores.pitta_score}% / Kapha {dosha_scores.kapha_score}%) "
        f"over a {dosha_scores.dominant_prakriti} baseline. {dosha_scores.balancing_goal} "
        f"Clinical Screening ({flag_notes}) filtered out {len(guardrail.excluded_asanas)} contraindicated or intensity-mismatched practices "
        f"before sequencing {len(warmups) + len(combined_core) + len(pranayama_items)} safe postures and breath practices."
    )
    if request.focus_intention:
        rationale += f" Intention incorporated: {request.focus_intention}."

    return StructuredLLMSequence(
        title=f"{request.duration_mins}-Min {dosha_scores.current_vikriti}-Pacifying Clinical Sequence",
        focus_summary=dosha_scores.balancing_goal,
        warmup=warmups,
        core_sequence=combined_core,
        pranayama_and_dhyana=pranayama_items,
        clinical_ayurvedic_rationale=rationale,
    )


def _enforce_whitelist(
    llm_seq: StructuredLLMSequence,
    safe_map: dict[str, AsanaItem],
    fallback: StructuredLLMSequence,
) -> StructuredLLMSequence:
    """Guarantee zero hallucinated or unsafe poses can survive Stage 3."""
    def filter_items(items: list[PrescriptionItem], default_items: list[PrescriptionItem]) -> list[PrescriptionItem]:
        valid = [item for item in items if item.asana_id in safe_map]
        return valid if valid else default_items

    return StructuredLLMSequence(
        title=llm_seq.title,
        focus_summary=llm_seq.focus_summary,
        warmup=filter_items(llm_seq.warmup, fallback.warmup),
        core_sequence=filter_items(llm_seq.core_sequence, fallback.core_sequence),
        pranayama_and_dhyana=filter_items(llm_seq.pranayama_and_dhyana, fallback.pranayama_and_dhyana),
        clinical_ayurvedic_rationale=llm_seq.clinical_ayurvedic_rationale,
    )


def _build_llm_prompt(
    request: PrescriptionRequest,
    dosha_scores: DoshaScores,
    guardrail: GuardrailResult,
) -> str:
    ranked = rank_safe_asanas(guardrail.safe_asanas, dosha_scores, guardrail.priority_tags)
    candidates = []
    for phase, items in ranked.items():
        for asana, score in items[:10]:
            candidates.append(
                {
                    "asana_id": asana.id,
                    "sanskrit_name": asana.sanskrit_name,
                    "english_name": asana.english_name,
                    "phase": phase,
                    "default_duration_sec": asana.default_duration_sec,
                    "vata_effect": asana.vata_effect,
                    "pitta_effect": asana.pitta_effect,
                    "kapha_effect": asana.kapha_effect,
                    "tags": asana.tags,
                    "breath_cues": asana.breath_cues,
                    "modifications": asana.modifications,
                    "anatomical_notes": asana.anatomical_notes,
                    "affinity_score": score,
                }
            )

    return (
        "You are an Ayurvedic & Clinical Yoga Prescriber. Build a safe, cohesive yoga sequence ONLY from the provided safe candidate pool.\n"
        "STRICT RULE: Every item's `asana_id` MUST exactly match one from `candidates`. Never invent poses.\n"
        f"Target Duration: {request.duration_mins} minutes | Experience: {request.experience_level}\n"
        f"Dosha Profile: {dosha_scores.model_dump_json()}\n"
        f"Biomarker Flags: {json.dumps([f.model_dump() for f in guardrail.biomarker_flags])}\n"
        f"Active Guardrails: {json.dumps(guardrail.guardrail_summary)}\n"
        f"Focus Intention: {request.focus_intention or 'Balanced daily restoration'}\n"
        f"Safe Candidates Pool: {json.dumps(candidates)}\n"
    )


def synthesize_prescription(
    request: PrescriptionRequest,
    dosha_scores: DoshaScores,
    guardrail: GuardrailResult,
) -> tuple[StructuredLLMSequence, Literal["gemini", "groq", "deterministic_clinical"]]:
    """Run Stage 3 synthesis using configured LLM with deterministic clinical fallback."""
    settings = get_settings()
    fallback = _build_deterministic_sequence(request, dosha_scores, guardrail)
    safe_map = {a.id: a for a in guardrail.safe_asanas}
    prompt = _build_llm_prompt(request, dosha_scores, guardrail)

    if settings.llm_provider == "gemini" and settings.gemini_api_key:
        try:
            text, used_model = generate_gemini_content(
                prompt,
                response_schema=StructuredLLMSequence,
            )
            if text:
                parsed = StructuredLLMSequence.model_validate_json(text)
                logger.info("Stage 3 synthesized using Gemini model: %s", used_model)
                return _enforce_whitelist(parsed, safe_map, fallback), "gemini"
        except Exception as exc:
            logger.warning("Gemini synthesis validation failed, using clinical fallback: %s", exc)

    if settings.llm_provider == "groq" and settings.groq_api_key:
        try:
            from groq import Groq

            client = Groq(api_key=settings.groq_api_key)
            schema_json = json.dumps(StructuredLLMSequence.model_json_schema())
            completion = client.chat.completions.create(
                model=settings.groq_model,
                messages=[
                    {
                        "role": "system",
                        "content": f"Return ONLY valid JSON conforming to this schema: {schema_json}",
                    },
                    {"role": "user", "content": prompt},
                ],
                response_format={"type": "json_object"},
                temperature=0.2,
            )
            content = completion.choices[0].message.content or ""
            parsed = StructuredLLMSequence.model_validate_json(content)
            return _enforce_whitelist(parsed, safe_map, fallback), "groq"
        except Exception as exc:
            logger.warning("Groq synthesis failed, using clinical fallback: %s", exc)

    return fallback, "deterministic_clinical"
