import React from 'react';
import type { EmotionKey, EmotionScores, EnginePhase } from '../types/vox';

interface EmotionAnalysisPanelProps {
  phase: EnginePhase;
  dominantEmotion?: EmotionKey;
  emotions?: EmotionScores;
  toneSummary?: string;
}

const EMOTION_ROWS: Array<{
  key: EmotionKey;
  field: keyof EmotionScores;
}> = [
  { key: 'Happy', field: 'happy' },
  { key: 'Neutral', field: 'neutral' },
  { key: 'Sad', field: 'sad' },
  { key: 'Angry', field: 'angry' },
  { key: 'Fearful', field: 'fearful' },
];

export const EmotionAnalysisPanel: React.FC<EmotionAnalysisPanelProps> = ({
  phase,
  dominantEmotion,
  emotions,
  toneSummary,
}) => {
  const dominantScore =
    dominantEmotion && emotions
      ? emotions[dominantEmotion.toLowerCase() as keyof EmotionScores]
      : 0;

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset =
    circumference -
    (Math.max(0, Math.min(100, dominantScore)) / 100) * circumference;

  return (
    <section
      aria-label="Emotion Analysis Panel"
      className="vox-glass rounded-2xl p-5 flex flex-col gap-4 transition-all duration-200 hover:border-white/[0.14]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[11px] uppercase tracking-[0.22em] text-slate-400 font-medium">
            Emotion Analysis
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">
            Acoustic Affect Signature
          </p>
        </div>

        <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
          <svg className="w-14 h-14 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
            <defs>
              <linearGradient id="silverRadial" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#8892a4" />
              </linearGradient>
            </defs>
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="4.5"
            />
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="url(#silverRadial)"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={emotions ? strokeOffset : circumference}
              className="transition-all duration-500 ease-out"
            />
          </svg>
          <span className="absolute font-mono-hud text-[11px] text-slate-100 tabular-nums">
            {emotions ? `${dominantScore}%` : '0%'}
          </span>
        </div>
      </div>

      <div className="flex items-baseline justify-between gap-2 pb-2 border-b border-white/[0.06]">
        <span className="text-xs text-slate-400">Primary State</span>
        <span className="font-display text-base font-medium vox-silver-text">
          {phase === 'processing'
            ? 'Computing...'
            : dominantEmotion ?? 'Awaiting Input'}
        </span>
      </div>

      <div className="space-y-2.5">
        {EMOTION_ROWS.map(({ key, field }) => {
          const score = emotions ? emotions[field] : 0;
          const isDominant = dominantEmotion === key && Boolean(emotions);
          return (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span
                  className={
                    isDominant ? 'text-white font-medium' : 'text-slate-400'
                  }
                >
                  {key}
                </span>
                <span
                  className={`font-mono-hud tabular-nums ${
                    isDominant ? 'text-white' : 'text-slate-400'
                  }`}
                >
                  {score}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-out ${
                    isDominant
                      ? 'bg-gradient-to-r from-slate-300 to-white shadow-[0_0_10px_rgba(255,255,255,0.45)]'
                      : 'bg-gradient-to-r from-slate-600 to-slate-400'
                  }`}
                  style={{ width: `${score}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {toneSummary && (
        <p className="text-[11px] text-slate-400 leading-relaxed pt-1 border-t border-white/[0.06]">
          {toneSummary}
        </p>
      )}
    </section>
  );
};
