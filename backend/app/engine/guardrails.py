"""Stage 1: Deterministic Clinical Contraindication & Biomarker Guardrails."""

from dataclasses import dataclass, field
from app.schemas.domain import AsanaItem, BiomarkerFlag, BiomarkerInput, ExperienceLevel


ALLOWED_DIFFICULTIES: dict[ExperienceLevel, set[str]] = {
    "beginner": {"beginner"},
    "intermediate": {"beginner", "intermediate"},
    "advanced": {"beginner", "intermediate", "advanced"},
}


@dataclass
class GuardrailResult:
    safe_asanas: list[AsanaItem]
    excluded_asanas: list[tuple[AsanaItem, str]]
    biomarker_flags: list[BiomarkerFlag]
    active_contraindications: list[str]
    excluded_tags: set[str] = field(default_factory=set)
    priority_tags: set[str] = field(default_factory=set)
    guardrail_summary: list[str] = field(default_factory=list)
    extra_safety_notes: dict[str, str] = field(default_factory=dict)


def evaluate_biomarkers(biomarkers: BiomarkerInput) -> tuple[list[BiomarkerFlag], set[str], set[str], set[str], list[str]]:
    """Inspect biomarkers and return status badges, contraindications, excluded/priority tags, and human-readable rules."""
    flags: list[BiomarkerFlag] = []
    contraindications: set[str] = {c.strip().lower() for c in biomarkers.conditions if c.strip()}
    excluded_tags: set[str] = set()
    priority_tags: set[str] = set()
    summary: list[str] = []

    # 1. Blood Pressure Guardrail
    if biomarkers.systolic_bp is not None or biomarkers.diastolic_bp is not None:
        sys_val = biomarkers.systolic_bp or 120
        dia_val = biomarkers.diastolic_bp or 80
        bp_str = f"{sys_val}/{dia_val} mmHg"
        if sys_val > 135 or dia_val > 88:
            flags.append(
                BiomarkerFlag(
                    metric="Blood Pressure",
                    value=bp_str,
                    status="elevated",
                    clinical_note="Systolic > 135 or Diastolic > 88 mmHg: inversions, vigorous heating, and breath retention excluded.",
                )
            )
            contraindications.add("high_bp")
            excluded_tags.update({"inversion", "breath_retention", "vigorous_flow"})
            priority_tags.update({"grounding", "cooling", "parasympathetic_activating"})
            summary.append(
                "Elevated BP Guardrail: Excluded full inversions (Sirsasana, Sarvangasana), vigorous flows, and Kumbhaka; prioritized grounding postures & Anulom Vilom."
            )
        elif sys_val >= 121 or dia_val >= 81:
            flags.append(
                BiomarkerFlag(
                    metric="Blood Pressure",
                    value=bp_str,
                    status="borderline",
                    clinical_note="Borderline elevated BP: avoid strenuous breath-holding and keep head-below-heart poses gentle.",
                )
            )
            excluded_tags.add("breath_retention")
            priority_tags.add("parasympathetic_activating")
        else:
            flags.append(
                BiomarkerFlag(
                    metric="Blood Pressure",
                    value=bp_str,
                    status="optimal",
                    clinical_note="Normotensive range.",
                )
            )

    # 2. HRV & Cortisol & Resting Heart Rate (Autonomic Balance)
    sympathetic_overdrive = False
    if biomarkers.hrv_ms is not None:
        if biomarkers.hrv_ms < 35:
            sympathetic_overdrive = True
            flags.append(
                BiomarkerFlag(
                    metric="HRV (RMSSD)",
                    value=f"{biomarkers.hrv_ms:.0f} ms",
                    status="low",
                    clinical_note="Low HRV suggests elevated sympathetic tone; favoring restorative vagal-toning practices.",
                )
            )
        elif biomarkers.hrv_ms < 50:
            flags.append(
                BiomarkerFlag(
                    metric="HRV (RMSSD)",
                    value=f"{biomarkers.hrv_ms:.0f} ms",
                    status="borderline",
                    clinical_note="Moderate HRV; balance active movement with extended exhalations.",
                )
            )
        else:
            flags.append(
                BiomarkerFlag(
                    metric="HRV (RMSSD)",
                    value=f"{biomarkers.hrv_ms:.0f} ms",
                    status="optimal",
                    clinical_note="Healthy autonomic adaptability.",
                )
            )

    if biomarkers.cortisol_ug_dl is not None:
        if biomarkers.cortisol_ug_dl > 22.0:
            sympathetic_overdrive = True
            flags.append(
                BiomarkerFlag(
                    metric="Cortisol (AM)",
                    value=f"{biomarkers.cortisol_ug_dl:.1f} µg/dL",
                    status="elevated",
                    clinical_note="Elevated cortisol: suppressing high-intensity flows and prioritizing parasympathetic restoration.",
                )
            )
        else:
            flags.append(
                BiomarkerFlag(
                    metric="Cortisol (AM)",
                    value=f"{biomarkers.cortisol_ug_dl:.1f} µg/dL",
                    status="optimal",
                    clinical_note="Within normal morning reference range.",
                )
            )

    if biomarkers.resting_hr is not None:
        if biomarkers.resting_hr > 85:
            sympathetic_overdrive = True
            flags.append(
                BiomarkerFlag(
                    metric="Resting Heart Rate",
                    value=f"{biomarkers.resting_hr} bpm",
                    status="elevated",
                    clinical_note="Elevated resting HR: prioritizing cooling, non-competitive pacing.",
                )
            )
            priority_tags.add("cooling")
        elif biomarkers.resting_hr > 75:
            flags.append(
                BiomarkerFlag(
                    metric="Resting Heart Rate",
                    value=f"{biomarkers.resting_hr} bpm",
                    status="borderline",
                    clinical_note="Slightly elevated RHR; include calming breathwork.",
                )
            )
        else:
            flags.append(
                BiomarkerFlag(
                    metric="Resting Heart Rate",
                    value=f"{biomarkers.resting_hr} bpm",
                    status="optimal",
                    clinical_note="Healthy resting heart rate.",
                )
            )

    if sympathetic_overdrive:
        contraindications.add("low_hrv_high_cortisol")
        excluded_tags.update({"vigorous_flow", "breath_retention"})
        priority_tags.update({"parasympathetic_activating", "gentle_restorative", "grounding"})
        summary.append(
            "Autonomic Recovery Guardrail: Low HRV / high stress markers detected — suppressed vigorous flows and emphasized Viparita Karani, Balasana, and Nadi Shodhana."
        )

    # 3. Glucose / HbA1c (Metabolic / Kapha)
    metabolic_flag = False
    if biomarkers.fasting_glucose is not None:
        if biomarkers.fasting_glucose >= 126:
            metabolic_flag = True
            flags.append(
                BiomarkerFlag(
                    metric="Fasting Glucose",
                    value=f"{biomarkers.fasting_glucose:.0f} mg/dL",
                    status="elevated",
                    clinical_note="Elevated glycemic marker: emphasizing twists and core engagement to stimulate Agni.",
                )
            )
        elif biomarkers.fasting_glucose >= 100:
            metabolic_flag = True
            flags.append(
                BiomarkerFlag(
                    metric="Fasting Glucose",
                    value=f"{biomarkers.fasting_glucose:.0f} mg/dL",
                    status="borderline",
                    clinical_note="Borderline fasting glucose: favoring gentle twists and large-muscle postures.",
                )
            )
        else:
            flags.append(
                BiomarkerFlag(
                    metric="Fasting Glucose",
                    value=f"{biomarkers.fasting_glucose:.0f} mg/dL",
                    status="optimal",
                    clinical_note="Normal fasting glycemic range.",
                )
            )

    if biomarkers.hba1c is not None:
        if biomarkers.hba1c >= 6.5:
            metabolic_flag = True
            flags.append(
                BiomarkerFlag(
                    metric="HbA1c",
                    value=f"{biomarkers.hba1c:.1f}%",
                    status="elevated",
                    clinical_note="Elevated HbA1c: prioritizing metabolic twists and safe muscular engagement.",
                )
            )
        elif biomarkers.hba1c >= 5.7:
            metabolic_flag = True
            flags.append(
                BiomarkerFlag(
                    metric="HbA1c",
                    value=f"{biomarkers.hba1c:.1f}%",
                    status="borderline",
                    clinical_note="Prediabetic range: supporting Kapha-pacifying metabolic postures.",
                )
            )
        else:
            flags.append(
                BiomarkerFlag(
                    metric="HbA1c",
                    value=f"{biomarkers.hba1c:.1f}%",
                    status="optimal",
                    clinical_note="Optimal long-term glycemic control.",
                )
            )

    if metabolic_flag:
        priority_tags.update({"spinal_twist", "core_engagement", "metabolic_agni"})
        summary.append(
            "Metabolic Agni Support: Elevated glucose/HbA1c — prioritizing abdominal twists (Ardha Matsyendrasana) and safe metabolic activation."
        )

    # 4. Thyroid (TSH)
    if biomarkers.tsh is not None:
        if biomarkers.tsh < 0.4:
            contraindications.add("hyperthyroidism")
            excluded_tags.add("heating")
            priority_tags.update({"cooling", "parasympathetic_activating"})
            flags.append(
                BiomarkerFlag(
                    metric="TSH",
                    value=f"{biomarkers.tsh:.2f} mIU/L",
                    status="low",
                    clinical_note="Low TSH (hyperthyroid signal): avoiding strong throat heat and forceful breathwork.",
                )
            )
            summary.append(
                "Thyroid (Low TSH) Guardrail: Excluded strong heating/throat-stimulating practices; prioritized cooling restorative work."
            )
        elif biomarkers.tsh > 4.5:
            contraindications.add("hypothyroidism_neck_compression")
            excluded_tags.add("neck_compression")
            flags.append(
                BiomarkerFlag(
                    metric="TSH",
                    value=f"{biomarkers.tsh:.2f} mIU/L",
                    status="elevated",
                    clinical_note="Elevated TSH (hypothyroid signal): deep neck-compressing postures excluded or kept neutral.",
                )
            )
            summary.append(
                "Thyroid (Elevated TSH) Guardrail: Excluded deep cervical compression postures (Sarvangasana, Halasana)."
            )
        else:
            flags.append(
                BiomarkerFlag(
                    metric="TSH",
                    value=f"{biomarkers.tsh:.2f} mIU/L",
                    status="optimal",
                    clinical_note="Euthyroid reference range.",
                )
            )

    # 5. Vitamin D
    if biomarkers.vitamin_d is not None:
        if biomarkers.vitamin_d < 30:
            flags.append(
                BiomarkerFlag(
                    metric="Vitamin D (25-OH)",
                    value=f"{biomarkers.vitamin_d:.0f} ng/mL",
                    status="low",
                    clinical_note="Insufficient Vitamin D: gentle weight-bearing poses and morning natural light practice recommended.",
                )
            )
            summary.append(
                "Vitamin D Note: Below 30 ng/mL — gentle weight-bearing standing postures included alongside morning daylight recommendation."
            )
        else:
            flags.append(
                BiomarkerFlag(
                    metric="Vitamin D (25-OH)",
                    value=f"{biomarkers.vitamin_d:.0f} ng/mL",
                    status="optimal",
                    clinical_note="Sufficient Vitamin D status.",
                )
            )

    return flags, contraindications, excluded_tags, priority_tags, summary


def apply_clinical_guardrails(
    asanas: list[AsanaItem],
    biomarkers: BiomarkerInput,
    experience_level: ExperienceLevel,
) -> GuardrailResult:
    """Filter out any pose that violates deterministic clinical rules or experience limits."""
    flags, contraindications, excluded_tags, priority_tags, summary = evaluate_biomarkers(biomarkers)
    allowed_difficulties = ALLOWED_DIFFICULTIES[experience_level]

    safe_asanas: list[AsanaItem] = []
    excluded_asanas: list[tuple[AsanaItem, str]] = []
    extra_safety_notes: dict[str, str] = {}

    for asana in asanas:
        if asana.difficulty not in allowed_difficulties:
            excluded_asanas.append((asana, f"difficulty:{asana.difficulty}"))
            continue

        matched_contras = contraindications.intersection(asana.contraindications)
        if matched_contras:
            excluded_asanas.append((asana, f"contraindication:{','.join(sorted(matched_contras))}"))
            continue

        matched_tags = excluded_tags.intersection(asana.tags)
        if matched_tags:
            excluded_asanas.append((asana, f"excluded_tag:{','.join(sorted(matched_tags))}"))
            continue

        # Attach targeted safety note if borderline BP or TSH exists
        if "high_bp" in contraindications and asana.category == "standing":
            extra_safety_notes[asana.id] = "Keep arms at heart center or waist rather than reaching overhead if BP feels elevated."
        elif "hypothyroidism_neck_compression" in contraindications and asana.category == "backbend":
            extra_safety_notes[asana.id] = "Maintain a neutral neck without forceful chin lock or extreme backward head drop."

        safe_asanas.append(asana)

    if not summary:
        summary.append("All screened biomarkers within safe baseline; standard experience-appropriate filtering applied.")

    return GuardrailResult(
        safe_asanas=safe_asanas,
        excluded_asanas=excluded_asanas,
        biomarker_flags=flags,
        active_contraindications=sorted(contraindications),
        excluded_tags=excluded_tags,
        priority_tags=priority_tags,
        guardrail_summary=summary,
        extra_safety_notes=extra_safety_notes,
    )
