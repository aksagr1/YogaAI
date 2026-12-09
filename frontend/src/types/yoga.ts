export type DoshaType = 'Vata' | 'Pitta' | 'Kapha';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';
export type SessionDuration = 15 | 30 | 45;
export type DietaryPreference = 'vegetarian' | 'vegan' | 'satvik_no_onion_garlic';
export type MealSlot = 'breakfast' | 'lunch' | 'snack_beverage' | 'dinner';

export interface DoshaAssessmentInput {
  body_frame: DoshaType;
  skin_tendency: DoshaType;
  climate_preference: DoshaType;
  baseline_temperament: DoshaType;
  anxiety_restlessness: number;
  dryness_bloating: number;
  irregular_sleep: number;
  acidity_heat_inflammation: number;
  irritability_perfectionism: number;
  loose_digestion: number;
  lethargy_heaviness: number;
  sluggish_digestion: number;
  congestion_oversleeping: number;
}

export interface BiomarkerInput {
  systolic_bp: number | null;
  diastolic_bp: number | null;
  resting_hr: number | null;
  hrv_ms: number | null;
  fasting_glucose: number | null;
  hba1c: number | null;
  cortisol_ug_dl: number | null;
  tsh: number | null;
  vitamin_d: number | null;
  conditions: string[];
}

export interface DoshaScores {
  vata_score: number;
  pitta_score: number;
  kapha_score: number;
  dominant_prakriti: DoshaType;
  current_vikriti: DoshaType;
  balancing_goal: string;
}

export interface BiomarkerFlag {
  metric: string;
  value: string;
  status: 'optimal' | 'borderline' | 'elevated' | 'low';
  clinical_note: string;
}

export interface AsanaItem {
  id: string;
  sanskrit_name: string;
  english_name: string;
  category: string;
  phase: 'warmup' | 'core' | 'cooldown' | 'pranayama_dhyana';
  vata_effect: number;
  pitta_effect: number;
  kapha_effect: number;
  difficulty: string;
  intensity: string;
  default_duration_sec: number;
  contraindications: string[];
  tags: string[];
  breath_cues: string;
  modifications: string;
  benefits: string[];
  anatomical_notes: string;
}

export interface PrescriptionItem {
  asana_id: string;
  sanskrit_name: string;
  english_name: string;
  phase: 'warmup' | 'core' | 'cooldown' | 'pranayama_dhyana';
  duration_sec: number;
  breath_count_or_cue: string;
  target_dosha_effect: string;
  modification_note: string;
  anatomical_safety_note: string;
}

export interface PrescriptionRequest {
  assessment: DoshaAssessmentInput;
  biomarkers: BiomarkerInput;
  duration_mins: SessionDuration;
  experience_level: ExperienceLevel;
  focus_intention?: string;
}

export interface PrescriptionResponse {
  id: number | null;
  created_at: string | null;
  dosha_scores: DoshaScores;
  biomarker_flags: BiomarkerFlag[];
  excluded_contraindications: string[];
  guardrail_summary: string[];
  excluded_asana_count: number;
  candidate_asana_count: number;
  duration_mins: number;
  title: string;
  focus_summary: string;
  warmup: PrescriptionItem[];
  core_sequence: PrescriptionItem[];
  pranayama_and_dhyana: PrescriptionItem[];
  clinical_ayurvedic_rationale: string;
  synthesis_mode: 'gemini' | 'groq' | 'deterministic_clinical';
  medical_disclaimer: string;
}

export interface FoodRecommendationItem {
  food_id: string;
  name: string;
  hindi_ayurvedic_name: string;
  meal_slot: MealSlot;
  virya: string;
  rasa: string[];
  target_dosha_effect: string;
  why_recommended: string;
  spices_herbs: string[];
  indian_prep_tip: string;
  avoid_pairing_note: string;
}

export interface FoodPrescriptionRequest {
  assessment: DoshaAssessmentInput;
  biomarkers: BiomarkerInput;
  dietary_preference: DietaryPreference;
}

export interface FoodPrescriptionResponse {
  dosha_scores: DoshaScores;
  biomarker_flags: BiomarkerFlag[];
  dietary_preference: DietaryPreference;
  dietary_guardrails: string[];
  breakfast: FoodRecommendationItem[];
  lunch: FoodRecommendationItem[];
  snack_beverage: FoodRecommendationItem[];
  dinner: FoodRecommendationItem[];
  foods_to_favor: string[];
  foods_to_avoid: string[];
  ayurvedic_dinacharya_tip: string;
  medical_disclaimer: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  followups?: string[];
  mode?: string;
}

export interface ChatRequest {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  assessment?: DoshaAssessmentInput;
  biomarkers?: BiomarkerInput;
  active_section: string;
  prescription_title?: string;
}

export interface ChatResponse {
  reply: string;
  mode: 'gemini' | 'groq' | 'clinical_knowledge_engine';
  suggested_followups: string[];
  safety_note: string;
}
