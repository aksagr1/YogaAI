"""Context-aware Clinical, Yoga & Ayurvedic Diet Chat Assistant."""

import logging
import re
from typing import Literal

from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.engine.dosha import compute_dosha_scores
from app.engine.food_prescriber import load_foods_from_seed
from app.engine.guardrails import evaluate_biomarkers
from app.engine.synthesizer import MEDICAL_DISCLAIMER
from app.schemas.domain import (
    BiomarkerInput,
    ChatRequest,
    ChatResponse,
    DoshaAssessmentInput,
)
from app.services.asana_loader import load_asanas_from_seed
from app.services.gemini_resilient import generate_gemini_content

logger = logging.getLogger(__name__)


class _LLMChatReply(BaseModel):
    reply: str
    suggested_followups: list[str] = Field(default_factory=list, max_length=3)


def _build_user_context(request: ChatRequest) -> tuple[str, list[str], str]:
    assessment = request.assessment or DoshaAssessmentInput()
    biomarkers = request.biomarkers or BiomarkerInput()
    dosha = compute_dosha_scores(assessment, biomarkers)
    flags, contras, _, _, summary = evaluate_biomarkers(biomarkers)

    flag_text = (
        "; ".join(f"{f.metric}: {f.value} ({f.status})" for f in flags)
        if flags
        else "No numerical labs entered"
    )
    contra_text = ", ".join(sorted(contras)) if contras else "None reported"
    context = (
        f"Active UI Section: {request.active_section}\n"
        f"Current Prescription: {request.prescription_title or 'Not generated yet'}\n"
        f"Dosha Balance: Vata {dosha.vata_score}%, Pitta {dosha.pitta_score}%, Kapha {dosha.kapha_score}% | "
        f"Baseline Prakriti: {dosha.dominant_prakriti} | Primary Imbalance (Vikriti): {dosha.current_vikriti}\n"
        f"Balancing Goal: {dosha.balancing_goal}\n"
        f"Biomarker Screening: {flag_text}\n"
        f"Active Safety Guardrails/Contraindications: {contra_text}\n"
        f"Guardrail Rules Triggered: {' | '.join(summary)}"
    )
    return context, summary, dosha.current_vikriti


def _tokenize(text: str) -> set[str]:
    stop = {
        "what", "when", "where", "which", "would", "could", "should", "about",
        "with", "from", "have", "that", "this", "they", "there", "their", "your",
        "yoga", "food", "help", "good", "best", "make", "take", "does", "much",
    }
    return {
        w
        for w in re.findall(r"[a-z]{4,}", text.lower())
        if w not in stop
    }


def _deterministic_answer(
    request: ChatRequest,
    summary: list[str],
    dominant_vikriti: str,
) -> tuple[str, list[str]]:
    """Rich local fallback when external LLMs are unavailable or offline."""
    q = request.message.lower()
    q_tokens = _tokenize(q)
    assessment = request.assessment or DoshaAssessmentInput()
    biomarkers = request.biomarkers or BiomarkerInput()
    dosha = compute_dosha_scores(assessment, biomarkers)
    flags, contras, _, _, _ = evaluate_biomarkers(biomarkers)

    asanas = load_asanas_from_seed()
    foods = load_foods_from_seed()

    # 1. Exact/strong match on a specific pose
    matched_asanas = [
        a
        for a in asanas
        if a.sanskrit_name.lower().split("(")[0].strip() in q
        or a.english_name.lower().split("(")[0].strip() in q
        or a.id.replace("_", " ") in q
    ]
    if matched_asanas:
        a = matched_asanas[0]
        blocked_by = sorted(contras.intersection(a.contraindications))
        safety_line = (
            f"Safety Note for your profile: Because of {', '.join(blocked_by).replace('_', ' ')}, "
            f"this posture is filtered out for safety. Safe alternative/modification: {a.modifications}"
            if blocked_by
            else f"For your current profile, this practice is permitted. Modification: {a.modifications}"
        )
        reply = (
            f"**{a.sanskrit_name} ({a.english_name})**\n"
            f"- **Breath Cue:** {a.breath_cues}\n"
            f"- **Benefits:** {', '.join(a.benefits)}\n"
            f"- **{safety_line}**\n"
            f"- **Alignment:** {a.anatomical_notes}"
        )
        return reply, [
            "What poses are safest for my profile?",
            "What breathwork helps me most today?",
        ]

    # 2. Specific Ayurvedic / Indian food rules
    if "curd" in q or "yogurt" in q or "dahi" in q:
        return (
            "In Ayurveda, fresh curd (*Dadhi*) is heavy (*Guru*) and heating, which can increase mucus/Kapha or acidity at night. "
            "Enjoy curd only at **lunchtime** when digestive fire (*Agni*) is strongest—or dilute 1 part curd with 3 parts water and roasted cumin as **Chaas (Buttermilk)** after lunch.",
            ["What should I eat for a light dinner?", "Which Indian spices aid digestion?"],
        )

    if any(k in q for k in ("chai", "tea", "coffee", "caffeine")):
        return (
            f"For your **{dosha.current_vikriti}** balance, morning mild tea or spiced herbal infusions work best—avoid strong coffee or sugary masala chai on an empty stomach or after 3 PM (especially if HRV is low or acidity/BP is high). "
            "Try **Tulsi-Coriander-Cardamom tea** or **Soaked Methi-Cinnamon infusion** as gentle Indian alternatives.",
            ["What is a healthy Indian evening snack?", "How does caffeine affect Cortisol & HRV?"],
        )

    if any(k in q for k in ("bloat", "gas", "acidity", "digestion", "agni", "constipation")):
        return (
            "To kindle balanced **Agni** (digestion) without aggravating acidity:\n"
            "- **Spices:** Cook lentils with *hing* (asafoetida), cumin (*jeera*), fennel (*saunf*), and fresh ginger.\n"
            "- **Yoga:** Gentle supine twists (*Supta Matsyendrasana*), *Pawanmuktasana*, and sitting in *Vajrasana* for 5–10 mins after meals.\n"
            "- **Habit:** Sip warm water rather than ice-cold water around meals.",
            ["Which Indian dinner is lightest on digestion?", "Show digestion-friendly yoga poses"],
        )

    # 3. Token-scored search across Indian foods
    best_food = None
    best_food_score = 0
    for f in foods:
        haystack = _tokenize(
            f"{f.name} {f.indian_prep_tip} {' '.join(f.spices_herbs)} {' '.join(f.beneficial_conditions)}"
        )
        overlap = len(q_tokens.intersection(haystack))
        if overlap > best_food_score:
            best_food_score = overlap
            best_food = f
    if best_food and best_food_score >= 2:
        reply = (
            f"**{best_food.name}** ({best_food.hindi_ayurvedic_name})\n"
            f"- **Potency (Virya):** {best_food.virya} | **Best Time:** {best_food.meal_slot.replace('_', ' ').title()}\n"
            f"- **Indian Kitchen Prep:** {best_food.indian_prep_tip}\n"
            f"- **Key Spices:** {', '.join(best_food.spices_herbs)}\n"
            f"- **Ayurvedic Pairing Note:** {best_food.avoid_pairing_note}"
        )
        return reply, [
            "What else fits my Indian meal plan?",
            "Why avoid curd or cold drinks at night?",
        ]

    # 4. Blood pressure / HRV / Glucose / Thyroid / Contraindication doubts
    if any(k in q for k in ("bp", "blood pressure", "hypertension", "inversion", "headstand", "kumbhaka")):
        return (
            "When systolic BP exceeds 135 mmHg or diastolic exceeds 88 mmHg, full inversions (*Sirsasana*, *Sarvangasana*) and forceful breath retention (*Kumbhaka*) can spike arterial pressure. "
            "YogaAI filters those out and prioritizes grounding postures, supported forward folds, and slow **Anulom Vilom** (without breath holds).",
            ["Which breathing exercises calm blood pressure?", "What Indian foods help manage BP?"],
        )

    if any(k in q for k in ("hrv", "cortisol", "stress", "sleep", "anxiety", "insomnia")):
        return (
            "Low HRV (<35 ms), poor sleep, or elevated cortisol points to sympathetic nervous system overdrive. "
            "Slow, extended-exhale breathwork (**Bhramari**, **4:6 Anulom Vilom**), **Viparita Karani (Legs-Up-the-Wall)**, and a warm light dinner (*Moong Dal Khichdi* + *Haldi-Nutmeg* night tonic) activate parasympathetic recovery.",
            ["How long should I hold Viparita Karani?", "What evening drink helps deep sleep?"],
        )

    if any(k in q for k in ("glucose", "sugar", "hba1c", "diabetes", "thyroid", "tsh")):
        return (
            "For **elevated glucose/HbA1c**, YogaAI emphasizes abdominal twists (*Ardha Matsyendrasana*) and large-muscle postures, paired in FoodAI with low-GI Indian millets (*Jowar, Ragi, Jau/Barley*), *Methi*, and *Karela*.\n"
            "For **thyroid (TSH) anomalies**, elevated TSH excludes deep neck-compressing poses while low TSH avoids intense throat heat.",
            ["Which Indian breakfast is best for blood sugar?", "Are twists safe for my lower back?"],
        )

    if any(k in q for k in ("knee", "wrist", "back", "neck", "pain", "injury", "modify", "modification")):
        return (
            "Every pose includes a **Comfort Modification** to protect sensitive joints:\n"
            "- **Knees:** Pad knees with a folded blanket and skip deep squats.\n"
            "- **Wrists:** Use forearms in plank/cat-cow or wall-supported stretches.\n"
            "- **Lower Back:** Bend knees in forward folds and support your sacrum on a folded blanket.\n"
            "- **Neck:** Keep your chin neutral without dropping the head backward.",
            ["Show me gentle restorative poses", "How do I flag joint pain in Step 2?"],
        )

    # 5. Token-scored match across all 75 poses as general yoga fallback
    best_pose = None
    best_pose_score = 0
    for a in asanas:
        haystack = _tokenize(
            f"{a.sanskrit_name} {a.english_name} {a.category} {' '.join(a.benefits)} {' '.join(a.tags)}"
        )
        overlap = len(q_tokens.intersection(haystack))
        if overlap > best_pose_score:
            best_pose_score = overlap
            best_pose = a
    if best_pose and best_pose_score >= 1:
        return (
            f"For your question, **{best_pose.sanskrit_name} ({best_pose.english_name})** is a relevant practice:\n"
            f"- **Benefits:** {', '.join(best_pose.benefits)}\n"
            f"- **Breath Cue:** {best_pose.breath_cues}\n"
            f"- **Modification:** {best_pose.modifications}",
            [
                "Is this pose safe for my blood pressure & joints?",
                "What Indian foods support this practice?",
            ],
        )

    flag_summary = ", ".join(f"{f.metric} ({f.status})" for f in flags) if flags else "none flagged"
    return (
        f"Here is how your current YogaAI & FoodAI plan is tuned for you:\n"
        f"- **Energy Focus:** Pacifying **{dominant_vikriti}** (Vata {dosha.vata_score}% · Pitta {dosha.pitta_score}% · Kapha {dosha.kapha_score}%) over a **{dosha.dominant_prakriti}** baseline.\n"
        f"- **Clinical Screening:** {flag_summary}. {summary[0] if summary else ''}\n\n"
        f"Ask me freely about **any yoga pose, breathing technique, Ayurvedic herb/spice, Indian meal, or health metric**!",
        [
            "Why were certain poses filtered out?",
            "Suggest an Indian meal plan for my Dosha",
            "How do I start a daily 15-minute yoga habit?",
        ],
    )


def answer_wellness_doubt(
    request: ChatRequest,
    media_bytes: bytes | None = None,
    media_mime: str | None = None,
) -> ChatResponse:
    """Answer any free-will yoga, Ayurveda, or food question via Gemini cascade or local clinical fallback."""
    settings = get_settings()
    context_text, summary, dominant_vikriti = _build_user_context(request)

    system_prompt = (
        "You are YogaAI & FoodAI's expert Ayurvedic Vaidya, Yoga Therapist, and Indian Nutrition Guide.\n"
        "The user can ask ANY free-will question related to yoga postures, alignment, breathwork (Pranayama), meditation, "
        "Ayurvedic philosophy, Indian home-cooked dishes, spices, herbs, meal timing, sleep, stress, or lifestyle habits.\n"
        "Guidelines:\n"
        "1. Answer the exact question directly, warmly, and thoroughly in plain, jargon-free English.\n"
        "2. Personalize relevant safety or Dosha advice using the user's profile context below—only when relevant, without forcing boilerplate if they ask a general yoga/food question.\n"
        "3. If an image or PDF is attached (e.g. an Indian meal, lab report, or yoga posture), analyze it clearly and safely.\n"
        "4. Never diagnose medical conditions or tell someone to stop prescribed medication; advise stopping any posture that causes sharp pain.\n"
        "5. Provide 2-3 short, natural follow-up questions in `suggested_followups`.\n\n"
        f"USER PROFILE CONTEXT:\n{context_text}"
    )

    mode: Literal["gemini", "groq", "clinical_knowledge_engine"] = "clinical_knowledge_engine"

    if settings.llm_provider == "gemini" and settings.gemini_api_key:
        history_str = "\n".join(f"{m.role.upper()}: {m.content}" for m in request.history[-8:])
        prompt = (
            f"{system_prompt}\n\n"
            f"CONVERSATION HISTORY:\n{history_str or 'None'}\n\n"
            f"USER QUESTION: {request.message}"
        )

        # First try structured reply (gives custom per-question follow-ups)
        structured_text, used_model = generate_gemini_content(
            prompt,
            response_schema=_LLMChatReply,
            media_bytes=media_bytes,
            media_mime=media_mime,
            use_cache=not bool(media_bytes) and not request.history,
        )
        if structured_text:
            try:
                parsed = _LLMChatReply.model_validate_json(structured_text)
                if parsed.reply.strip():
                    logger.info("Free-will chat answered via Gemini (%s)", used_model)
                    return ChatResponse(
                        reply=parsed.reply.strip(),
                        mode="gemini",
                        suggested_followups=parsed.suggested_followups[:3]
                        or [
                            "How can I adapt this to my daily routine?",
                            "What Indian foods complement this?",
                        ],
                        safety_note=MEDICAL_DISCLAIMER,
                    )
            except Exception:
                pass

        # Plain-text Gemini fallback if schema formatting varied
        plain_text, used_model = generate_gemini_content(
            prompt,
            media_bytes=media_bytes,
            media_mime=media_mime,
            use_cache=not bool(media_bytes) and not request.history,
        )
        if plain_text:
            logger.info("Free-will chat answered via plain Gemini (%s)", used_model)
            return ChatResponse(
                reply=plain_text,
                mode="gemini",
                suggested_followups=[
                    "How can I adapt this for my Dosha & labs?",
                    "What Indian dish pairs well with this?",
                ],
                safety_note=MEDICAL_DISCLAIMER,
            )

    if settings.llm_provider == "groq" and settings.groq_api_key:
        try:
            from groq import Groq

            client = Groq(api_key=settings.groq_api_key)
            messages = [{"role": "system", "content": system_prompt}]
            for m in request.history[-8:]:
                messages.append({"role": m.role, "content": m.content})
            messages.append({"role": "user", "content": request.message})
            res = client.chat.completions.create(
                model=settings.groq_model,
                messages=messages,  # type: ignore[arg-type]
                temperature=0.45,
            )
            content = res.choices[0].message.content or ""
            if content.strip():
                return ChatResponse(
                    reply=content.strip(),
                    mode="groq",
                    suggested_followups=[
                        "How can I modify this for comfort?",
                        "Which Indian meals support my profile?",
                    ],
                    safety_note=MEDICAL_DISCLAIMER,
                )
        except Exception as exc:
            logger.warning("Groq chat failed, using clinical knowledge engine: %s", exc)

    reply, followups = _deterministic_answer(request, summary, dominant_vikriti)
    return ChatResponse(
        reply=reply,
        mode=mode,
        suggested_followups=followups,
        safety_note=MEDICAL_DISCLAIMER,
    )
