import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Coffee,
  Flame,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Utensils,
} from 'lucide-react';
import { prescribeFood } from '../lib/api';
import type {
  BiomarkerInput,
  DietaryPreference,
  DoshaAssessmentInput,
  FoodPrescriptionResponse,
  FoodRecommendationItem,
} from '../types/yoga';

interface FoodAISectionProps {
  assessment: DoshaAssessmentInput;
  biomarkers: BiomarkerInput;
  onEditHealthProfile: () => void;
}

const DIETARY_OPTIONS: Array<{ id: DietaryPreference; label: string; desc: string }> = [
  { id: 'vegetarian', label: 'Vegetarian (Indian Home)', desc: 'Includes ghee, curd & paneer' },
  { id: 'vegan', label: 'Plant-Based / Vegan', desc: 'Zero dairy; sesame & coconut bases' },
  { id: 'satvik_no_onion_garlic', label: 'Sattvic (No Onion/Garlic)', desc: 'Pure yogic Ahara kitchen style' },
];

const MEAL_SECTIONS: Array<{
  key: 'breakfast' | 'lunch' | 'snack_beverage' | 'dinner';
  title: string;
  timing: string;
  subtitle: string;
  icon: typeof Sunrise;
}> = [
  {
    key: 'breakfast',
    title: 'Morning Nourishment (Pratah)',
    timing: '7:30 – 9:00 AM',
    subtitle: 'Gentle, blood-sugar-steady start to awaken Agni without heaviness',
    icon: Sunrise,
  },
  {
    key: 'lunch',
    title: 'Midday Main Meal (Madhyahna)',
    timing: '12:00 – 1:30 PM',
    subtitle: 'Digestive fire peaks at noon—ideal for millets, dals & cooked greens',
    icon: Sun,
  },
  {
    key: 'snack_beverage',
    title: 'Afternoon Tonic & Light Snack',
    timing: '4:00 – 5:00 PM',
    subtitle: 'Herbal infusions & Sattvic bites replacing sugary chai or fried snacks',
    icon: Coffee,
  },
  {
    key: 'dinner',
    title: 'Restorative Dinner (Ratri)',
    timing: '6:30 – 8:00 PM',
    subtitle: 'Warm, light, easy-to-digest dishes 2.5 hrs before sleep',
    icon: Moon,
  },
];

function MealDishCard({ dish }: { dish: FoodRecommendationItem }) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[#E2E8DF] bg-[#FBFDF9] p-5 transition hover:border-[#C88A36]/60 dark:border-[#243B2D] dark:bg-[#101D16]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-[#E8F0EA] px-2.5 py-0.5 text-[11px] font-semibold text-[#2D5A3C] dark:bg-[#20382A] dark:text-[#9FD3AD]">
            {dish.target_dosha_effect}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#C88A36]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#9A651F] dark:text-[#E5B165]">
            <Flame className="h-3 w-3" />
            {dish.virya}
          </span>
        </div>

        <h4 className="mt-3 text-xl font-bold text-[#1A261F] dark:text-[#ECF2ED]">
          {dish.name}
        </h4>
        <p className="text-xs font-medium text-[#6B8E9B] dark:text-[#96BCC9]">
          {dish.hindi_ayurvedic_name}
        </p>

        <p className="mt-2.5 text-xs leading-relaxed text-[#46574D] dark:text-[#B8C9BD]">
          {dish.why_recommended}
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {dish.spices_herbs.map((spice) => (
            <span
              key={spice}
              className="rounded-full border border-[#E2E8DF] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#3C4D43] dark:border-[#284232] dark:bg-[#15241B] dark:text-[#C5D6C8]"
            >
              {spice}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-2 border-t border-[#E2E8DF] pt-3 text-xs dark:border-[#243B2D]">
        <div>
          <strong className="text-[#2D5A3C] dark:text-[#94C9A3]">Indian Kitchen Tip: </strong>
          <span className="text-[#4B5D52] dark:text-[#B8C9BD]">{dish.indian_prep_tip}</span>
        </div>
        <div className="flex items-start gap-1.5 text-[11px] text-[#8E5B1A] dark:text-[#DFAC62]">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Avoid Pairing:</strong> {dish.avoid_pairing_note}
          </span>
        </div>
      </div>
    </div>
  );
}

export function FoodAISection({
  assessment,
  biomarkers,
  onEditHealthProfile,
}: FoodAISectionProps) {
  const [dietaryPreference, setDietaryPreference] = useState<DietaryPreference>('vegetarian');
  const [plan, setPlan] = useState<FoodPrescriptionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPlan = useCallback(
    async (pref: DietaryPreference) => {
      setLoading(true);
      setError(null);
      try {
        const res = await prescribeFood({
          assessment,
          biomarkers,
          dietary_preference: pref,
        });
        setPlan(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to generate FoodAI plan');
      } finally {
        setLoading(false);
      }
    },
    [assessment, biomarkers]
  );

  useEffect(() => {
    void loadPlan(dietaryPreference);
  }, [dietaryPreference, loadPlan]);

  return (
    <div className="space-y-6">
      {/* FoodAI Hero & Controls */}
      <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm sm:p-8 dark:border-[#243B2D] dark:bg-[#15241B]/95">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#C88A36]/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#9A651F] dark:text-[#E5B165]">
              <Utensils className="h-3.5 w-3.5" />
              <span>FoodAI · Ayurvedic Indian Diet Studio</span>
            </div>
            <h2 className="mt-2 text-3xl font-semibold text-[#1A261F] sm:text-4xl dark:text-[#ECF2ED]">
              Pathya Ahara for Your Bodily Conditions
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-[#55665B] dark:text-[#A4B7AA]">
              Tailored everyday Indian home meals, millets, and herbal infusions matched to your current Dosha balance and clinical biomarkers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onEditHealthProfile}
              className="rounded-full border border-[#E2E8DF] px-4 py-2 text-xs font-semibold text-[#45564C] hover:bg-[#F2F6F1] dark:border-[#284232] dark:text-[#B8C9BD] dark:hover:bg-[#1E3326]"
            >
              Update Labs &amp; Dosha
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadPlan(dietaryPreference)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#2D5A3C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#23472F] disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Meal Plan
            </button>
          </div>
        </div>

        {/* Indian Dietary Style Selector */}
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {DIETARY_OPTIONS.map((opt) => {
            const active = dietaryPreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDietaryPreference(opt.id)}
                className={`rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#2D5A3C] bg-[#E8F0EA] ring-1 ring-[#2D5A3C] dark:border-[#63A378] dark:bg-[#20382A] dark:ring-[#63A378]'
                    : 'border-[#E2E8DF] bg-[#FBFDF9] hover:border-[#B6C7B9] dark:border-[#243B2D] dark:bg-[#101D16]'
                }`}
              >
                <div className="text-sm font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                  {opt.label}
                </div>
                <div className="mt-0.5 text-xs text-[#55665B] dark:text-[#A4B7AA]">
                  {opt.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-[#B84A39]/40 bg-[#B84A39]/10 px-4 py-3 text-sm text-[#9E3323] dark:text-[#F09485]">
          {error}
        </div>
      )}

      {plan && (
        <>
          {/* Clinical Diet Guardrails & Dinacharya Timing */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm lg:col-span-7 dark:border-[#243B2D] dark:bg-[#15241B]/95">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Active Dietary Guardrails ({plan.dosha_scores.current_vikriti}-Pacifying)</span>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {plan.dietary_guardrails.map((note, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2 rounded-xl bg-[#F7F9F5] px-3.5 py-2.5 text-xs text-[#314238] dark:bg-[#0F1A14] dark:text-[#C5D6C8]"
                  >
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C88A36]" />
                    <span>{note}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-[#2D5A3C]/20 bg-gradient-to-br from-[#2D5A3C] to-[#1D3E29] p-6 text-white shadow-sm lg:col-span-5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#DCEEE1]">
                <Clock className="h-4 w-4" />
                <span>Ayurvedic Eating Rhythm (Ahara Vidhi)</span>
              </div>
              <h3 className="mt-2 text-2xl font-semibold">
                Balancing {plan.dosha_scores.current_vikriti} Today
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#E3EFE6]">
                {plan.ayurvedic_dinacharya_tip}
              </p>
            </div>
          </div>

          {/* 4 Daily Indian Meal Slots */}
          <div className="space-y-6">
            {MEAL_SECTIONS.map((section) => {
              const Icon = section.icon;
              const dishes = plan[section.key];
              return (
                <div
                  key={section.key}
                  className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm dark:border-[#243B2D] dark:bg-[#15241B]/95"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8DF] pb-4 dark:border-[#243B2D]">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E8F0EA] text-[#2D5A3C] dark:bg-[#20382A] dark:text-[#9FD3AD]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                          {section.title}
                        </h3>
                        <p className="text-xs text-[#55665B] dark:text-[#A4B7AA]">
                          {section.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#F3F6F1] px-3 py-1 text-xs font-semibold text-[#4B5D52] dark:bg-[#1C2F23] dark:text-[#A4B7AA]">
                      {section.timing}
                    </span>
                  </div>

                  {dishes.length > 0 ? (
                    <div className="grid gap-4 md:grid-cols-2">
                      {dishes.map((dish) => (
                        <MealDishCard key={dish.food_id} dish={dish} />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#55665B] dark:text-[#A4B7AA]">
                      No dishes matched all active restrictions for this slot—try switching dietary preference above.
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Favor vs Avoid Apothecary Card */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-3xl border border-[#2D5A3C]/25 bg-white/95 p-6 shadow-sm dark:border-[#243B2D] dark:bg-[#15241B]/95">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
                <CheckCircle2 className="h-4 w-4" />
                <span>Pathya · Indian Staples to Favor</span>
              </div>
              <ul className="mt-4 space-y-2">
                {plan.foods_to_favor.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 rounded-xl bg-[#E8F0EA]/60 px-3.5 py-2 text-xs font-medium text-[#1E3527] dark:bg-[#1E3426] dark:text-[#D5E6DA]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2D5A3C] dark:text-[#86B894]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-3xl border border-[#C88A36]/35 bg-white/95 p-6 shadow-sm dark:border-[#3D3122] dark:bg-[#15241B]/95">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#9A651F] dark:text-[#E5B165]">
                <AlertCircle className="h-4 w-4" />
                <span>Apathya · Foods to Limit or Avoid</span>
              </div>
              <ul className="mt-4 space-y-2">
                {plan.foods_to_avoid.map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2.5 rounded-xl bg-[#C88A36]/10 px-3.5 py-2 text-xs font-medium text-[#6B4514] dark:bg-[#2B2418] dark:text-[#E8C58E]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#C88A36]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
