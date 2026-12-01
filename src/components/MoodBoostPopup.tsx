import React, { useEffect, useState } from 'react';
import { Heart, Loader2, RefreshCw, X } from 'lucide-react';
import type {
  EmotionKey,
  MoodBoostPayload,
  NuancedEmotion,
} from '../types/vox';

interface MoodBoostPopupProps {
  visible: boolean;
  isAnalyzing: boolean;
  moodBoost: MoodBoostPayload | null;
  dominantEmotion?: EmotionKey;
  transcript?: string;
  toneSummary?: string;
  onClose: () => void;
  onUpdateMoodBoost: (next: MoodBoostPayload) => void;
}

const EMOTION_THEME: Record<
  NuancedEmotion,
  {
    badgeLabel: string;
    gradient: string;
    border: string;
    glow: string;
    orbBg: string;
  }
> = {
  sadness: {
    badgeLabel: 'Comfort & Care',
    gradient:
      'linear-gradient(145deg, rgba(56, 189, 248, 0.11) 0%, rgba(15, 23, 42, 0.86) 48%, rgba(8, 11, 20, 0.94) 100%)',
    border: 'rgba(147, 197, 253, 0.26)',
    glow: '0 18px 48px -12px rgba(56, 189, 248, 0.22), 0 0 28px -8px rgba(147, 197, 253, 0.2)',
    orbBg: 'rgba(147, 197, 253, 0.14)',
  },
  stress: {
    badgeLabel: 'Calm & Grounding',
    gradient:
      'linear-gradient(145deg, rgba(196, 181, 253, 0.12) 0%, rgba(17, 20, 36, 0.86) 48%, rgba(8, 10, 18, 0.94) 100%)',
    border: 'rgba(196, 181, 253, 0.28)',
    glow: '0 18px 48px -12px rgba(167, 139, 250, 0.22), 0 0 28px -8px rgba(196, 181, 253, 0.2)',
    orbBg: 'rgba(196, 181, 253, 0.14)',
  },
  anger: {
    badgeLabel: 'Space & Clarity',
    gradient:
      'linear-gradient(145deg, rgba(110, 231, 183, 0.1) 0%, rgba(14, 24, 24, 0.86) 48%, rgba(8, 12, 14, 0.94) 100%)',
    border: 'rgba(167, 243, 208, 0.24)',
    glow: '0 18px 48px -12px rgba(52, 211, 153, 0.18), 0 0 28px -8px rgba(167, 243, 208, 0.18)',
    orbBg: 'rgba(167, 243, 208, 0.13)',
  },
  happiness: {
    badgeLabel: 'Shared Joy',
    gradient:
      'linear-gradient(145deg, rgba(253, 224, 71, 0.1) 0%, rgba(24, 21, 18, 0.86) 48%, rgba(9, 10, 16, 0.94) 100%)',
    border: 'rgba(253, 230, 138, 0.26)',
    glow: '0 18px 48px -12px rgba(251, 191, 36, 0.2), 0 0 28px -8px rgba(253, 230, 138, 0.18)',
    orbBg: 'rgba(253, 230, 138, 0.14)',
  },
  confidence: {
    badgeLabel: 'Strength & Momentum',
    gradient:
      'linear-gradient(145deg, rgba(226, 232, 240, 0.13) 0%, rgba(18, 22, 34, 0.86) 48%, rgba(8, 10, 18, 0.94) 100%)',
    border: 'rgba(226, 232, 240, 0.28)',
    glow: '0 18px 48px -12px rgba(226, 232, 240, 0.2), 0 0 28px -8px rgba(196, 181, 253, 0.2)',
    orbBg: 'rgba(226, 232, 240, 0.14)',
  },
  loneliness: {
    badgeLabel: 'Warmth & Connection',
    gradient:
      'linear-gradient(145deg, rgba(253, 186, 116, 0.11) 0%, rgba(24, 19, 24, 0.86) 48%, rgba(9, 10, 16, 0.94) 100%)',
    border: 'rgba(254, 215, 170, 0.25)',
    glow: '0 18px 48px -12px rgba(251, 146, 60, 0.18), 0 0 28px -8px rgba(254, 215, 170, 0.18)',
    orbBg: 'rgba(254, 215, 170, 0.14)',
  },
  fear: {
    badgeLabel: 'Gentle Courage',
    gradient:
      'linear-gradient(145deg, rgba(251, 207, 232, 0.11) 0%, rgba(24, 18, 28, 0.86) 48%, rgba(9, 10, 18, 0.94) 100%)',
    border: 'rgba(249, 168, 212, 0.25)',
    glow: '0 18px 48px -12px rgba(244, 114, 182, 0.18), 0 0 28px -8px rgba(251, 207, 232, 0.18)',
    orbBg: 'rgba(251, 207, 232, 0.14)',
  },
  disappointment: {
    badgeLabel: 'Grace & Perspective',
    gradient:
      'linear-gradient(145deg, rgba(165, 180, 252, 0.12) 0%, rgba(16, 20, 34, 0.86) 48%, rgba(8, 10, 18, 0.94) 100%)',
    border: 'rgba(165, 180, 252, 0.26)',
    glow: '0 18px 48px -12px rgba(129, 140, 248, 0.2), 0 0 28px -8px rgba(165, 180, 252, 0.2)',
    orbBg: 'rgba(165, 180, 252, 0.14)',
  },
  confusion: {
    badgeLabel: 'Patient Clarity',
    gradient:
      'linear-gradient(145deg, rgba(153, 246, 228, 0.1) 0%, rgba(14, 24, 28, 0.86) 48%, rgba(8, 11, 16, 0.94) 100%)',
    border: 'rgba(153, 246, 228, 0.24)',
    glow: '0 18px 48px -12px rgba(45, 212, 191, 0.18), 0 0 28px -8px rgba(153, 246, 228, 0.18)',
    orbBg: 'rgba(153, 246, 228, 0.13)',
  },
  neutral: {
    badgeLabel: 'Kindness & Appreciation',
    gradient:
      'linear-gradient(145deg, rgba(219, 234, 254, 0.1) 0%, rgba(15, 18, 28, 0.86) 48%, rgba(8, 10, 16, 0.94) 100%)',
    border: 'rgba(226, 232, 240, 0.24)',
    glow: '0 18px 48px -12px rgba(196, 181, 253, 0.18), 0 0 28px -8px rgba(219, 234, 254, 0.18)',
    orbBg: 'rgba(219, 234, 254, 0.13)',
  },
};

const LOCAL_FALLBACK_MESSAGES: Record<NuancedEmotion, string[]> = {
  sadness: [
    'Even on days that feel heavy or quiet, you matter deeply and deserve extra gentleness with yourself. 💙',
    'There is no rush to have everything figured out today—resting and caring for yourself is more than enough. 💙',
  ],
  stress: [
    "Unclench your shoulders and take one slow breath. One manageable step at a time is all today asks of you. ✨",
    'You are carrying a lot with real care—remember to give yourself credit and room to breathe. ✨',
  ],
  anger: [
    'Your feelings make sense. Stepping back for a calm breath gives you the space you deserve right now. 🌿',
    'Nothing requires an instant answer when tension is high—your peace of mind comes first. 🌿',
  ],
  happiness: [
    'The warmth in your voice is wonderful—keep savoring every bit of what is making today bright! ☀️',
    'Moments of genuine joy like this are worth holding onto. Wishing you many more reasons to smile! ☀️',
  ],
  confidence: [
    'Your focus, courage, and intention come through clearly—keep trusting the momentum you are building! ⭐',
    'Showing up wholeheartedly is something to be proud of. Keep backing yourself! ⭐',
  ],
  loneliness: [
    'Your voice and presence truly matter, and you deserve genuine warmth, care, and belonging. 💛',
    'Even in quiet moments, please remember how worthy you are of thoughtful connection and kindness. 💛',
  ],
  fear: [
    'Feeling nervous simply means something matters to you—one steady breath and one small step is real courage. 🌷',
    'Go gently at your own pace today; your quiet resilience is right there with you. 🌷',
  ],
  disappointment: [
    'A single setback never defines your worth or closes off the possibilities still waiting ahead of you. 🌈',
    'Be gentle with yourself while regrouping—the care and effort you bring still count deeply. 🌈',
  ],
  confusion: [
    "Clarity doesn't have to arrive all at once. Pause, breathe, and focus on just one small step first. 🌱",
    'Not having every answer yet is completely normal—give yourself patient space to sort things out. 🌱',
  ],
  neutral: [
    'A small reminder for your day: your presence, thoughtfulness, and everyday effort are genuinely worth appreciating. 💫',
    'Wishing you steady calm, kindness, and bright little moments throughout the rest of your day. 💫',
  ],
};

export const MoodBoostPopup: React.FC<MoodBoostPopupProps> = ({
  visible,
  isAnalyzing,
  moodBoost,
  dominantEmotion,
  transcript,
  toneSummary,
  onClose,
  onUpdateMoodBoost,
}) => {
  const [mounted, setMounted] = useState(false);
  const [entered, setEntered] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [feltBetter, setFeltBetter] = useState(false);
  const [seenMessages, setSeenMessages] = useState<string[]>([]);
  const [messageFade, setMessageFade] = useState(true);

  const shouldShow = visible && (isAnalyzing || Boolean(moodBoost));

  useEffect(() => {
    if (shouldShow) {
      setMounted(true);
      const id = requestAnimationFrame(() => {
        requestAnimationFrame(() => setEntered(true));
      });
      return () => cancelAnimationFrame(id);
    }
    setEntered(false);
    const timer = window.setTimeout(() => setMounted(false), 320);
    return () => window.clearTimeout(timer);
  }, [shouldShow]);

  useEffect(() => {
    if (moodBoost?.message) {
      setFeltBetter(false);
      setSeenMessages((prev) =>
        prev.includes(moodBoost.message)
          ? prev.slice(-8)
          : [...prev.slice(-7), moodBoost.message]
      );
    }
  }, [moodBoost?.message]);

  if (!mounted) return null;

  const emotionKey: NuancedEmotion = moodBoost?.nuancedEmotion ?? 'neutral';
  const theme = EMOTION_THEME[emotionKey] ?? EMOTION_THEME.neutral;

  const handleAnotherMessage = async () => {
    if (!moodBoost || isRegenerating) return;
    setIsRegenerating(true);
    setMessageFade(false);

    try {
      const res = await fetch('/api/mood-boost', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nuancedEmotion: moodBoost.nuancedEmotion,
          dominantEmotion: dominantEmotion ?? 'Neutral',
          emotionConfidence: moodBoost.emotionConfidence,
          transcript: transcript ?? '',
          toneSummary: toneSummary ?? '',
          previousMessages: seenMessages,
        }),
      });

      const data = (await res.json()) as { moodBoost?: MoodBoostPayload };
      if (res.ok && data?.moodBoost?.message) {
        onUpdateMoodBoost(data.moodBoost);
      } else {
        throw new Error('Fallback to local message');
      }
    } catch {
      const pool = LOCAL_FALLBACK_MESSAGES[emotionKey] ?? LOCAL_FALLBACK_MESSAGES.neutral;
      const unseen = pool.filter((m) => !seenMessages.includes(m));
      const candidates = unseen.length > 0 ? unseen : pool;
      const nextMsg = candidates[Math.floor(Math.random() * candidates.length)];
      onUpdateMoodBoost({
        ...moodBoost,
        message: nextMsg,
      });
    } finally {
      window.setTimeout(() => {
        setMessageFade(true);
        setIsRegenerating(false);
      }, 90);
    }
  };

  return (
    <aside
      role="status"
      aria-live="polite"
      aria-label="Emotion-Based Mood Boost"
      className={`fixed bottom-14 right-4 left-4 sm:left-auto sm:right-6 sm:bottom-14 z-50 sm:w-[376px] max-w-[calc(100vw-2rem)] transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        entered
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-4 scale-[0.97] pointer-events-none'
      }`}
    >
      <div
        style={{
          background: theme.gradient,
          borderColor: theme.border,
          boxShadow: theme.glow,
        }}
        className="relative rounded-2xl border backdrop-blur-2xl p-4 sm:p-5 overflow-hidden transition-all duration-500"
      >
        {/* Subtle top luminous hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close mood boost message"
          className="absolute top-3.5 right-3.5 w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
        >
          <X className="w-3.5 h-3.5" />
        </button>

        {isAnalyzing ? (
          <div className="flex items-center gap-3.5 pr-7 py-1">
            <div
              style={{ background: theme.orbBg }}
              className="w-10 h-10 rounded-full border border-white/15 flex items-center justify-center shrink-0 animate-vox-breathe"
            >
              <Loader2 className="w-4 h-4 text-slate-200 animate-spin" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400">
                Listening With Care
              </div>
              <p className="text-xs sm:text-[13px] text-slate-200 font-light mt-0.5 leading-snug">
                Sensing the feeling behind your words... ✨
              </p>
            </div>
          </div>
        ) : moodBoost ? (
          <div>
            {/* Header Row with Animated Emoji Badge & Heading */}
            <div className="flex items-center gap-3 pr-7">
              <div
                style={{ background: theme.orbBg }}
                className="w-9 h-9 rounded-full border border-white/15 flex items-center justify-center shrink-0 text-base select-none animate-vox-breathe"
                aria-hidden="true"
              >
                {moodBoost.emoji}
              </div>
              <div className="min-w-0">
                <div className="text-[9.5px] uppercase tracking-[0.24em] text-slate-400/90 font-medium">
                  {theme.badgeLabel}
                </div>
                <h3 className="font-display text-sm sm:text-[15px] font-medium text-slate-100 leading-snug truncate">
                  {moodBoost.heading}
                </h3>
              </div>
            </div>

            {/* Personalized Supportive Message */}
            <p
              className={`mt-3 text-[13px] sm:text-[13.5px] text-slate-200/95 font-light leading-relaxed transition-all duration-200 ${
                messageFade ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'
              }`}
            >
              {moodBoost.message}
            </p>

            {/* Interactive Footer Actions */}
            <div className="mt-4 pt-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleAnotherMessage}
                disabled={isRegenerating}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 hover:border-white/25 text-[11px] text-slate-200 hover:text-white transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
              >
                <RefreshCw
                  className={`w-3 h-3 text-slate-300 ${
                    isRegenerating ? 'animate-spin' : ''
                  }`}
                />
                <span>Give me another message</span>
              </button>

              <button
                type="button"
                onClick={() => setFeltBetter((prev) => !prev)}
                aria-pressed={feltBetter}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40 ${
                  feltBetter
                    ? 'bg-rose-400/18 border-rose-300/40 text-rose-100 shadow-[0_0_18px_rgba(251,113,133,0.22)]'
                    : 'bg-transparent border-white/12 text-slate-300 hover:text-white hover:border-white/25 hover:bg-white/[0.04]'
                }`}
              >
                <Heart
                  className={`w-3 h-3 transition-transform duration-200 ${
                    feltBetter
                      ? 'text-rose-300 fill-rose-300 scale-110'
                      : 'text-rose-300/80'
                  }`}
                />
                <span>
                  {feltBetter
                    ? 'Glad this helped ❤️'
                    : 'This made me feel better ❤️'}
                </span>
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
};
