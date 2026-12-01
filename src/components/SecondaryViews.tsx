import React from 'react';
import {
  Mic,
  Play,
  Trash2,
  ArrowRight,
  Copy,
  Sliders,
} from 'lucide-react';
import type {
  EmotionKey,
  NavTab,
  VoiceAnalysisRecord,
  VoxSettings,
} from '../types/vox';

interface HomeViewProps {
  history: VoiceAnalysisRecord[];
  onGoToVoice: () => void;
  onSelectRecord: (rec: VoiceAnalysisRecord) => void;
  onRunSample: (preset: 'optimistic' | 'reflective' | 'urgent' | 'calm') => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  history,
  onGoToVoice,
  onSelectRecord,
  onRunSample,
}) => {
  const latest = history[0] ?? null;

  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-10 lg:px-14 py-8 lg:py-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/[0.07]">
          <div>
            <div className="text-[11px] uppercase tracking-[0.28em] text-slate-400">
              VOX AI Overview
            </div>
            <h1 className="font-display text-3xl font-medium vox-silver-text mt-2 [text-wrap:balance]">
              Speech Intelligence &amp; Affective Telemetry
            </h1>
            <p className="text-sm text-slate-400 mt-2 max-w-xl font-light leading-relaxed">
              Capture live spoken audio, transcribe multilingual speech, and inspect nuanced vocal emotion across every session.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToVoice}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-b from-slate-100 to-slate-300 text-[#050608] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer hover:from-white hover:to-slate-200 transition-all"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Open Voice Studio</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="vox-glass rounded-2xl p-5">
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
              Analyzed Sessions
            </div>
            <div className="font-mono-hud text-3xl text-white mt-2 tabular-nums">
              {history.length}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Stored locally in browser
            </div>
          </div>

          <div className="vox-glass rounded-2xl p-5">
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
              Latest Dominant Affect
            </div>
            <div className="font-display text-2xl text-slate-100 mt-2">
              {latest ? latest.dominantEmotion : 'No Captures Yet'}
            </div>
            <div className="text-xs text-slate-500 mt-1 tabular-nums">
              {latest
                ? `${latest.language} · ${latest.confidence.toFixed(1)}% confidence`
                : 'Tap Open Voice Studio to begin'}
            </div>
          </div>

          <div className="vox-glass rounded-2xl p-5">
            <div className="text-[11px] uppercase tracking-[0.18em] text-slate-400">
              Quick Voice Samples
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Synthesize a spoken test clip and run real Gemini transcription &amp; emotion scoring.
            </p>
            <div className="flex flex-wrap gap-2 mt-3">
              {(['optimistic', 'reflective', 'urgent', 'calm'] as const).map(
                (preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onRunSample(preset)}
                    className="px-2.5 py-1 rounded-lg vox-glass-subtle text-[11px] text-slate-200 hover:text-white hover:border-white/25 capitalize cursor-pointer transition-colors"
                  >
                    {preset}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="vox-glass rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs uppercase tracking-[0.2em] text-slate-400 font-medium">
              Recent Voice Captures
            </h2>
            <button
              type="button"
              onClick={onGoToVoice}
              className="text-xs text-slate-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <span>New Capture</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {history.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              No voice recordings analyzed yet. Launch Voice Lab or trigger a voice sample above.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {history.slice(0, 5).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectRecord(item)}
                  className="w-full text-left py-3.5 flex items-center justify-between gap-4 hover:bg-white/[0.02] px-2 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-slate-100 truncate">
                      {item.transcript || '(Silent capture)'}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {new Date(item.timestamp).toLocaleString()} · {item.language} ·{' '}
                      {item.durationSec.toFixed(1)}s
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-medium text-slate-200">
                      {item.dominantEmotion}
                    </div>
                    <div className="font-mono-hud text-[11px] text-slate-400 tabular-nums">
                      {item.confidence.toFixed(1)}%
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface EmotionDeepViewProps {
  currentRecord: VoiceAnalysisRecord | null;
  history: VoiceAnalysisRecord[];
  onGoToVoice: () => void;
}

export const EmotionDeepView: React.FC<EmotionDeepViewProps> = ({
  currentRecord,
  history,
  onGoToVoice,
}) => {
  const emotionsList: EmotionKey[] = ['Happy', 'Sad', 'Angry', 'Neutral', 'Fearful'];

  const averages = emotionsList.map((label) => {
    const key = label.toLowerCase() as keyof VoiceAnalysisRecord['emotions'];
    if (history.length === 0) return { label, avg: 0 };
    const total = history.reduce((sum, item) => sum + (item.emotions[key] ?? 0), 0);
    return { label, avg: Math.round(total / history.length) };
  });

  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-10 lg:px-14 py-8 lg:py-10">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/[0.07]">
          <div>
            <div className="text-[11px] uppercase tracking-[0.28em] text-slate-400">
              Acoustic Affect Matrix
            </div>
            <h1 className="font-display text-3xl font-medium vox-silver-text mt-2">
              Emotion Analysis Telemetry
            </h1>
          </div>
          <button
            type="button"
            onClick={onGoToVoice}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl vox-glass-subtle text-xs text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Capture New Speech</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="vox-glass rounded-2xl p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Latest Capture Breakdown
            </h2>
            {currentRecord ? (
              <>
                <div className="text-lg font-display text-white">
                  Dominant: {currentRecord.dominantEmotion}
                </div>
                <p className="text-sm text-slate-300 font-light leading-relaxed">
                  &ldquo;{currentRecord.transcript || 'No spoken words detected'}&rdquo;
                </p>
                <p className="text-xs text-slate-400">{currentRecord.toneSummary}</p>
                <div className="space-y-3 pt-2">
                  {emotionsList.map((label) => {
                    const key = label.toLowerCase() as keyof VoiceAnalysisRecord['emotions'];
                    const val = currentRecord.emotions[key];
                    return (
                      <div key={label} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">{label}</span>
                          <span className="font-mono-hud text-slate-200 tabular-nums">
                            {val}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-slate-400 to-white"
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="py-12 text-sm text-slate-500">
                No active voice capture selected. Record speech in Voice Lab to inspect full emotional telemetry.
              </div>
            )}
          </div>

          <div className="vox-glass rounded-2xl p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-[0.2em] text-slate-400">
              Cumulative Profile ({history.length} Sessions)
            </h2>
            <div className="space-y-4 pt-2">
              {averages.map((item) => (
                <div key={item.label} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{item.label}</span>
                    <span className="font-mono-hud text-slate-300 tabular-nums">
                      {item.avg}% avg
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-slate-500 to-slate-200"
                      style={{ width: `${item.avg}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface HistoryViewProps {
  history: VoiceAnalysisRecord[];
  onLoadRecord: (rec: VoiceAnalysisRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
  onReplayRecord: (rec: VoiceAnalysisRecord) => void;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  onLoadRecord,
  onDeleteRecord,
  onClearHistory,
  onReplayRecord,
}) => {
  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-10 lg:px-14 py-8 lg:py-10">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/[0.07]">
          <div>
            <div className="text-[11px] uppercase tracking-[0.28em] text-slate-400">
              Archive
            </div>
            <h1 className="font-display text-3xl font-medium vox-silver-text mt-2">
              Voice Recognition History
            </h1>
          </div>
          {history.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="px-3.5 py-2 rounded-xl vox-glass-subtle text-xs text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              Clear All
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="vox-glass rounded-2xl p-12 text-center text-sm text-slate-400">
            Your voice capture archive is empty. Recordings analyzed in Voice Lab are saved here.
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((item) => (
              <div
                key={item.id}
                className="vox-glass rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{new Date(item.timestamp).toLocaleString()}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.language}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-200 font-medium">
                      {item.dominantEmotion}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-hud tabular-nums">
                      {item.confidence.toFixed(1)}%
                    </span>
                  </div>
                  <p className="text-sm text-slate-100 leading-relaxed">
                    {item.transcript || '(No discernible speech detected)'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.audioDataUrl && (
                    <button
                      type="button"
                      onClick={() => onReplayRecord(item)}
                      title="Replay audio"
                      className="w-8 h-8 rounded-lg vox-glass-subtle flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      navigator.clipboard?.writeText(item.transcript).catch(() => {})
                    }
                    title="Copy transcript"
                    className="w-8 h-8 rounded-lg vox-glass-subtle flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onLoadRecord(item)}
                    className="px-3 py-1.5 rounded-lg vox-glass-subtle text-xs text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
                  >
                    Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteRecord(item.id)}
                    title="Delete entry"
                    className="w-8 h-8 rounded-lg vox-glass-subtle flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface SettingsViewProps {
  settings: VoxSettings;
  audioDevices: MediaDeviceInfo[];
  onUpdateSettings: (next: Partial<VoxSettings>) => void;
  onRefreshDevices: () => void;
  onNavigate: (tab: NavTab) => void;
}

const LANGUAGES = [
  'Auto-detect',
  'English',
  'Spanish',
  'French',
  'German',
  'Japanese',
  'Korean',
  'Mandarin Chinese',
  'Hindi',
  'Portuguese',
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  audioDevices,
  onUpdateSettings,
  onRefreshDevices,
}) => {
  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-10 lg:px-14 py-8 lg:py-10">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="pb-5 border-b border-white/[0.07]">
          <div className="text-[11px] uppercase tracking-[0.28em] text-slate-400">
            Configuration
          </div>
          <h1 className="font-display text-3xl font-medium vox-silver-text mt-2">
            Audio &amp; Recognition Settings
          </h1>
        </div>

        <div className="vox-glass rounded-2xl p-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="mic-device-select"
                className="text-xs uppercase tracking-[0.16em] text-slate-300"
              >
                Microphone Input Source
              </label>
              <button
                type="button"
                onClick={onRefreshDevices}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Refresh Devices
              </button>
            </div>
            <select
              id="mic-device-select"
              value={settings.selectedDeviceId}
              onChange={(e) =>
                onUpdateSettings({ selectedDeviceId: e.target.value })
              }
              className="w-full rounded-xl bg-black/50 border border-white/10 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-white/30"
            >
              <option value="">System Default Microphone</option>
              {audioDevices.map((dev, i) => (
                <option key={dev.deviceId || i} value={dev.deviceId}>
                  {dev.label || `Audio Input ${i + 1}`}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="lang-hint-select"
              className="text-xs uppercase tracking-[0.16em] text-slate-300 block"
            >
              Speech Language Detection
            </label>
            <select
              id="lang-hint-select"
              value={settings.languageHint}
              onChange={(e) =>
                onUpdateSettings({ languageHint: e.target.value })
              }
              className="w-full rounded-xl bg-black/50 border border-white/10 px-3.5 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-white/30"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <div className="flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.16em] text-slate-300 flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-slate-400" />
                <span>Visualizer Gain Sensitivity</span>
              </span>
              <span className="font-mono-hud text-xs text-slate-200 tabular-nums">
                {settings.micSensitivity.toFixed(1)}x
              </span>
            </div>
            <input
              type="range"
              min="0.5"
              max="2.5"
              step="0.1"
              value={settings.micSensitivity}
              onChange={(e) =>
                onUpdateSettings({ micSensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-slate-200 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

interface AboutViewProps {
  onGoToVoice: () => void;
  onOpenSettings: () => void;
}

export const AboutView: React.FC<AboutViewProps> = ({
  onGoToVoice,
  onOpenSettings,
}) => {
  return (
    <div className="flex-1 overflow-y-auto px-6 sm:px-10 lg:px-14 py-8 lg:py-12">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="pb-6 border-b border-white/[0.07]">
          <div className="text-[11px] uppercase tracking-[0.28em] text-slate-400">
            Architecture &amp; Philosophy
          </div>
          <h1 className="font-display text-3xl font-light uppercase tracking-[0.14em] vox-silver-text mt-3">
            VOX AI — Neural Acoustic Intelligence
          </h1>
          <p className="text-sm text-slate-400 mt-3 max-w-2xl font-light leading-relaxed">
            Built to perceive both spoken language and the subtle emotional cadence beneath it. VOX AI combines real-time spectral capture with verbatim speech transcription and affective prosody classification.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="vox-glass rounded-2xl p-6 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400">
              01 · Capture
            </div>
            <h2 className="font-display text-base font-medium text-white">
              Spectral Field Analysis
            </h2>
            <p className="text-xs text-slate-400 font-light leading-relaxed">
              Live 48 kHz Web Audio frequency decomposition drives the metallic particle field and waveform bars in real time.
            </p>
          </div>

          <div className="vox-glass rounded-2xl p-6 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400">
              02 · Transcription
            </div>
            <h2 className="font-display text-base font-medium text-white">
              Multilingual Decoding
            </h2>
            <p className="text-xs text-slate-400 font-light leading-relaxed">
              Verbatim acoustic speech-to-text across languages with confidence scoring and instant audio playback verification.
            </p>
          </div>

          <div className="vox-glass rounded-2xl p-6 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.22em] text-slate-400">
              03 · Affect
            </div>
            <h2 className="font-display text-base font-medium text-white">
              Five-Axis Emotion Matrix
            </h2>
            <p className="text-xs text-slate-400 font-light leading-relaxed">
              Evaluates vocal tone, pace, and linguistic cues across Happy, Neutral, Sad, Angry, and Fearful dimensions.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onGoToVoice}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-b from-slate-100 to-slate-300 text-[#050608] text-xs font-medium cursor-pointer hover:from-white hover:to-slate-200 transition-all"
          >
            <Mic className="w-3.5 h-3.5" />
            <span>Enter Voice Lab</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl vox-glass-subtle text-xs text-slate-200 hover:text-white cursor-pointer transition-all"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Configure Microphone &amp; Language</span>
          </button>
        </div>
      </div>
    </div>
  );
};
