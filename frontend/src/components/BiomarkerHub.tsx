import { useState, type ChangeEvent } from 'react';
import {
  Activity,
  ArrowLeft,
  Check,
  Droplets,
  FileUp,
  HeartPulse,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { parseLabPdf } from '../lib/api';
import type { BiomarkerInput } from '../types/yoga';

interface BiomarkerHubProps {
  biomarkers: BiomarkerInput;
  onChange: (next: BiomarkerInput) => void;
  onBack: () => void;
  onGenerate: () => void;
  isLoading: boolean;
}

const CLINICAL_CONDITIONS = [
  { id: 'knee_injury', label: 'Knee Pain / Sensitivity', note: 'Skips deep squats & kneeling' },
  { id: 'wrist_injury', label: 'Wrist Pain / Carpal Tunnel', note: 'Replaces plank & hand weight' },
  { id: 'acute_lower_back_pain', label: 'Lower Back Pain', note: 'Avoids deep unsupported folds' },
  { id: 'cervical_spondylosis', label: 'Neck Stiffness / Cervical', note: 'Protects cervical spine' },
  { id: 'acid_reflux_gerd', label: 'Acid Reflux / GERD', note: 'Avoids belly compression' },
  { id: 'glaucoma_or_retinal', label: 'Glaucoma / Eye Pressure', note: 'Excludes head-down poses' },
  { id: 'pregnancy', label: 'Pregnancy', note: 'Applies prenatal pose filters' },
];

type NumericMetricKey = keyof Omit<BiomarkerInput, 'conditions'>;

interface MetricSpec {
  key: NumericMetricKey;
  label: string;
  plainHint: string;
  unit: string;
  placeholder: string;
  step?: string;
  normalHint: string;
  evaluate: (v: number) => 'optimal' | 'borderline' | 'elevated' | 'low';
}

const METRIC_GROUPS: Array<{
  title: string;
  subtitle: string;
  icon: typeof HeartPulse;
  fields: MetricSpec[];
}> = [
  {
    title: 'Heart & Stress Recovery',
    subtitle: 'Protects against blood pressure spikes & over-stimulation',
    icon: HeartPulse,
    fields: [
      {
        key: 'systolic_bp',
        label: 'Systolic BP (Top #)',
        plainHint: 'Flags inversions if >135',
        unit: 'mmHg',
        placeholder: '120',
        normalHint: 'Optimal < 120',
        evaluate: (v) => (v > 135 ? 'elevated' : v >= 121 ? 'borderline' : 'optimal'),
      },
      {
        key: 'diastolic_bp',
        label: 'Diastolic BP (Bottom #)',
        plainHint: 'Flags breath-holds if >88',
        unit: 'mmHg',
        placeholder: '78',
        normalHint: 'Optimal < 80',
        evaluate: (v) => (v > 88 ? 'elevated' : v >= 81 ? 'borderline' : 'optimal'),
      },
      {
        key: 'resting_hr',
        label: 'Resting Heart Rate',
        plainHint: 'Paces intensity if >85',
        unit: 'bpm',
        placeholder: '68',
        normalHint: 'Optimal 55–75',
        evaluate: (v) => (v > 85 ? 'elevated' : v > 75 ? 'borderline' : 'optimal'),
      },
      {
        key: 'hrv_ms',
        label: 'HRV (Stress Resilience)',
        plainHint: 'Boosts calming poses if <35',
        unit: 'ms',
        placeholder: '48',
        step: '0.1',
        normalHint: 'Optimal > 50 ms',
        evaluate: (v) => (v < 35 ? 'low' : v < 50 ? 'borderline' : 'optimal'),
      },
      {
        key: 'cortisol_ug_dl',
        label: 'Morning Cortisol',
        plainHint: 'Softens vigorous flows if >22',
        unit: 'µg/dL',
        placeholder: '14.5',
        step: '0.1',
        normalHint: 'Range 6–22',
        evaluate: (v) => (v > 22 ? 'elevated' : 'optimal'),
      },
    ],
  },
  {
    title: 'Blood Sugar & Metabolism',
    subtitle: 'Prioritizes gentle abdominal twists & core activation',
    icon: Droplets,
    fields: [
      {
        key: 'fasting_glucose',
        label: 'Fasting Blood Sugar',
        plainHint: 'Supports metabolic Agni >=100',
        unit: 'mg/dL',
        placeholder: '92',
        step: '0.1',
        normalHint: 'Normal < 100',
        evaluate: (v) => (v >= 126 ? 'elevated' : v >= 100 ? 'borderline' : 'optimal'),
      },
      {
        key: 'hba1c',
        label: 'HbA1c (3-Mo Average)',
        plainHint: 'Kapha-balancing sequences >=5.7',
        unit: '%',
        placeholder: '5.3',
        step: '0.1',
        normalHint: 'Normal < 5.7%',
        evaluate: (v) => (v >= 6.5 ? 'elevated' : v >= 5.7 ? 'borderline' : 'optimal'),
      },
    ],
  },
  {
    title: 'Thyroid & Nutrients',
    subtitle: 'Adapts neck posture & heat levels safely',
    icon: Activity,
    fields: [
      {
        key: 'tsh',
        label: 'Thyroid (TSH)',
        plainHint: 'Protects throat/neck outside 0.4–4.5',
        unit: 'mIU/L',
        placeholder: '2.1',
        step: '0.01',
        normalHint: 'Range 0.4–4.5',
        evaluate: (v) => (v < 0.4 ? 'low' : v > 4.5 ? 'elevated' : 'optimal'),
      },
      {
        key: 'vitamin_d',
        label: 'Vitamin D (25-OH)',
        plainHint: 'Encourages bone-loading poses <30',
        unit: 'ng/mL',
        placeholder: '36',
        step: '0.1',
        normalHint: 'Optimal >= 30',
        evaluate: (v) => (v < 30 ? 'low' : 'optimal'),
      },
    ],
  },
];

const BADGE_CLASSES: Record<'optimal' | 'borderline' | 'elevated' | 'low', string> = {
  optimal: 'bg-[#E8F0EA] text-[#2D5A3C] dark:bg-[#1E3628] dark:text-[#96CBA4]',
  borderline: 'bg-[#C88A36]/15 text-[#9A651F] dark:text-[#E5B165]',
  elevated: 'bg-[#B84A39]/15 text-[#9E3323] dark:text-[#F09485]',
  low: 'bg-[#6B8E9B]/20 text-[#3E5F6C] dark:text-[#9AC3D2]',
};

export function BiomarkerHub({
  biomarkers,
  onChange,
  onBack,
  onGenerate,
  isLoading,
}: BiomarkerHubProps) {
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const handleNumber = (key: NumericMetricKey, rawValue: string) => {
    onChange({
      ...biomarkers,
      [key]: rawValue === '' ? null : Number(rawValue),
    });
  };

  const toggleCondition = (id: string) => {
    const exists = biomarkers.conditions.includes(id);
    onChange({
      ...biomarkers,
      conditions: exists
        ? biomarkers.conditions.filter((c) => c !== id)
        : [...biomarkers.conditions, id],
    });
  };

  const clearLabs = () => {
    onChange({
      systolic_bp: null,
      diastolic_bp: null,
      resting_hr: null,
      hrv_ms: null,
      fasting_glucose: null,
      hba1c: null,
      cortisol_ug_dl: null,
      tsh: null,
      vitamin_d: null,
      conditions: biomarkers.conditions,
    });
    setUploadStatus('Lab numbers cleared. Sequence will use your Dosha assessment and physical safety flags.');
  };

  const handlePdfUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus('Reading PDF lab report...');
    try {
      const res = await parseLabPdf(file);
      onChange({
        ...biomarkers,
        ...res.biomarkers,
        conditions: biomarkers.conditions,
      });
      setUploadStatus(
        res.matched_fields.length > 0
          ? `Imported ${res.matched_fields.length} metrics: ${res.matched_fields.join(', ')}`
          : 'PDF scanned, no matching labels found. You can enter numbers below or skip labs.'
      );
    } catch (err) {
      setUploadStatus(err instanceof Error ? err.message : 'PDF upload failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Part A: Physical Safety Check */}
      <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm sm:p-8 dark:border-[#243B2D] dark:bg-[#15241B]/95">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#C88A36]">
              <ShieldAlert className="h-4 w-4" />
              <span>Step 2A · Physical Safety First</span>
            </div>
            <h2 className="mt-1 text-3xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
              Any Joint Pain or Sensitive Areas?
            </h2>
            <p className="mt-1 text-sm text-[#55665B] dark:text-[#A4B7AA]">
              Tap anything that applies today so our deterministic safety filter automatically swaps out risky poses.
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {CLINICAL_CONDITIONS.map((cond) => {
            const active = biomarkers.conditions.includes(cond.id);
            return (
              <button
                key={cond.id}
                type="button"
                onClick={() => toggleCondition(cond.id)}
                className={`flex items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                  active
                    ? 'border-[#C88A36] bg-[#C88A36]/12 ring-1 ring-[#C88A36] dark:bg-[#C88A36]/20'
                    : 'border-[#E2E8DF] bg-[#FBFDF9] hover:border-[#C88A36]/60 dark:border-[#243B2D] dark:bg-[#101D16]'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                    {cond.label}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#5F7065] dark:text-[#98AC9F]">
                    {cond.note}
                  </div>
                </div>
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                    active
                      ? 'border-[#C88A36] bg-[#C88A36] text-white'
                      : 'border-[#CBD6C8] dark:border-[#344F3E]'
                  }`}
                >
                  {active && <Check className="h-3 w-3" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Part B: Optional Labs & Wearables */}
      <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm sm:p-8 dark:border-[#243B2D] dark:bg-[#15241B]/95">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
              <Activity className="h-4 w-4" />
              <span>Step 2B · Optional Lab &amp; Wearable Values</span>
            </div>
            <h2 className="mt-1 text-3xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
              Biomarker Hub
            </h2>
            <p className="mt-1 text-sm text-[#55665B] dark:text-[#A4B7AA]">
              Don&apos;t have lab numbers? Leave any box blank or upload a lab PDF—you&apos;ll still get a complete sequence.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={clearLabs}
              className="rounded-full border border-[#E2E8DF] px-4 py-2 text-xs font-semibold text-[#55665B] hover:bg-[#F3F6F1] dark:border-[#284232] dark:text-[#A4B7AA] dark:hover:bg-[#1E3326]"
            >
              Skip Labs (Clear All)
            </button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#2D5A3C]/30 bg-[#E8F0EA] px-4 py-2 text-xs font-semibold text-[#2D5A3C] transition hover:bg-[#dce8df] dark:border-[#3A6B4B] dark:bg-[#20382A] dark:text-[#9FD3AD]">
              <FileUp className="h-4 w-4" />
              Upload Lab PDF or Photo
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={handlePdfUpload}
              />
            </label>
          </div>
        </div>

        {uploadStatus && (
          <div className="mt-4 rounded-2xl border border-[#E2E8DF] bg-[#F7F9F5] px-4 py-2.5 text-xs text-[#2D5A3C] dark:border-[#243B2D] dark:bg-[#0F1A14] dark:text-[#9FD3AD]">
            {uploadStatus}
          </div>
        )}

        <div className="mt-6 space-y-6">
          {METRIC_GROUPS.map((group) => {
            const Icon = group.icon;
            return (
              <div
                key={group.title}
                className="rounded-2xl border border-[#E2E8DF] bg-[#FBFDF9] p-4 sm:p-5 dark:border-[#243B2D] dark:bg-[#101D16]"
              >
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F0EA] text-[#2D5A3C] dark:bg-[#20382A] dark:text-[#9FD3AD]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                      {group.title}
                    </h3>
                    <p className="text-xs text-[#5F7065] dark:text-[#98AC9F]">{group.subtitle}</p>
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                  {group.fields.map((field) => {
                    const value = biomarkers[field.key];
                    const status = value !== null ? field.evaluate(value) : null;
                    return (
                      <div
                        key={field.key}
                        className="rounded-2xl border border-[#E2E8DF] bg-white p-3.5 dark:border-[#243B2D] dark:bg-[#15241B]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <label className="block text-xs font-semibold text-[#1E2E24] dark:text-[#DCE8DF]">
                              {field.label}
                            </label>
                            <span className="text-[11px] text-[#66776C] dark:text-[#8FA396]">
                              {field.plainHint}
                            </span>
                          </div>
                          {status ? (
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${BADGE_CLASSES[status]}`}
                            >
                              {status}
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] font-medium text-[#7A8C80] dark:text-[#7D9284]">
                              {field.normalHint}
                            </span>
                          )}
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <input
                            type="number"
                            step={field.step ?? '1'}
                            value={value ?? ''}
                            placeholder={field.placeholder}
                            onChange={(e) => handleNumber(field.key, e.target.value)}
                            className="w-full rounded-xl border border-[#E2E8DF] bg-[#F7F9F5] px-3 py-2 text-sm font-medium text-[#1A261F] outline-none focus:border-[#2D5A3C] dark:border-[#283E30] dark:bg-[#0F1A14] dark:text-[#ECF2ED]"
                          />
                          <span className="shrink-0 text-xs font-medium text-[#687A6F] dark:text-[#8CA093]">
                            {field.unit}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8DF] pt-5 dark:border-[#243B2D]">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium text-[#4F5F55] hover:bg-[#F2F6F1] dark:text-[#A4B7AA] dark:hover:bg-[#223529]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Assessment
          </button>

          <button
            type="button"
            disabled={isLoading}
            onClick={onGenerate}
            className="inline-flex items-center gap-2 rounded-full bg-[#2D5A3C] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#23472F] disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {isLoading ? 'Filtering & Sequencing...' : 'Create My Safe Yoga Prescription'}
          </button>
        </div>
      </div>
    </div>
  );
}
