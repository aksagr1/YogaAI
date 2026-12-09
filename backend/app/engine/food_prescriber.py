"""FoodAI: Ayurvedic & Clinical Indian Diet Prescriber Engine."""

import json
from functools import lru_cache

from app.core.config import get_settings
from app.engine.dosha import compute_dosha_scores
from app.engine.guardrails import evaluate_biomarkers
from app.engine.synthesizer import MEDICAL_DISCLAIMER
from app.schemas.domain import (
    DietaryPreference,
    DoshaScores,
    FoodItem,
    FoodPrescriptionRequest,
    FoodPrescriptionResponse,
    FoodRecommendationItem,
)


@lru_cache
def load_foods_from_seed() -> list[FoodItem]:
    settings = get_settings()
    raw = json.loads(settings.foods_seed_path.read_text(encoding="utf-8"))
    return [FoodItem.model_validate(item) for item in raw]


def _format_dosha_food_effect(item: FoodItem, dominant_vikriti: str) -> str:
    effects = []
    if item.vata_effect == -1:
        effects.append("Pacifies Vata")
    if item.pitta_effect == -1:
        effects.append("Pacifies Pitta")
    if item.kapha_effect == -1:
        effects.append("Pacifies Kapha")
    if not effects:
        return f"Supports {dominant_vikriti} balance"
    return " · ".join(effects)


def build_food_prescription(request: FoodPrescriptionRequest) -> FoodPrescriptionResponse:
    """Apply Stage 1 clinical diet guardrails + Stage 2 Tridosha ranking over Indian home dishes."""
    all_foods = load_foods_from_seed()
    flags, base_contraindications, _, _, _ = evaluate_biomarkers(request.biomarkers)
    dosha_scores: DoshaScores = compute_dosha_scores(request.assessment, request.biomarkers)

    diet_contras = set(base_contraindications)
    beneficial_targets: set[str] = set()
    guardrails: list[str] = []
    foods_to_favor: list[str] = []
    foods_to_avoid: list[str] = []

    # 1. Clinical Condition -> Diet Guardrails & Indian Food Guidance
    if "high_bp" in diet_contras or (
        request.biomarkers.systolic_bp is not None and request.biomarkers.systolic_bp >= 130
    ):
        beneficial_targets.add("hypertension_dash")
        guardrails.append(
            "Blood Pressure Guardrail: Prioritized potassium/nitrate-rich Indian vegetables (lauki, beetroot, drumstick) and low-sodium tempering."
        )
        foods_to_favor.extend(["Lauki (Bottle Gourd)", "Beetroot & Moringa", "Coriander-Mint Chaas (low salt)", "Unsalted Makhana"])
        foods_to_avoid.extend(["Pickles (Achar) & Papad", "Excess Table Salt (limit Sendha Namak)", "Packaged Namkeen & Salted Biscuits"])

    is_high_glucose = (
        (request.biomarkers.fasting_glucose is not None and request.biomarkers.fasting_glucose >= 100)
        or (request.biomarkers.hba1c is not None and request.biomarkers.hba1c >= 5.7)
    )
    if is_high_glucose:
        diet_contras.add("high_glucose")
        beneficial_targets.add("glycemic_control")
        guardrails.append(
            "Glycemic Guardrail: Excluded sugar-dense porridges; prioritized low-GI Indian millets (Ragi, Jowar, Jau/Barley), Methi, and Karela."
        )
        foods_to_favor.extend(["Ragi, Jowar & Barley (Jau)", "Karela & Methi Seeds", "Whole Moong & Chana Dal", "Cinnamon-Fenugreek Infusion"])
        foods_to_avoid.extend(["Refined White Rice & Maida", "Sweetened Chai & Fruit Juices", "Deep-Fried Samosas / Mithai"])

    if "low_hrv_high_cortisol" in diet_contras:
        beneficial_targets.add("cortisol_nervous_calm")
        guardrails.append(
            "Stress & Recovery Diet: Emphasized warm Sattvic meals (Moong Khichdi, Tulsi-Cardamom tea, Jaiphal warm tonic) while limiting stimulants."
        )
        foods_to_favor.extend(["Warm Moong Dal Khichdi", "Tulsi & Cardamom Herbal Tea", "Soaked Peeled Almonds", "Nutmeg-Haldi Night Tonic"])
        foods_to_avoid.extend(["Afternoon/Evening Coffee or Strong Black Tea", "Skipped Meals & Cold Dry Snacks"])

    if request.biomarkers.tsh is not None:
        if request.biomarkers.tsh > 4.5:
            beneficial_targets.add("thyroid_support")
            guardrails.append(
                "Thyroid (Elevated TSH) Note: Included well-cooked greens with warming ginger/cumin and selenium/zinc-rich pumpkin seeds."
            )
            foods_to_favor.extend(["Well-cooked Palak with Ginger", "Pumpkin Seeds & Moong", "Bajra & Methi"])
            foods_to_avoid.extend(["Raw Cruciferous Salads (Cabbage/Broccoli raw)", "Ultra-processed Soy Isolate"])
        elif request.biomarkers.tsh < 0.4:
            beneficial_targets.add("pitta_cooling")
            guardrails.append(
                "Thyroid (Low TSH) Note: Selected cooling, calming dishes and excluded intensely heating rasam/spices."
            )
            foods_to_favor.extend(["Cooling Lauki & Turai", "Fennel & Coriander Infusions"])
            foods_to_avoid.extend(["Excess Red Chili, Garlic & Hot Spices", "Excessive Caffeine"])

    if request.biomarkers.vitamin_d is not None and request.biomarkers.vitamin_d < 30:
        beneficial_targets.add("vitamin_d_support")
        guardrails.append(
            "Vitamin D Note: Added sun-exposed mushrooms, sesame/ghee fat-soluble pairing, and fortified/A2 dairy or plant alternatives."
        )
        foods_to_favor.append("Sun-warmed Mushrooms & 1 tsp Cow Ghee")

    if "acid_reflux_gerd" in diet_contras:
        guardrails.append(
            "Acidity / GERD Guardrail: Filtered out sour kokum/tamarind-heavy dishes and pungent spices; favored alkaline gourds and fennel."
        )
        foods_to_favor.extend(["Ash Gourd / Lauki Soup", "Roasted Fennel (Saunf) Water"])
        foods_to_avoid.extend(["Sour Tamarind, Vinegar & Citrus on Empty Stomach", "Late-Night Spicy Tadka"])

    # 2. Dosha-specific baseline guidance
    if dosha_scores.current_vikriti == "Vata":
        beneficial_targets.add("vata_grounding")
        foods_to_favor.extend(["Warm Ghee-Tempered Khichdi", "Soaked Almonds & Cardamom", "Cooked Root Veggies"])
        foods_to_avoid.extend(["Iced Drinks & Cold Smoothies", "Dry Raw Salads at Dinner"])
    elif dosha_scores.current_vikriti == "Pitta":
        beneficial_targets.add("pitta_cooling")
        foods_to_favor.extend(["Lauki, Turai & Parwal", "Fresh Coriander, Mint & Fennel", "Sweet Amla & Kokum (if no reflux)"])
        foods_to_avoid.extend(["Excess Red Chili & Garam Masala", "Fermented Pickles & Vinegar"])
    else:
        beneficial_targets.add("kapha_metabolism")
        foods_to_favor.extend(["Jowar, Bajra & Barley Rotis", "Dry Ginger, Black Pepper & Turmeric", "Light Steamed Greens & Kulthi"])
        foods_to_avoid.extend(["Heavy Sweets, Paneer Cream & Fried Snacks", "Daytime Napping After Heavy Rice"])

    if not guardrails:
        guardrails.append(
            f"Balanced Ayurvedic Indian Diet: Curated warm, freshly cooked Sattvic meals tuned to calm {dosha_scores.current_vikriti}."
        )

    # Deduplicate lists while preserving order
    foods_to_favor = list(dict.fromkeys(foods_to_favor))[:8]
    foods_to_avoid = list(dict.fromkeys(foods_to_avoid))[:7]

    # 3. Filter & Score Dishes
    w_v = dosha_scores.vata_score / 100.0
    w_p = dosha_scores.pitta_score / 100.0
    w_k = dosha_scores.kapha_score / 100.0

    def filter_and_score(slot: str) -> list[FoodRecommendationItem]:
        scored: list[tuple[FoodItem, float]] = []
        for dish in all_foods:
            if dish.meal_slot != slot:
                continue
            if request.dietary_preference not in dish.dietary_tags:
                continue
            if diet_contras.intersection(dish.contraindications):
                continue

            dosha_score = (
                (-dish.vata_effect * w_v * 10.0)
                + (-dish.pitta_effect * w_p * 10.0)
                + (-dish.kapha_effect * w_k * 10.0)
            )
            cond_bonus = len(beneficial_targets.intersection(dish.beneficial_conditions)) * 3.0
            gi_bonus = 2.0 if (is_high_glucose and dish.glycemic_impact == "low") else 0.0
            scored.append((dish, dosha_score + cond_bonus + gi_bonus))

        scored.sort(key=lambda pair: pair[1], reverse=True)
        top_dishes = [d for d, _ in scored[:2]]

        results: list[FoodRecommendationItem] = []
        for dish in top_dishes:
            matched = beneficial_targets.intersection(dish.beneficial_conditions)
            reason = (
                f"Selected for {dosha_scores.current_vikriti} balance ({dish.virya})"
                + (
                    f" and supportive for {', '.join(sorted(matched)).replace('_', ' ')}."
                    if matched
                    else "."
                )
            )
            results.append(
                FoodRecommendationItem(
                    food_id=dish.id,
                    name=dish.name,
                    hindi_ayurvedic_name=dish.hindi_ayurvedic_name,
                    meal_slot=dish.meal_slot,
                    virya=dish.virya,
                    rasa=dish.rasa,
                    target_dosha_effect=_format_dosha_food_effect(dish, dosha_scores.current_vikriti),
                    why_recommended=reason,
                    spices_herbs=dish.spices_herbs,
                    indian_prep_tip=dish.indian_prep_tip,
                    avoid_pairing_note=dish.avoid_pairing_note,
                )
            )
        return results

    dinacharya_map = {
        "Vata": "Eat meals at regular times in a calm setting; sip warm jeera-ginger water and avoid icy beverages.",
        "Pitta": "Make lunch (12:00–1:30 PM) your primary meal when digestive fire peaks; favor cooling coriander/fennel water and avoid skipping meals.",
        "Kapha": "Keep breakfast light and warm, make lunch nourishing with millets and bitter greens, and finish a light soup/khichdi dinner before 7:30 PM.",
    }

    return FoodPrescriptionResponse(
        dosha_scores=dosha_scores,
        biomarker_flags=flags,
        dietary_preference=request.dietary_preference,
        dietary_guardrails=guardrails,
        breakfast=filter_and_score("breakfast"),
        lunch=filter_and_score("lunch"),
        snack_beverage=filter_and_score("snack_beverage"),
        dinner=filter_and_score("dinner"),
        foods_to_favor=foods_to_favor,
        foods_to_avoid=foods_to_avoid,
        ayurvedic_dinacharya_tip=dinacharya_map[dosha_scores.current_vikriti],
        medical_disclaimer=MEDICAL_DISCLAIMER,
    )
