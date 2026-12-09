import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Pause,
  Play,
  RotateCcw,
  Shield,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import type { PrescriptionItem, PrescriptionResponse } from '../types/yoga';

interface SequencePlayerProps {
  prescription: PrescriptionResponse;
}

const PHASE_LABELS: Record<PrescriptionItem['phase'], string> = {
  warmup: 'Phase 1 · Gentle Warm-Up',
  core: 'Phase 2 · Core Sequence',
  cooldown: 'Phase 3 · Restorative Cool-Down',
  pranayama_dhyana: 'Phase 4 · Breath & Stillness',
};

function playSoftBell() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.4);
  } catch {
    // Ignore audio context blocks
  }
}

export function SequencePlayer({ prescription }: SequencePlayerProps) {
  const allSteps = useMemo(
    () => [
      ...prescription.warmup,
      ...prescription.core_sequence,
      ...prescription.pranayama_and_dhyana,
    ],
    [prescription]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(allSteps[0]?.duration_sec ?? 60);
  const [isPlaying, setIsPlaying] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const currentStep = allSteps[currentIndex];

  useEffect(() => {
    setCurrentIndex(0);
    setSecondsLeft(allSteps[0]?.duration_sec ?? 60);
    setIsPlaying(false);
  }, [allSteps]);

  const advanceStep = useCallback(
    (nextIdx: number) => {
      setCurrentIndex(nextIdx);
      setSecondsLeft(allSteps[nextIdx].duration_sec);
      if (soundEnabled) playSoftBell();
    },
    [allSteps, soundEnabled]
  );

  useEffect(() => {
    if (!isPlaying || !currentStep) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (currentIndex < allSteps.length - 1) {
            const nextIdx = currentIndex + 1;
            advanceStep(nextIdx);
            return allSteps[nextIdx].duration_sec;
          }
          if (soundEnabled) playSoftBell();
          setIsPlaying(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, currentIndex, allSteps, currentStep, advanceStep, soundEnabled]);

  if (!currentStep) return null;

  const selectStep = (idx: number) => {
    setIsPlaying(false);
    setCurrentIndex(idx);
    setSecondsLeft(allSteps[idx].duration_sec);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const progressFraction =
    (currentStep.duration_sec - secondsLeft) / Math.max(currentStep.duration_sec, 1);
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressFraction);

  return (
    <div
      id="guided-player"
      className="rounded-3xl border border-[#E2E8DF] bg-white/95 p-6 shadow-sm sm:p-8 dark:border-[#243B2D] dark:bg-[#15241B]/95"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8DF] pb-5 dark:border-[#243B2D]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#2D5A3C] dark:text-[#86B894]">
            Interactive Guided Practice · {prescription.duration_mins} Minutes
          </p>
          <h2 className="mt-1 text-3xl font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
            Step-by-Step Sequence Player
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8DF] bg-[#F7F9F5] px-3.5 py-1.5 text-xs font-semibold text-[#3B4C42] hover:bg-[#E8F0EA] dark:border-[#284232] dark:bg-[#0F1A14] dark:text-[#C5D6C8]"
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-[#2D5A3C]" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundEnabled ? 'Transition Bell On' : 'Bell Muted'}
          </button>
          <span className="rounded-full bg-[#E8F0EA] px-3 py-1.5 text-xs font-semibold text-[#2D5A3C] dark:bg-[#20382A] dark:text-[#9FD3AD]">
            Pose {currentIndex + 1} / {allSteps.length}
          </span>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Active Pose Card */}
        <div className="lg:col-span-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep.asana_id + currentIndex}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="rounded-3xl border border-[#E2E8DF] bg-[#F7F9F5] p-6 dark:border-[#243B2D] dark:bg-[#0F1A14]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#2D5A3C]/12 px-3 py-1 text-xs font-semibold text-[#2D5A3C] dark:bg-[#2D5A3C]/30 dark:text-[#9FD3AD]">
                  {PHASE_LABELS[currentStep.phase]}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#C88A36]/15 px-3 py-1 text-xs font-semibold text-[#9A651F] dark:text-[#E5B165]">
                  <Sparkles className="h-3 w-3" />
                  {currentStep.target_dosha_effect}
                </span>
              </div>

              <div className="mt-4">
                <h3 className="text-3xl font-bold text-[#1A261F] dark:text-[#ECF2ED]">
                  {currentStep.sanskrit_name}
                </h3>
                <p className="text-base font-medium text-[#55665B] dark:text-[#A4B7AA]">
                  {currentStep.english_name}
                </p>
              </div>

              {/* Circular Timer + Breathing Orb */}
              <div className="mt-6 flex flex-col items-center justify-between gap-5 rounded-2xl border border-[#E2E8DF] bg-white p-5 sm:flex-row dark:border-[#243B2D] dark:bg-[#15241B]">
                <div className="flex items-center gap-4">
                  <div className="relative flex h-28 w-28 items-center justify-center">
                    <svg className="h-28 w-28 -rotate-90" viewBox="0 0 120 120">
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="7"
                        className="text-[#E8F0EA] dark:text-[#23392C]"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        className="text-[#2D5A3C] transition-all duration-300 dark:text-[#68B07F]"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <div className="text-2xl font-bold tabular-nums text-[#1A261F] dark:text-[#ECF2ED]">
                        {formatTime(secondsLeft)}
                      </div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#687A6F] dark:text-[#8CA093]">
                        {isPlaying ? 'Breathe' : 'Ready'}
                      </div>
                    </div>
                  </div>

                  {/* Gentle Breath Pacer */}
                  <div className="hidden sm:block">
                    <motion.div
                      animate={
                        isPlaying
                          ? { scale: [1, 1.16, 1], opacity: [0.55, 0.95, 0.55] }
                          : { scale: 1, opacity: 0.5 }
                      }
                      transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                      className="flex h-14 w-14 items-center justify-center rounded-full bg-[#6B8E9B]/20 text-[10px] font-semibold uppercase tracking-wider text-[#456773] dark:text-[#9AC3D2]"
                    >
                      Pace
                    </motion.div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectStep(Math.max(0, currentIndex - 1))}
                    disabled={currentIndex === 0}
                    className="rounded-full border border-[#E2E8DF] p-2.5 text-[#38493F] hover:bg-[#F2F6F1] disabled:opacity-40 dark:border-[#283E30] dark:text-[#C5D6C8] dark:hover:bg-[#1F3427]"
                    aria-label="Previous pose"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#2D5A3C] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#23472F]"
                  >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                    {isPlaying ? 'Pause' : 'Start Hold'}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectStep(Math.min(allSteps.length - 1, currentIndex + 1))}
                    disabled={currentIndex === allSteps.length - 1}
                    className="rounded-full border border-[#E2E8DF] p-2.5 text-[#38493F] hover:bg-[#F2F6F1] disabled:opacity-40 dark:border-[#283E30] dark:text-[#C5D6C8] dark:hover:bg-[#1F3427]"
                    aria-label="Next pose"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setSecondsLeft(currentStep.duration_sec);
                    }}
                    className="rounded-full border border-[#E2E8DF] p-2.5 text-[#38493F] hover:bg-[#F2F6F1] dark:border-[#283E30] dark:text-[#C5D6C8] dark:hover:bg-[#1F3427]"
                    aria-label="Reset timer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Breath & Clinical Safety Notes */}
              <div className="mt-4 space-y-3">
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#E2E8DF] bg-white p-3.5 text-xs leading-relaxed dark:border-[#243B2D] dark:bg-[#15241B]">
                  <Wind className="mt-0.5 h-4 w-4 shrink-0 text-[#6B8E9B]" />
                  <div>
                    <strong className="text-[#1A261F] dark:text-[#ECF2ED]">Breath Cue: </strong>
                    <span className="text-[#45564C] dark:text-[#B8C9BD]">
                      {currentStep.breath_count_or_cue}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-2xl border border-[#E2E8DF] bg-white p-3.5 text-xs leading-relaxed dark:border-[#243B2D] dark:bg-[#15241B]">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#2D5A3C] dark:text-[#86B894]" />
                  <div className="space-y-1">
                    <div>
                      <strong className="text-[#1A261F] dark:text-[#ECF2ED]">Comfort Modification: </strong>
                      <span className="text-[#45564C] dark:text-[#B8C9BD]">
                        {currentStep.modification_note}
                      </span>
                    </div>
                    <div>
                      <strong className="text-[#1A261F] dark:text-[#ECF2ED]">Safety Alignment: </strong>
                      <span className="text-[#45564C] dark:text-[#B8C9BD]">
                        {currentStep.anatomical_safety_note}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Full Sequence Rail */}
        <div className="lg:col-span-5">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#55665B] dark:text-[#A4B7AA]">
            Complete Session Flow (Click any step)
          </p>
          <div className="max-h-[490px] space-y-2 overflow-y-auto pr-1">
            {allSteps.map((step, idx) => {
              const active = idx === currentIndex;
              return (
                <button
                  key={`${step.asana_id}-${idx}`}
                  type="button"
                  onClick={() => selectStep(idx)}
                  className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition ${
                    active
                      ? 'border-[#2D5A3C] bg-[#E8F0EA] ring-1 ring-[#2D5A3C] dark:border-[#63A378] dark:bg-[#20382A] dark:ring-[#63A378]'
                      : 'border-[#E2E8DF] hover:border-[#B6C7B9] dark:border-[#243B2D] dark:bg-[#101D16]'
                  }`}
                >
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[#2D5A3C] dark:text-[#86B894]">
                      {idx + 1}. {step.phase.replace('_', ' ')}
                    </div>
                    <div className="text-sm font-semibold text-[#1A261F] dark:text-[#ECF2ED]">
                      {step.sanskrit_name}
                    </div>
                    <div className="text-xs text-[#55665B] dark:text-[#A4B7AA]">
                      {step.english_name}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold tabular-nums text-[#2D5A3C] dark:bg-[#0F1A14] dark:text-[#9FD3AD]">
                    {formatTime(step.duration_sec)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
