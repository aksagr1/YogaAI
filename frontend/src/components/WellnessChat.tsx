import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ImagePlus, MessageCircle, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { askWellnessChat } from '../lib/api';
import type { BiomarkerInput, ChatMessage, DoshaAssessmentInput } from '../types/yoga';

interface WellnessChatProps {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
  assessment: DoshaAssessmentInput;
  biomarkers: BiomarkerInput;
  activeSection: string;
  prescriptionTitle?: string;
}

const SECTION_PROMPTS: Record<string, string[]> = {
  assessment: [
    'What is the difference between Prakriti and Vikriti?',
    'How do Vata, Pitta, and Kapha affect my yoga?',
  ],
  biomarkers: [
    'How does high blood pressure change my yoga?',
    'What if I have knee or lower back pain?',
  ],
  prescription: [
    'Why were certain poses filtered out for me?',
    'How do I modify poses if something feels tight?',
  ],
  foodai: [
    'Can I eat curd at night in Ayurveda?',
    'Which Indian breakfast supports blood sugar?',
  ],
  library: [
    'Which poses calm stress and raise HRV?',
    'What poses help digestion and Agni?',
  ],
};

function renderFormattedText(text: string) {
  return text.split('\n').map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <p key={lineIdx} className={lineIdx > 0 ? 'mt-1.5' : ''}>
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith('*') && part.endsWith('*')) {
            return (
              <em key={idx} className="italic">
                {part.slice(1, -1)}
              </em>
            );
          }
          return <span key={idx}>{part}</span>;
        })}
      </p>
    );
  });
}

const WELCOME_MESSAGE: ChatMessage = {
  role: 'assistant',
  content:
    'Namaste! Ask me **anything at all** about yoga poses, breathwork, meditation, Ayurveda, Indian cooking, spices, sleep, or your health metrics. I am synced with your live Dosha & safety profile.',
  followups: [
    'Suggest a 10-minute morning yoga & chai routine',
    'How can I relieve bloating naturally with Indian spices?',
    'Explain my current Dosha & safety profile',
  ],
};

export function WellnessChat({
  isOpen,
  onToggle,
  assessment,
  biomarkers,
  activeSection,
  prescriptionTitle,
}: WellnessChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen, loading]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if ((!trimmed && !attachment) || loading) return;

    const effectiveText = trimmed || 'Please analyze this attached image for my YogaAI/FoodAI profile.';
    const activeAttachment = attachment;
    const userMsg: ChatMessage = {
      role: 'user',
      content: activeAttachment ? `${effectiveText}\n[Attached: ${activeAttachment.name}]` : effectiveText,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setAttachment(null);
    setLoading(true);

    try {
      const res = await askWellnessChat(
        {
          message: effectiveText,
          history: nextHistory
            .slice(-6)
            .map((m) => ({ role: m.role, content: m.content })),
          assessment,
          biomarkers,
          active_section: activeSection,
          prescription_title: prescriptionTitle,
        },
        activeAttachment
      );

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply,
          followups: res.suggested_followups,
          mode: res.mode,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            err instanceof Error
              ? `Could not reach chat service: ${err.message}`
              : 'Unable to reach chat service. Make sure FastAPI is running on port 8000.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAttach = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setAttachment(file);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  const contextualPrompts = SECTION_PROMPTS[activeSection] ?? SECTION_PROMPTS.assessment;

  return (
    <>
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => onToggle(true)}
          className="fixed right-5 bottom-5 z-40 inline-flex items-center gap-2.5 rounded-full bg-[#2D5A3C] px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:scale-[1.02] hover:bg-[#23472F]"
        >
          <MessageCircle className="h-5 w-5" />
          <span>Ask YogaAI</span>
        </button>
      )}

      {/* Slide-up / Side Chat Drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="fixed right-3 bottom-3 left-3 z-50 flex h-[80vh] max-h-[680px] flex-col overflow-hidden rounded-3xl border border-[#E2E8DF] bg-[#F7F9F5] shadow-2xl sm:right-5 sm:bottom-5 sm:left-auto sm:w-[460px] dark:border-[#243B2D] dark:bg-[#0F1A14]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#E2E8DF] bg-[#2D5A3C] px-5 py-4 text-white dark:border-[#243B2D]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-lg font-bold leading-none">YogaAI Doubt Clarifier</h3>
                  <p className="mt-0.5 text-[11px] text-[#D7EAE0]">
                    Synced with your Dosha &amp; health profile
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMessages([WELCOME_MESSAGE])}
                  title="Reset conversation"
                  className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onToggle(false)}
                  aria-label="Close chat"
                  className="rounded-full p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Section Quick Chips */}
            <div className="flex flex-wrap gap-1.5 border-b border-[#E2E8DF] bg-white/80 px-4 py-2.5 dark:border-[#243B2D] dark:bg-[#15241B]/80">
              {contextualPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendQuestion(prompt)}
                  className="rounded-full border border-[#2D5A3C]/25 bg-[#E8F0EA]/70 px-2.5 py-1 text-[11px] font-medium text-[#2D5A3C] transition hover:bg-[#2D5A3C] hover:text-white dark:border-[#3A6B4B] dark:bg-[#20382A] dark:text-[#9FD3AD]"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 space-y-3.5 overflow-y-auto p-4">
              {messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed shadow-xs ${
                      msg.role === 'user'
                        ? 'rounded-br-sm bg-[#2D5A3C] text-white'
                        : 'rounded-bl-sm border border-[#E2E8DF] bg-white text-[#1A261F] dark:border-[#243B2D] dark:bg-[#15241B] dark:text-[#ECF2ED]'
                    }`}
                  >
                    {renderFormattedText(msg.content)}
                    {msg.role === 'assistant' && msg.mode && (
                      <div className="mt-2 border-t border-[#E2E8DF]/70 pt-1.5 text-[10px] font-medium text-[#6C7E73] dark:border-[#243B2D] dark:text-[#89A092]">
                        {msg.mode === 'gemini'
                          ? 'Powered by Gemini AI · Profile-grounded'
                          : msg.mode === 'groq'
                            ? 'Powered by Groq · Profile-grounded'
                            : 'Offline Clinical Knowledge Engine'}
                      </div>
                    )}
                  </div>

                  {msg.role === 'assistant' && msg.followups && msg.followups.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {msg.followups.map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => void sendQuestion(f)}
                          className="rounded-full border border-[#E2E8DF] bg-white px-2.5 py-1 text-[10px] font-semibold text-[#3C4D43] hover:border-[#2D5A3C] hover:text-[#2D5A3C] dark:border-[#284232] dark:bg-[#15241B] dark:text-[#B8C9BD]"
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="inline-flex items-center gap-2 rounded-2xl border border-[#E2E8DF] bg-white px-4 py-2.5 text-xs text-[#55665B] dark:border-[#243B2D] dark:bg-[#15241B] dark:text-[#A4B7AA]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#2D5A3C]" />
                  Checking your profile &amp; Ayurvedic knowledge base...
                </div>
              )}
            </div>

            {/* Attachment preview */}
            {attachment && (
              <div className="flex items-center justify-between border-t border-[#E2E8DF] bg-[#E8F0EA]/60 px-4 py-1.5 text-[11px] text-[#2D5A3C] dark:border-[#243B2D] dark:bg-[#1E3326] dark:text-[#9FD3AD]">
                <span className="truncate">Attached: {attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  className="ml-2 font-semibold hover:underline"
                >
                  Remove
                </button>
              </div>
            )}

            {/* Input Form */}
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-2 border-t border-[#E2E8DF] bg-white p-3 dark:border-[#243B2D] dark:bg-[#15241B]"
            >
              <label
                title="Attach meal photo, lab screenshot, or pose image"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E2E8DF] text-[#45564C] transition hover:bg-[#E8F0EA] dark:border-[#283E30] dark:text-[#B8C9BD] dark:hover:bg-[#1E3326]"
              >
                <ImagePlus className="h-4 w-4" />
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={handleAttach}
                />
              </label>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask any question about yoga, Ayurveda, or food..."
                className="flex-1 rounded-full border border-[#E2E8DF] bg-[#F7F9F5] px-4 py-2.5 text-xs text-[#1A261F] outline-none focus:border-[#2D5A3C] dark:border-[#283E30] dark:bg-[#0F1A14] dark:text-[#ECF2ED]"
              />
              <button
                type="submit"
                disabled={loading || (!input.trim() && !attachment)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2D5A3C] text-white transition hover:bg-[#23472F] disabled:opacity-40"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
