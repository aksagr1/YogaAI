import { useEffect, useState } from 'react';
import { BookOpen, Leaf, MessageCircle, Moon, Sparkles, Stethoscope, Sun, Utensils, Zap } from 'lucide-react';
import { PrakritiWizard } from './components/PrakritiWizard';
import { BiomarkerHub } from './components/BiomarkerHub';
import { DoshaDashboard } from './components/DoshaDashboard';
import { SequencePlayer } from './components/SequencePlayer';
import { AsanaLibrary } from './components/AsanaLibrary';
import { FoodAISection } from './components/FoodAISection';
import { WellnessChat } from './components/WellnessChat';
import { generatePrescription } from './lib/api';
import type {
  BiomarkerInput,
  DoshaAssessmentInput,
  ExperienceLevel,
  PrescriptionResponse,
  SessionDuration,
} from './types/yoga';

type ActiveTab = 'assessment' | 'biomarkers' | 'prescription' | 'foodai' | 'library';

const INITIAL_ASSESSMENT: DoshaAssessmentInput = {
  body_frame: 'Vata',
  skin_tendency: 'Vata',
  climate_preference: 'Vata',
  baseline_temperament: 'Pitta',
  anxiety_restlessness: 6,
  dryness_bloating: 4,
  irregular_sleep: 6,
  acidity_heat_inflammation: 5,
  irritability_perfectionism: 6,
  loose_digestion: 3,
  lethargy_heaviness: 3,
  sluggish_digestion: 3,
  congestion_oversleeping: 2,
};

const INITIAL_BIOMARKERS: BiomarkerInput = {
  systolic_bp: 122,
  diastolic_bp: 78,
  resting_hr: 68,
  hrv_ms: 48,
  fasting_glucose: 92,
  hba1c: 5.3,
  cortisol_ug_dl: 14.5,
  tsh: 2.1,
  vitamin_d: 36,
  conditions: [],
};

const QUICK_PERSONAS: Array<{
  id: string;
  label: string;
  desc: string;
  assessment: DoshaAssessmentInput;
  biomarkers: BiomarkerInput;
  duration: SessionDuration;
  intention: string;
}> = [
  {
    id: 'bp_stress',
    label: 'High BP & Burnout',
    desc: 'BP 144/92 · Low HRV (26 ms) · Cooling & gentle',
    duration: 30,
    intention: 'Lower stress and calm blood pressure safely',
    assessment: {
      ...INITIAL_ASSESSMENT,
      baseline_temperament: 'Pitta',
      acidity_heat_inflammation: 7,
      irritability_perfectionism: 8,
      anxiety_restlessness: 7,
      irregular_sleep: 7,
    },
    biomarkers: {
      systolic_bp: 144,
      diastolic_bp: 92,
      resting_hr: 88,
      hrv_ms: 26,
      fasting_glucose: 96,
      hba1c: 5.4,
      cortisol_ug_dl: 25.2,
      tsh: 2.2,
      vitamin_d: 25,
      conditions: [],
    },
  },
  {
    id: 'metabolic',
    label: 'Metabolic & Thyroid',
    desc: 'Glucose 132 · HbA1c 6.7% · TSH 5.8 · Kapha-clearing',
    duration: 30,
    intention: 'Stimulate digestion and metabolic energy safely',
    assessment: {
      ...INITIAL_ASSESSMENT,
      body_frame: 'Kapha',
      climate_preference: 'Kapha',
      lethargy_heaviness: 8,
      sluggish_digestion: 8,
      congestion_oversleeping: 7,
      anxiety_restlessness: 2,
      acidity_heat_inflammation: 2,
    },
    biomarkers: {
      systolic_bp: 122,
      diastolic_bp: 80,
      resting_hr: 74,
      hrv_ms: 46,
      fasting_glucose: 132,
      hba1c: 6.7,
      cortisol_ug_dl: 15.0,
      tsh: 5.8,
      vitamin_d: 28,
      conditions: [],
    },
  },
  {
    id: 'vata_sleep',
    label: 'Restless Mind & Sleep',
    desc: 'High Vata · Grounding static holds · Evening calm',
    duration: 15,
    intention: 'Quiet racing thoughts before sleep',
    assessment: {
      ...INITIAL_ASSESSMENT,
      anxiety_restlessness: 9,
      dryness_bloating: 7,
      irregular_sleep: 9,
      acidity_heat_inflammation: 2,
      lethargy_heaviness: 2,
    },
    biomarkers: {
      ...INITIAL_BIOMARKERS,
      hrv_ms: 34,
      conditions: [],
    },
  },
];

export function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('yogaai-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<ActiveTab>('assessment');
  const [assessment, setAssessment] = useState<DoshaAssessmentInput>(INITIAL_ASSESSMENT);
  const [biomarkers, setBiomarkers] = useState<BiomarkerInput>(INITIAL_BIOMARKERS);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('beginner');
  const [durationMins, setDurationMins] = useState<SessionDuration>(30);
  const [focusIntention, setFocusIntention] = useState('');
  const [prescription, setPrescription] = useState<PrescriptionResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('yogaai-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage failures
    }
  }, [darkMode]);

  const runGeneration = async (
    nextAssessment = assessment,
    nextBiomarkers = biomarkers,
    nextDuration = durationMins,
    nextIntention = focusIntention
  ) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await generatePrescription({
        assessment: nextAssessment,
        biomarkers: nextBiomarkers,
        duration_mins: nextDuration,
        experience_level: experienceLevel,
        focus_intention: nextIntention || undefined,
      });
      setPrescription(res);
      setActiveTab('prescription');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not reach YogaAI API. Make sure FastAPI is running on port 8000.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const applyQuickPersona = (persona: (typeof QUICK_PERSONAS)[number]) => {
    setAssessment(persona.assessment);
    setBiomarkers(persona.biomarkers);
    setDurationMins(persona.duration);
    setFocusIntention(persona.intention);
    void runGeneration(
      persona.assessment,
      persona.biomarkers,
      persona.duration,
      persona.intention
    );
  };

  return (
    <div className="botanical-canvas min-h-screen bg-[#F7F9F5] text-[#1A261F] transition-colors duration-200 dark:bg-[#0F1A14] dark:text-[#ECF2ED]">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8DF] bg-[#F7F9F5]/90 backdrop-blur-md dark:border-[#243B2D] dark:bg-[#0F1A14]/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('assessment')}
            className="flex items-center gap-3 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#2D5A3C] text-white shadow-sm">
              <Leaf className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold leading-none tracking-tight">YogaAI</h1>
              <p className="text-[11px] font-medium uppercase tracking-widest text-[#55665B] dark:text-[#8FB99C]">
                Botanical Clinical Prescriber
              </p>
            </div>
          </button>

          <nav className="hidden items-center gap-1 rounded-full border border-[#E2E8DF] bg-white p-1 md:flex dark:border-[#243B2D] dark:bg-[#15241B]">
            {(
              [
                ['assessment', '1. Body & Mind'],
                ['biomarkers', '2. Safety & Labs'],
                ['prescription', '3. Guided Practice'],
              ] as Array<[ActiveTab, string]>
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                disabled={tab === 'prescription' && !prescription}
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                  activeTab === tab
                    ? 'bg-[#2D5A3C] text-white'
                    : 'text-[#4F5F55] hover:text-[#1A261F] disabled:opacity-40 dark:text-[#A4B7AA] dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('foodai')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'foodai'
                  ? 'border-[#C88A36] bg-[#C88A36] text-white'
                  : 'border-[#C88A36]/40 bg-[#C88A36]/10 text-[#9A651F] hover:bg-[#C88A36]/20 dark:bg-[#C88A36]/15 dark:text-[#E5B165]'
              }`}
            >
              <Utensils className="h-3.5 w-3.5" />
              <span>FoodAI</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(activeTab === 'library' ? 'assessment' : 'library')}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                activeTab === 'library'
                  ? 'border-[#2D5A3C] bg-[#2D5A3C] text-white'
                  : 'border-[#E2E8DF] bg-white text-[#38493F] hover:bg-[#E8F0EA] dark:border-[#243B2D] dark:bg-[#15241B] dark:text-[#D9E5DC] dark:hover:bg-[#1E3326]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pose Library</span>
            </button>

            <button
              type="button"
              onClick={() => setChatOpen((c) => !c)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                chatOpen
                  ? 'border-[#2D5A3C] bg-[#2D5A3C] text-white'
                  : 'border-[#E2E8DF] bg-white text-[#38493F] hover:bg-[#E8F0EA] dark:border-[#243B2D] dark:bg-[#15241B] dark:text-[#D9E5DC] dark:hover:bg-[#1E3326]'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask AI</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8DF] bg-white px-3 py-2 text-xs font-semibold text-[#38493F] transition hover:bg-[#E8F0EA] dark:border-[#243B2D] dark:bg-[#15241B] dark:text-[#D9E5DC] dark:hover:bg-[#1E3326]"
              aria-label="Toggle light or dark theme"
            >
              {darkMode ? (
                <>
                  <Sun className="h-4 w-4 text-[#C88A36]" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#2D5A3C]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Step Bar */}
        <div className="flex items-center justify-around border-t border-[#E2E8DF] bg-white/80 px-2 py-2 md:hidden dark:border-[#243B2D] dark:bg-[#15241B]/80">
          {(
            [
              ['assessment', '1. Body & Mind'],
              ['biomarkers', '2. Labs'],
              ['prescription', '3. Yoga'],
              ['foodai', 'FoodAI'],
            ] as Array<[ActiveTab, string]>
          ).map(([tab, label]) => (
            <button
              key={tab}
              type="button"
              disabled={tab === 'prescription' && !prescription}
              onClick={() => setActiveTab(tab)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                activeTab === tab
                  ? 'bg-[#2D5A3C] text-white'
                  : 'text-[#55665B] disabled:opacity-40 dark:text-[#A4B7AA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {activeTab === 'assessment' && (
          <div className="rounded-3xl border border-[#E2E8DF] bg-white/90 p-5 shadow-xs backdrop-blur-xs sm:p-6 dark:border-[#243B2D] dark:bg-[#15241B]/90">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>3 Simple Steps to a Safe Practice</span>
                </div>
                <h2 className="mt-1 text-2xl font-semibold sm:text-3xl">
                  Personalized yoga shaped by Ayurveda &amp; your health metrics
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#55665B] dark:text-[#A4B7AA]">
                  Complete the quick check-in below, or tap a ready-made clinical profile to preview an instant safe prescription:
                </p>
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                {QUICK_PERSONAS.map((persona) => (
                  <button
                    key={persona.id}
                    type="button"
                    disabled={isLoading}
                    onClick={() => applyQuickPersona(persona)}
                    className="rounded-2xl border border-[#E2E8DF] bg-[#F7F9F5] p-3 text-left transition hover:border-[#2D5A3C] hover:bg-[#E8F0EA]/60 dark:border-[#243B2D] dark:bg-[#0F1A14] dark:hover:border-[#63A378]"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#2D5A3C] dark:text-[#94C9A3]">
                      <Zap className="h-3.5 w-3.5" />
                      <span>{persona.label}</span>
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-[#55665B] dark:text-[#9CB0A2]">
                      {persona.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-[#B84A39]/40 bg-[#B84A39]/10 px-4 py-3 text-sm text-[#9E3323] dark:text-[#F09485]">
            {error}
          </div>
        )}

        {activeTab === 'assessment' && (
          <PrakritiWizard
            assessment={assessment}
            experienceLevel={experienceLevel}
            durationMins={durationMins}
            focusIntention={focusIntention}
            onChangeAssessment={setAssessment}
            onChangeExperience={setExperienceLevel}
            onChangeDuration={setDurationMins}
            onChangeIntention={setFocusIntention}
            onComplete={() => setActiveTab('biomarkers')}
          />
        )}

        {activeTab === 'biomarkers' && (
          <BiomarkerHub
            biomarkers={biomarkers}
            onChange={setBiomarkers}
            onBack={() => setActiveTab('assessment')}
            onGenerate={() => void runGeneration()}
            isLoading={isLoading}
          />
        )}

        {activeTab === 'prescription' && prescription && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C88A36]/30 bg-[#C88A36]/10 px-5 py-3.5 dark:bg-[#2B2418]">
              <div className="text-xs font-medium text-[#6B4514] dark:text-[#E8C58E]">
                <strong>Complete Your Routine:</strong> Pair your {prescription.dosha_scores.current_vikriti}-pacifying yoga sequence with matching Indian Ayurvedic meals.
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('foodai')}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C88A36] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#b57a2b]"
              >
                <Utensils className="h-3.5 w-3.5" />
                Open FoodAI Diet Plan →
              </button>
            </div>
            <DoshaDashboard
              prescription={prescription}
              onStartPractice={() =>
                document
                  .getElementById('guided-player')
                  ?.scrollIntoView({ behavior: 'smooth' })
              }
            />
            <SequencePlayer prescription={prescription} />
          </div>
        )}

        {activeTab === 'foodai' && (
          <FoodAISection
            assessment={assessment}
            biomarkers={biomarkers}
            onEditHealthProfile={() => setActiveTab('biomarkers')}
          />
        )}

        {activeTab === 'library' && <AsanaLibrary />}

        {/* Persistent Clinical Wellness Disclaimer */}
        <footer className="flex items-start gap-3 rounded-2xl border border-[#E2E8DF] bg-white/85 p-4 text-xs leading-relaxed text-[#55665B] dark:border-[#243B2D] dark:bg-[#15241B]/80 dark:text-[#9CB0A2]">
          <Stethoscope className="mt-0.5 h-4 w-4 shrink-0 text-[#2D5A3C] dark:text-[#86B894]" />
          <p>
            {prescription?.medical_disclaimer ??
              'Educational Wellness Tool: YogaAI combines Ayurvedic Tridosha principles with deterministic clinical safety guardrails. It is not a medical diagnosis or treatment plan—consult a licensed physician before beginning any new movement or breathwork regimen.'}
          </p>
        </footer>
      </main>

      <WellnessChat
        isOpen={chatOpen}
        onToggle={setChatOpen}
        assessment={assessment}
        biomarkers={biomarkers}
        activeSection={activeTab}
        prescriptionTitle={prescription?.title}
      />
    </div>
  );
}

export default App;
