import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Flame, Mountain, Sparkles, Wind } from 'lucide-react';
import type {
  DoshaAssessmentInput,
  DoshaType,
  ExperienceLevel,
  SessionDuration,
} from '../types/yoga';

interface PrakritiWizardProps {
  assessment: DoshaAssessmentInput;
  experienceLevel: ExperienceLevel;
  durationMins: SessionDuration;
  focusIntention: string;
  onChangeAssessment: (next: DoshaAssessmentInput) => void;
  onChangeExperience: (level: ExperienceLevel) => void;
  onChangeDuration: (mins: SessionDuration) => void;
  onChangeIntention: (text: string) => void;
  onComplete: () => void;
}

const TRAIT_QUESTIONS: Array<{
  key: keyof Pick<
    DoshaAssessmentInput,
    'body_frame' | 'skin_tendency' | 'climate_preference' | 'baseline_temperament'
  >;
  label: string;
  helper: string;
  options: Array<{ dosha: DoshaType; title: string; desc: string }>;
}> = [
  {
    key: 'body_frame',
    label: '1. Natural Build & Joints',
    helper: 'What best describes your natural body frame over most of your adult life?',
    options: [
      { dosha: 'Vata', title: 'Light & Slender', desc: 'Narrow frame, prominent joints, lighter weight' },
      { dosha: 'Pitta', title: 'Medium & Athletic', desc: 'Balanced proportions, natural muscle tone' },
      { dosha: 'Kapha', title: 'Broad & Grounded', desc: 'Sturdy bone structure, strong endurance' },
    ],
  },
  {
    key: 'skin_tendency',
    label: '2. Skin & Body Temperature',
    helper: 'How does your skin and warmth usually behave without lotions or AC?',
    options: [
      { dosha: 'Vata', title: 'Cool & Dry', desc: 'Hands/feet chill easily, skin dries quickly' },
      { dosha: 'Pitta', title: 'Warm & Sensitive', desc: 'Runs warm, flushes or irritates easily' },
      { dosha: 'Kapha', title: 'Cool & Smooth', desc: 'Naturally soft, hydrated, even tone' },
    ],
  },
  {
    key: 'climate_preference',
    label: '3. Favorite Weather',
    helper: 'Which climate helps you feel your absolute best?',
    options: [
      { dosha: 'Vata', title: 'Warm & Cozy', desc: 'Loves sunshine, warmth, and calm air' },
      { dosha: 'Pitta', title: 'Cool & Breezy', desc: 'Prefers shade, crisp breezes, cool water' },
      { dosha: 'Kapha', title: 'Warm & Dry', desc: 'Thrives in dry, bright, invigorating air' },
    ],
  },
  {
    key: 'baseline_temperament',
    label: '4. Natural Mind Rhythm',
    helper: 'When rested and balanced, how does your mind naturally work?',
    options: [
      { dosha: 'Vata', title: 'Quick & Creative', desc: 'Full of ideas, adaptable, fast learner' },
      { dosha: 'Pitta', title: 'Sharp & Driven', desc: 'Focused, organized, goal-oriented' },
      { dosha: 'Kapha', title: 'Calm & Steady', desc: 'Patient, nurturing, grounded anchor' },
    ],
  },
];

const VIKRITI_GROUPS: Array<{
  dosha: DoshaType;
  title: string;
  subtitle: string;
  color: string;
  bgTint: string;
  icon: typeof Wind;
  sliders: Array<{ key: keyof DoshaAssessmentInput; label: string }>;
}> = [
  {
    dosha: 'Vata',
    title: 'Restlessness & Dryness (Vata)',
    subtitle: 'High scores call for slower, grounding holds.',
    color: '#6B8E9B',
    bgTint: 'border-[#6B8E9B]/30 bg-[#6B8E9B]/8',
    icon: Wind,
    sliders: [
      { key: 'anxiety_restlessness', label: 'Racing thoughts or anxious tension' },
      { key: 'dryness_bloating', label: 'Joint stiffness, dryness, or bloating' },
      { key: 'irregular_sleep', label: 'Light or interrupted sleep' },
    ],
  },
  {
    dosha: 'Pitta',
    title: 'Heat & Intensity (Pitta)',
    subtitle: 'High scores call for cooling, soothing flows.',
    color: '#C88A36',
    bgTint: 'border-[#C88A36]/30 bg-[#C88A36]/8',
    icon: Flame,
    sliders: [
      { key: 'acidity_heat_inflammation', label: 'Body heat, acidity, or inflammation' },
      { key: 'irritability_perfectionism', label: 'Irritability, urgency, or feeling over-driven' },
      { key: 'loose_digestion', label: 'Sharp hunger or reactive digestion' },
    ],
  },
  {
    dosha: 'Kapha',
    title: 'Heaviness & Sluggishness (Kapha)',
    subtitle: 'High scores call for energizing, chest-opening movement.',
    color: '#556B2F',
    bgTint: 'border-[#556B2F]/30 bg-[#556B2F]/8',
    icon: Mountain,
    sliders: [
      { key: 'lethargy_heaviness', label: 'Heavy limbs or low morning motivation' },
      { key: 'sluggish_digestion', label: 'Slow digestion or post-meal fatigue' },
      { key: 'congestion_oversleeping', label: 'Sinus congestion or groggy oversleeping' },
    ],
  },
];

export function PrakritiWizard({
  assessment,
  experienceLevel,
  durationMins,
  focusIntention,
  onChangeAssessment,
  onChangeExperience,
  onChangeDuration,
  onChangeIntention,
  onComplete,
}: PrakritiWizardProps) {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  const liveBalance = useMemo(() => {
    const v = Math.max(
      assessment.anxiety_restlessness + assessment.dryness_bloating + assessment.irregular_sleep,
      1
    );
    const p = Math.max(
      assessment.acidity_heat_inflammation +
        assessment.irritability_perfectionism +
        assessment.loose_digestion,
      1
    );
    const k = Math.max(
      assessment.lethargy_heaviness +
        assessment.sluggish_digestion +
        assessment.congestion_oversleeping,
      1
    );
    const total = v + p + k;
    return {
      vata: Math.round((v / total) * 100),
      pitta: Math.round((p / total) * 100),
      kapha: Math.max(0, 100 - Math.round((v / total) * 100) - Math.round((p / total) * 100)),
    };
  }, [assessment]);

  const stepLabels = ['1. Natural Baseline', '2. How You Feel Today', '3. Practice Preferences'];

  return (
    <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm backdrop-blur-sm sm:p-8 dark:border-[#243B2D] dark:bg-[#15241B]/95">
      {/* Sub-step Pills + Live Dosha Strip */}
      <div className="mb-7 flex flex-col gap-4 border-b border-[#E2E8DF] pb-5 lg:flex-row lg:items-center lg:justify-between dark:border-[#243B2D]">
        <div className="flex flex-wrap gap-2">
          {stepLabels.map((label, idx) => {
            const active = step === idx;
            const done = step > idx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx as 0 | 1 | 2)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#2D5A3C] text-white shadow-xs'
                    : done
                      ? 'bg-[#E8F0EA] text-[#2D5A3C] dark:bg-[#20382A] dark:text-[#9FD3AD]'
                      : 'bg-[#F3F6F1] text-[#607066] hover:text-[#1A261F] dark:bg-[#1C2F23] dark:text-[#98AC9F]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Live Dosha Meter */}
        <div className="flex items-center gap-3 rounded-2xl border border-[#E2E8DF] bg-[#F7F9F5] px-3.5 py-2 dark:border-[#243B2D] dark:bg-[#0F1A14]">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6D62] dark:text-[#95A99C]">
            Live State
          </span>
          <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
            <span className="text-[#567987] dark:text-[#93BAC8]">V {liveBalance.vata}%</span>
            <span className="text-[#C88A36]">P {liveBalance.pitta}%</span>
            <span className="text-[#556B2F] dark:text-[#A9C27B]">K {liveBalance.kapha}%</span>
          </div>
        </div>
      </div>

      {step === 0 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h2 className="text-3xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
              Your Natural Constitution <span className="italic text-[#2D5A3C] dark:text-[#94C9A3]">(Prakriti)</span>
            </h2>
            <p className="mt-1 text-sm text-[#55665B] dark:text-[#A4B7AA]">
              Choose the option that feels most like your lifelong baseline. No medical jargon needed.
            </p>
          </div>

          <div className="space-y-5">
            {TRAIT_QUESTIONS.map((q) => (
              <div key={q.key} className="space-y-2">
                <div>
                  <p className="text-sm font-semibold text-[#1E2E24] dark:text-[#E2ECE5]">
                    {q.label}
                  </p>
                  <p className="text-xs text-[#607066] dark:text-[#94A89B]">{q.helper}</p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {q.options.map((opt) => {
                    const active = assessment[q.key] === opt.dosha;
                    return (
                      <button
                        key={opt.dosha}
                        type="button"
                        onClick={() =>
                          onChangeAssessment({ ...assessment, [q.key]: opt.dosha })
                        }
                        className={`rounded-2xl border p-4 text-left transition ${
                          active
                            ? 'border-[#2D5A3C] bg-[#E8F0EA]/80 shadow-xs ring-1 ring-[#2D5A3C] dark:border-[#63A378] dark:bg-[#1F3A2A] dark:ring-[#63A378]'
                            : 'border-[#E2E8DF] bg-[#FBFDF9] hover:border-[#AEC2B3] dark:border-[#243B2D] dark:bg-[#101D16] dark:hover:border-[#3A5B47]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                            {opt.title}
                          </span>
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2D5A3C] dark:bg-[#0F1A14] dark:text-[#94C9A3]">
                            {opt.dosha}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#55665B] dark:text-[#A4B7AA]">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {step === 1 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h2 className="text-3xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
              How You Feel This Week <span className="italic text-[#2D5A3C] dark:text-[#94C9A3]">(Vikriti)</span>
            </h2>
            <p className="mt-1 text-sm text-[#55665B] dark:text-[#A4B7AA]">
              Slide each item from <strong>0 (not at all)</strong> to <strong>10 (very noticeable)</strong>. This shapes the energy of your poses.
            </p>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {VIKRITI_GROUPS.map((group) => {
              const Icon = group.icon;
              return (
                <div
                  key={group.dosha}
                  className={`rounded-2xl border p-4 ${group.bgTint} dark:border-[#284232]`}
                >
                  <div className="mb-3 flex items-start gap-2.5">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: group.color }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold leading-snug text-[#1A261F] dark:text-[#ECF2ED]">
                        {group.title}
                      </h3>
                      <p className="text-[11px] text-[#55665B] dark:text-[#A4B7AA]">
                        {group.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3.5">
                    {group.sliders.map((slider) => {
                      const val = assessment[slider.key] as number;
                      return (
                        <div
                          key={slider.key}
                          className="rounded-xl bg-white/80 p-3 dark:bg-[#0F1A14]/80"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#24342B] dark:text-[#DCE8DF]">
                              {slider.label}
                            </span>
                            <span
                              className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold text-white"
                              style={{ backgroundColor: group.color }}
                            >
                              {val}/10
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={10}
                            value={val}
                            onChange={(e) =>
                              onChangeAssessment({
                                ...assessment,
                                [slider.key]: Number(e.target.value),
                              })
                            }
                            style={{ accentColor: group.color }}
                            className="mt-2.5 w-full cursor-pointer"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}

      {step === 2 && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          <div>
            <h2 className="text-3xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
              Session Comfort &amp; Time Window
            </h2>
            <p className="mt-1 text-sm text-[#55665B] dark:text-[#A4B7AA]">
              We match pose difficulty and hold times to your experience and schedule.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div>
              <p className="mb-2 text-sm font-semibold text-[#233329] dark:text-[#D9E5DC]">
                Yoga Experience
              </p>
              <div className="space-y-2.5">
                {(
                  [
                    ['beginner', 'Beginner', 'Accessible poses, clear props, gentle holds'],
                    ['intermediate', 'Intermediate', 'Balanced standing flows and deeper twists'],
                    ['advanced', 'Advanced', 'Includes full classical postures if medically safe'],
                  ] as Array<[ExperienceLevel, string, string]>
                ).map(([lvl, title, desc]) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeExperience(lvl)}
                    className={`flex w-full items-center justify-between rounded-2xl border p-3.5 text-left transition ${
                      experienceLevel === lvl
                        ? 'border-[#2D5A3C] bg-[#E8F0EA] ring-1 ring-[#2D5A3C] dark:border-[#63A378] dark:bg-[#1F3A2A] dark:ring-[#63A378]'
                        : 'border-[#E2E8DF] hover:border-[#B4C7B8] dark:border-[#243B2D] dark:bg-[#101D16]'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                        {title}
                      </div>
                      <div className="text-xs text-[#55665B] dark:text-[#A4B7AA]">{desc}</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-5">
              <div>
                <p className="mb-2 text-sm font-semibold text-[#233329] dark:text-[#D9E5DC]">
                  Practice Duration
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  {([15, 30, 45] as SessionDuration[]).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => onChangeDuration(mins)}
                      className={`rounded-2xl border py-3.5 text-center transition ${
                        durationMins === mins
                          ? 'border-[#2D5A3C] bg-[#2D5A3C] text-white shadow-xs'
                          : 'border-[#E2E8DF] text-[#324339] hover:border-[#2D5A3C] dark:border-[#243B2D] dark:bg-[#101D16] dark:text-[#D2E0D6]'
                      }`}
                    >
                      <div className="text-lg font-bold">{mins}</div>
                      <div className="text-[11px] opacity-85">minutes</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-[#233329] dark:text-[#D9E5DC]">
                  Personal Intention (optional)
                </label>
                <input
                  type="text"
                  value={focusIntention}
                  onChange={(e) => onChangeIntention(e.target.value)}
                  placeholder="e.g., Unwind after work, gentle digestion support, deeper sleep..."
                  className="w-full rounded-2xl border border-[#E2E8DF] bg-[#F7F9F5] px-4 py-3 text-sm text-[#1A261F] outline-none focus:border-[#2D5A3C] dark:border-[#243B2D] dark:bg-[#0F1A14] dark:text-[#ECF2ED]"
                />
              </div>
            </div>
          </div>
        </motion.div>
      )}

      <div className="mt-8 flex items-center justify-between border-t border-[#E2E8DF] pt-5 dark:border-[#243B2D]">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep((s) => (s > 0 ? ((s - 1) as 0 | 1) : 0))}
          className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-[#4F5F55] hover:bg-[#F2F6F1] disabled:opacity-40 dark:text-[#A4B7AA] dark:hover:bg-[#223529]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        {step < 2 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s + 1) as 1 | 2)}
            className="inline-flex items-center gap-2 rounded-full bg-[#2D5A3C] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#23472F]"
          >
            Next Step
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center gap-2 rounded-full bg-[#2D5A3C] px-6 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#23472F]"
          >
            <Sparkles className="h-4 w-4" />
            Next: Health Safety Check
          </button>
        )}
      </div>
    </div>
  );
}
