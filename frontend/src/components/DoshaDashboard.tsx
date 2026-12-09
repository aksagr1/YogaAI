import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import { AlertTriangle, CheckCircle2, HeartHandshake, ShieldCheck, Sparkles } from 'lucide-react';
import type { PrescriptionResponse } from '../types/yoga';

interface DoshaDashboardProps {
  prescription: PrescriptionResponse;
  onStartPractice: () => void;
}

const STATUS_STYLES: Record<string, string> = {
  optimal: 'border-[#2D5A3C]/30 bg-[#E8F0EA] text-[#2D5A3C] dark:bg-[#1E3628] dark:text-[#96CBA4]',
  borderline: 'border-[#C88A36]/40 bg-[#C88A36]/15 text-[#9A651F] dark:text-[#E5B165]',
  elevated: 'border-[#B84A39]/40 bg-[#B84A39]/15 text-[#9E3323] dark:text-[#F09485]',
  low: 'border-[#6B8E9B]/40 bg-[#6B8E9B]/15 text-[#436470] dark:text-[#99C2D1]',
};

export function DoshaDashboard({ prescription, onStartPractice }: DoshaDashboardProps) {
  const { dosha_scores, biomarker_flags, guardrail_summary } = prescription;

  const radarData = [
    { dosha: 'Vata (Air)', score: dosha_scores.vata_score },
    { dosha: 'Pitta (Fire)', score: dosha_scores.pitta_score },
    { dosha: 'Kapha (Earth)', score: dosha_scores.kapha_score },
  ];

  const totalPoses =
    prescription.warmup.length +
    prescription.core_sequence.length +
    prescription.pranayama_and_dhyana.length;

  return (
    <div className="space-y-6">
      {/* At-a-glance Summary Hero Banner */}
      <div className="rounded-3xl border border-[#2D5A3C]/20 bg-gradient-to-br from-[#2D5A3C] to-[#1D3E29] p-6 text-white shadow-md sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-widest text-[#DCEEE1]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Personalized Clinical &amp; Ayurvedic Prescription</span>
            </div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              {prescription.title}
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-[#E3EFE6]">
              {prescription.focus_summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl bg-white/12 px-4 py-2.5 text-center backdrop-blur-xs">
              <div className="text-xl font-bold tabular-nums">{totalPoses}</div>
              <div className="text-[11px] text-[#D2E5D7]">Safe Practices</div>
            </div>
            <div className="rounded-2xl bg-white/12 px-4 py-2.5 text-center backdrop-blur-xs">
              <div className="text-xl font-bold tabular-nums">{prescription.excluded_asana_count}</div>
              <div className="text-[11px] text-[#D2E5D7]">Filtered for Safety</div>
            </div>
            <button
              type="button"
              onClick={onStartPractice}
              className="rounded-full bg-[#C88A36] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#b57a2b]"
            >
              Jump to Guided Player ↓
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Radial Dosha Chart Card */}
        <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm lg:col-span-5 dark:border-[#243B2D] dark:bg-[#15241B]/95">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
                Tridosha Balance
              </p>
              <h3 className="mt-1 text-2xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                Current Energy Map
              </h3>
            </div>
            <span className="rounded-full bg-[#E8F0EA] px-3 py-1 text-xs font-semibold text-[#2D5A3C] dark:bg-[#223A2B] dark:text-[#98CCAA]">
              Baseline: {dosha_scores.dominant_prakriti}
            </span>
          </div>

          <div className="mt-3 h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="#9FB3A4" strokeOpacity={0.35} />
                <PolarAngleAxis
                  dataKey="dosha"
                  tick={{ fill: '#6D8275', fontSize: 12, fontWeight: 600 }}
                />
                <PolarRadiusAxis domain={[0, 75]} tick={false} axisLine={false} />
                <Radar
                  name="Vikriti %"
                  dataKey="score"
                  stroke="#2D5A3C"
                  fill="#2D5A3C"
                  fillOpacity={0.32}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-[#6B8E9B]/14 p-2.5">
              <div className="text-[11px] font-semibold uppercase text-[#4B6B77] dark:text-[#96BCC9]">
                Vata
              </div>
              <div className="text-lg font-bold text-[#1A261F] dark:text-[#ECF2ED]">
                {dosha_scores.vata_score}%
              </div>
            </div>
            <div className="rounded-2xl bg-[#C88A36]/14 p-2.5">
              <div className="text-[11px] font-semibold uppercase text-[#9A651F] dark:text-[#E5B165]">
                Pitta
              </div>
              <div className="text-lg font-bold text-[#1A261F] dark:text-[#ECF2ED]">
                {dosha_scores.pitta_score}%
              </div>
            </div>
            <div className="rounded-2xl bg-[#556B2F]/14 p-2.5">
              <div className="text-[11px] font-semibold uppercase text-[#465925] dark:text-[#B5CC8A]">
                Kapha
              </div>
              <div className="text-lg font-bold text-[#1A261F] dark:text-[#ECF2ED]">
                {dosha_scores.kapha_score}%
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[#E2E8DF] bg-[#F7F9F5] p-3.5 text-xs leading-relaxed text-[#3D4E44] dark:border-[#243B2D] dark:bg-[#0F1A14] dark:text-[#BDCEBE]">
            <HeartHandshake className="mt-0.5 h-4 w-4 shrink-0 text-[#2D5A3C] dark:text-[#86B894]" />
            <div>
              <strong className="text-[#2D5A3C] dark:text-[#96CBA4]">
                Focus ({dosha_scores.current_vikriti} Imbalance):{' '}
              </strong>
              {dosha_scores.balancing_goal}
            </div>
          </div>
        </div>

        {/* Biomarker Badges & Deterministic Safety Log */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm dark:border-[#243B2D] dark:bg-[#15241B]/95">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
                  Stage 1 Safety Verification
                </p>
                <h3 className="mt-1 text-2xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                  How We Protected Your Practice
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F0EA] px-3 py-1 text-xs font-semibold text-[#2D5A3C] dark:bg-[#20382A] dark:text-[#9FD3AD]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {prescription.candidate_asana_count} Safe Candidates
              </span>
            </div>

            {biomarker_flags.length > 0 && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {biomarker_flags.map((flag) => (
                  <div
                    key={flag.metric}
                    className={`rounded-2xl border p-3.5 ${STATUS_STYLES[flag.status] ?? ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{flag.metric}</span>
                      <span className="rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-black/30">
                        {flag.value} · {flag.status}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed opacity-90">
                      {flag.clinical_note}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 space-y-2">
              {guardrail_summary.map((line, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-xl bg-[#F7F9F5] px-3.5 py-2.5 text-xs text-[#314238] dark:bg-[#0F1A14] dark:text-[#C5D6C8]"
                >
                  {line.toLowerCase().includes('excluded') ||
                  line.toLowerCase().includes('suppressed') ? (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C88A36]" />
                  ) : (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2D5A3C] dark:text-[#86B894]" />
                  )}
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm dark:border-[#243B2D] dark:bg-[#15241B]/95">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-2xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                Clinical &amp; Ayurvedic Rationale
              </h3>
              <span className="rounded-full border border-[#E2E8DF] px-2.5 py-0.5 text-[11px] font-medium text-[#55665B] dark:border-[#283E30] dark:text-[#A4B7AA]">
                Engine: {prescription.synthesis_mode}
              </span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-[#38493F] dark:text-[#C5D6C8]">
              {prescription.clinical_ayurvedic_rationale}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
