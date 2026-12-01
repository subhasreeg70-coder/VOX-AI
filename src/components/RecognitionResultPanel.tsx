import React, { useState } from 'react';
import { Check, Copy, Play, Pause } from 'lucide-react';
import type { EnginePhase, VoiceAnalysisRecord } from '../types/vox';

interface RecognitionResultPanelProps {
  phase: EnginePhase;
  record: VoiceAnalysisRecord | null;
  isPlayingAudio: boolean;
  onToggleReplay: () => void;
}

export const RecognitionResultPanel: React.FC<RecognitionResultPanelProps> = ({
  phase,
  record,
  isPlayingAudio,
  onToggleReplay,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!record?.transcript) return;
    try {
      await navigator.clipboard.writeText(record.transcript);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures silently
    }
  };

  return (
    <section
      aria-label="Recognized Speech Output"
      className="vox-glass rounded-2xl p-5 flex flex-col gap-4 transition-all duration-200 hover:border-white/[0.14]"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[11px] uppercase tracking-[0.22em] text-slate-400 font-medium">
          Recognized Speech
        </h2>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!record?.transcript}
            aria-label="Copy recognized speech"
            title="Copy transcript"
            className="w-8 h-8 rounded-lg vox-glass-subtle flex items-center justify-center text-slate-300 hover:text-white hover:border-white/25 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-white" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleReplay}
            disabled={!record?.audioDataUrl}
            aria-label={isPlayingAudio ? 'Pause audio replay' : 'Replay recorded audio'}
            title={isPlayingAudio ? 'Pause replay' : 'Replay audio'}
            className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg vox-glass-subtle text-xs text-slate-300 hover:text-white hover:border-white/25 transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/40"
          >
            {isPlayingAudio ? (
              <Pause className="w-3.5 h-3.5 text-white" />
            ) : (
              <Play className="w-3.5 h-3.5" />
            )}
            <span>{isPlayingAudio ? 'Pause' : 'Replay'}</span>
          </button>
        </div>
      </div>

      <div className="min-h-[96px] max-h-[144px] overflow-y-auto rounded-xl bg-white/[0.025] backdrop-blur-md border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] p-3.5 flex items-start">
        {phase === 'processing' ? (
          <div className="space-y-2 w-full py-1">
            <div className="h-3 w-4/5 rounded bg-white/10 animate-pulse" />
            <div className="h-3 w-3/5 rounded bg-white/[0.07] animate-pulse" />
            <div className="text-[11px] text-slate-400 pt-1">
              Decoding speech harmonics and linguistic structure...
            </div>
          </div>
        ) : phase === 'listening' ? (
          <p className="text-sm text-slate-400 font-light italic">
            Listening for spoken input... Speak clearly into your microphone.
          </p>
        ) : record?.transcript ? (
          <p className="text-sm text-slate-100 leading-relaxed font-light">
            &ldquo;{record.transcript}&rdquo;
          </p>
        ) : record ? (
          <p className="text-sm text-slate-400 font-light">
            {record.toneSummary || 'No speech detected in the audio capture.'}
          </p>
        ) : (
          <p className="text-sm text-slate-500 font-light">
            Awaiting voice capture. Your transcribed words will appear here with acoustic telemetry.
          </p>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-3 pt-2 border-t border-white/[0.06]">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.12em] text-slate-500">
            Language
          </div>
          <div className="text-xs text-slate-200 font-medium mt-0.5 truncate">
            {record?.language ?? '—'}
          </div>
        </div>

        <div className="min-w-0 text-center">
          <div className="text-[10px] uppercase tracking-[0.12em] text-slate-500">
            Confidence
          </div>
          <div className="font-mono-hud text-xs text-slate-200 mt-0.5 tabular-nums">
            {record ? `${record.confidence.toFixed(1)}%` : '—'}
          </div>
        </div>

        <div className="min-w-0 text-right">
          <div className="text-[10px] uppercase tracking-[0.12em] text-slate-500">
            Duration
          </div>
          <div className="font-mono-hud text-xs text-slate-200 mt-0.5 tabular-nums">
            {record ? `${record.durationSec.toFixed(1)}s` : '—'}
          </div>
        </div>
      </div>
    </section>
  );
};
