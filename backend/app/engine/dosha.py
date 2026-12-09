"""Stage 2: Tridosha Scoring & Balancing Vector Engine."""

from app.schemas.domain import (
    AsanaItem,
    BiomarkerInput,
    DoshaAssessmentInput,
    DoshaScores,
    DoshaType,
)


DOSHAS: tuple[DoshaType, ...] = ("Vata", "Pitta", "Kapha")


def compute_dosha_scores(
    assessment: DoshaAssessmentInput,
    biomarkers: BiomarkerInput,
) -> DoshaScores:
    """Compute baseline Prakriti and biomarker-weighted Vikriti balance."""
    # 1. Baseline Prakriti counts
    prakriti_counts: dict[DoshaType, int] = {"Vata": 0, "Pitta": 0, "Kapha": 0}
    for trait in (
        assessment.body_frame,
        assessment.skin_tendency,
        assessment.climate_preference,
        assessment.baseline_temperament,
    ):
        prakriti_counts[trait] += 1

    dominant_prakriti: DoshaType = max(DOSHAS, key=lambda d: prakriti_counts[d])

    # 2. Vikriti symptom load (0-30 raw per dosha)
    vata_raw = float(
        assessment.anxiety_restlessness
        + assessment.dryness_bloating
        + assessment.irregular_sleep
    )
    pitta_raw = float(
        assessment.acidity_heat_inflammation
        + assessment.irritability_perfectionism
        + assessment.loose_digestion
    )
    kapha_raw = float(
        assessment.lethargy_heaviness
        + assessment.sluggish_digestion
        + assessment.congestion_oversleeping
    )

    # 3. Add biomarker deviations into the weighted Vikriti vector
    if biomarkers.hrv_ms is not None and biomarkers.hrv_ms < 40:
        vata_raw += 4.5
        pitta_raw += 2.0
    if biomarkers.cortisol_ug_dl is not None and biomarkers.cortisol_ug_dl > 22.0:
        vata_raw += 4.0
        pitta_raw += 3.0
    if biomarkers.systolic_bp is not None and biomarkers.systolic_bp > 135:
        pitta_raw += 6.0
        vata_raw += 1.5
    if biomarkers.resting_hr is not None and biomarkers.resting_hr > 82:
        pitta_raw += 4.0
    if (biomarkers.fasting_glucose is not None and biomarkers.fasting_glucose >= 100) or (
        biomarkers.hba1c is not None and biomarkers.hba1c >= 5.7
    ):
        kapha_raw += 6.5
    if biomarkers.tsh is not None:
        if biomarkers.tsh > 4.5:
            kapha_raw += 4.5
        elif biomarkers.tsh < 0.4:
            pitta_raw += 4.0
            vata_raw += 2.5

    # Ensure positive floor for clean percentage distribution
    vata_adj = max(vata_raw, 1.0)
    pitta_adj = max(pitta_raw, 1.0)
    kapha_adj = max(kapha_raw, 1.0)
    total = vata_adj + pitta_adj + kapha_adj

    vata_pct = round((vata_adj / total) * 100, 1)
    pitta_pct = round((pitta_adj / total) * 100, 1)
    kapha_pct = round(100.0 - vata_pct - pitta_pct, 1)

    scores_map: dict[DoshaType, float] = {
        "Vata": vata_pct,
        "Pitta": pitta_pct,
        "Kapha": kapha_pct,
    }
    current_vikriti: DoshaType = max(DOSHAS, key=lambda d: scores_map[d])

    goal_map: dict[DoshaType, str] = {
        "Vata": "Pacify Vata with slow, grounding, warming static postures and rhythmic exhalations.",
        "Pitta": "Pacify Pitta with cooling, non-competitive heart openers and soothing breathwork.",
        "Kapha": "Pacify Kapha with stimulating, chest-expanding postures and Agni-building movement.",
    }

    return DoshaScores(
        vata_score=vata_pct,
        pitta_score=pitta_pct,
        kapha_score=kapha_pct,
        dominant_prakriti=dominant_prakriti,
        current_vikriti=current_vikriti,
        balancing_goal=goal_map[current_vikriti],
    )


def score_asana_for_user(
    asana: AsanaItem,
    dosha_scores: DoshaScores,
    priority_tags: set[str],
) -> float:
    """Compute therapeutic affinity score for a Stage-1-safe asana."""
    # Higher Vikriti % gives stronger weight to pacifying (-1) and penalizes aggravating (+1)
    w_vata = dosha_scores.vata_score / 100.0
    w_pitta = dosha_scores.pitta_score / 100.0
    w_kapha = dosha_scores.kapha_score / 100.0

    # Negate effect because -1 = pacifying (desired -> positive score)
    dosha_affinity = (
        (-asana.vata_effect * w_vata * 10.0)
        + (-asana.pitta_effect * w_pitta * 10.0)
        + (-asana.kapha_effect * w_kapha * 10.0)
    )

    # Bonus for clinical biomarker priority tags
    tag_matches = len(priority_tags.intersection(asana.tags))
    clinical_bonus = tag_matches * 2.5

    return round(dosha_affinity + clinical_bonus, 3)


def rank_safe_asanas(
    safe_asanas: list[AsanaItem],
    dosha_scores: DoshaScores,
    priority_tags: set[str],
) -> dict[str, list[tuple[AsanaItem, float]]]:
    """Group and rank safe candidate poses by session phase."""
    by_phase: dict[str, list[tuple[AsanaItem, float]]] = {
        "warmup": [],
        "core": [],
        "cooldown": [],
        "pranayama_dhyana": [],
    }
    for asana in safe_asanas:
        score = score_asana_for_user(asana, dosha_scores, priority_tags)
        by_phase.setdefault(asana.phase, []).append((asana, score))

    for phase_list in by_phase.values():
        phase_list.sort(key=lambda item: item[1], reverse=True)

    return by_phase
