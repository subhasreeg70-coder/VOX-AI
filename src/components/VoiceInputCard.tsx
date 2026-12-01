import React, { useRef } from 'react';
import { Mic, Square, Upload, Volume2, Sliders } from 'lucide-react';
import type { EnginePhase } from '../types/vox';

interface VoiceInputCardProps {
  phase: EnginePhase;
  waveformBars: number[];
  audioLevel: number;
  durationSec: number;
  errorMessage: string | null;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onUploadFile: (file: File) => void;
  onRunSampleVoice: (preset: 'optimistic' | 'reflective' | 'urgent' | 'calm') => void;
  onOpenSettings: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export const VoiceInputCard: React.FC<VoiceInputCardProps> = ({
  phase,
  waveformBars,
  audioLevel,
  durationSec,
  errorMessage,
  onStartRecording,
  onStopRecording,
  onUploadFile,
  onRunSampleVoice,
  onOpenSettings,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const levelPct = Math.round(audioLevel * 100);
  const statusText =
    phase === 'listening'
      ? 'Recording'
      : phase === 'processing'
        ? 'Analyzing'
        : phase === 'result'
          ? 'Captured'
          : 'Standby';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
      e.target.value = '';
    }
  };

  return (
    <section
      aria-label="Voice Input Monitor"
      className="vox-glass rounded-2xl p-5 flex flex-col gap-4 transition-all duration-200 hover:border-white/[0.14]"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-[11px] uppercase tracking-[0.22em] text-slate-400 font-medium">
            Voice Input
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">Live Acoustic Stream</p>
        </div>
        <span className="text-[11px] font-mono-hud uppercase tracking-[0.16em] text-slate-200">
          {statusText}
        </span>
      </div>

      {/* Live Silver Bar Waveform Visualizer */}
      <div
        className="h-24 rounded-xl bg-white/[0.025] backdrop-blur-md border border-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] px-3 py-3 flex items-center justify-between gap-[3px]"
        aria-label="Live audio waveform visualizer"
      >
        {waveformBars.map((val, idx) => {
          const clamped = Math.max(0.08, Math.min(1, val));
          const heightPct = Math.round(clamped * 100);
          return (
            <div
              key={idx}
              className="flex-1 h-full flex items-center justify-center"
            >
              <div
                className="w-full rounded-full transition-all duration-75"
                style={{
                  height: `${heightPct}%`,
                  background:
                    phase === 'listening'
                      ? `linear-gradient(180deg, rgba(255,255,255,${0.55 + clamped * 0.45}) 0%, rgba(160,172,192,${0.35 + clamped * 0.4}) 100%)`
                      : 'linear-gradient(180deg, rgba(210,218,232,0.5) 0%, rgba(110,120,138,0.28) 100%)',
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Acoustic Readouts */}
      <div className="space-y-3 pt-1">
        <div>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-slate-400">Audio Input Level</span>
            <span className="font-mono-hud text-slate-200 tabular-nums">
              {levelPct}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-slate-400 via-slate-200 to-white transition-all duration-75"
              style={{ width: `${Math.max(3, levelPct)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-white/[0.06]">
          <div>
            <div className="text-[11px] text-slate-500 uppercase tracking-[0.12em]">
              Recording Duration
            </div>
            <div className="font-mono-hud text-base text-slate-100 mt-0.5 tabular-nums">
              {formatDuration(durationSec)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-slate-500 uppercase tracking-[0.12em]">
              Recording Status
            </div>
            <div className="text-sm text-slate-200 font-medium mt-0.5">
              {statusText}
            </div>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="text-xs text-slate-200 bg-white/[0.05] border border-white/15 rounded-xl px-3 py-2 leading-relaxed"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={onStartRecording}
          disabled={phase === 'listening' || phase === 'processing'}
          className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-gradient-to-b from-slate-100 to-slate-300 text-[#050608] hover:from-white hover:to-slate-200 shadow-[0_6px_20px_-6px_rgba(255,255,255,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        >
          <Mic className="w-3.5 h-3.5 shrink-0" />
          <span>Start Recording</span>
        </button>

        <button
          type="button"
          onClick={onStopRecording}
          disabled={phase !== 'listening'}
          className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-xl text-[11px] sm:text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed vox-glass-subtle text-slate-200 hover:bg-white/[0.09] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <Square className="w-3.5 h-3.5 shrink-0 fill-current" />
          <span>Stop Recording</span>
        </button>
      </div>

      <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={phase === 'listening' || phase === 'processing'}
          className="flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Audio</span>
        </button>

        <button
          type="button"
          onClick={() => onRunSampleVoice('optimistic')}
          disabled={phase === 'listening' || phase === 'processing'}
          className="flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Volume2 className="w-3.5 h-3.5" />
          <span>Sample</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          title="Audio & Language Settings"
          className="flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Audio</span>
        </button>
      </div>
    </section>
  );
};
