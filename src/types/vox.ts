export type NavTab = 'home' | 'voice' | 'emotion' | 'history' | 'about' | 'settings';

export type EnginePhase = 'idle' | 'listening' | 'processing' | 'result';

export type EmotionKey = 'Happy' | 'Sad' | 'Angry' | 'Neutral' | 'Fearful';

export type NuancedEmotion =
  | 'sadness'
  | 'stress'
  | 'anger'
  | 'happiness'
  | 'confidence'
  | 'loneliness'
  | 'fear'
  | 'disappointment'
  | 'confusion'
  | 'neutral';

export interface MoodBoostPayload {
  nuancedEmotion: NuancedEmotion;
  emotionConfidence: number;
  heading: string;
  message: string;
  emoji: string;
}

export interface EmotionScores {
  happy: number;
  sad: number;
  angry: number;
  neutral: number;
  fearful: number;
}

export interface VoiceAnalysisRecord {
  id: string;
  timestamp: string;
  transcript: string;
  language: string;
  confidence: number;
  durationSec: number;
  dominantEmotion: EmotionKey;
  emotions: EmotionScores;
  toneSummary: string;
  moodBoost?: MoodBoostPayload;
  audioDataUrl?: string;
}

export interface VoxSettings {
  languageHint: string;
  selectedDeviceId: string;
  micSensitivity: number;
  autoPlayFeedback: boolean;
}
