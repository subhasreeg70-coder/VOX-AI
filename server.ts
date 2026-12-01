import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Snapshot host-injected environment variables before loading local .env files
const INITIAL_HOST_ENV = {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
};

const PLACEHOLDER_API_KEYS = new Set([
  '',
  'MY_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY_HERE',
  'YOUR_API_KEY',
  'YOUR_API_KEY_HERE',
  'GEMINI_API_KEY',
  'REPLACE_ME',
  'INSERT_API_KEY_HERE',
  'UNDEFINED',
  'NULL',
]);

interface CachedEnvFile {
  mtimeMs: number;
  parsed: Record<string, string>;
}

const envFileCache = new Map<string, CachedEnvFile>();

function readEnvFileDynamic(filePath: string): Record<string, string> {
  try {
    const stat = fs.statSync(filePath);
    const cached = envFileCache.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.parsed;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    const parsed = dotenv.parse(content);
    envFileCache.set(filePath, { mtimeMs: stat.mtimeMs, parsed });
    return parsed;
  } catch {
    envFileCache.delete(filePath);
    return {};
  }
}

function sanitizeApiKey(raw: string | undefined): string | null {
  if (typeof raw !== 'string') return null;
  let cleaned = raw.trim();
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  if (!cleaned || PLACEHOLDER_API_KEYS.has(cleaned.toUpperCase())) {
    return null;
  }
  return cleaned;
}

function isVertexExpressKey(_apiKey: string): boolean {
  const envFlag = (process.env.GOOGLE_GENAI_USE_VERTEXAI ?? '').trim().toLowerCase();
  return envFlag === 'true';
}

export interface ApiKeyResolution {
  apiKey: string | null;
  configured: boolean;
  authMode: 'vertex-express' | 'gemini-api' | 'none';
  source:
    | 'process.env.GEMINI_API_KEY'
    | '.env.local (GEMINI_API_KEY)'
    | '.env (GEMINI_API_KEY)'
    | 'process.env.GOOGLE_API_KEY'
    | '.env.local (GOOGLE_API_KEY)'
    | '.env (GOOGLE_API_KEY)'
    | 'none';
  keyLength: number;
}

let lastLoggedStatusSignature = '';

function logApiKeyDiagnostics(res: ApiKeyResolution, context: string): void {
  const signature = `${res.configured}:${res.authMode}:${res.source}:${res.keyLength}`;
  if (signature === lastLoggedStatusSignature && context !== 'startup') {
    return;
  }
  lastLoggedStatusSignature = signature;
  console.log(
    `[VOX AI Config] (${context}) GEMINI_API_KEY configured=${res.configured}, authMode="${res.authMode}", source="${res.source}", length=${res.keyLength}`
  );
}

function resolveGeminiApiKey(logContext = 'runtime'): ApiKeyResolution {
  const searchDirs = Array.from(new Set([__dirname, process.cwd()]));
  const envLocalMerged: Record<string, string> = {};
  const envBaseMerged: Record<string, string> = {};

  for (const dir of searchDirs) {
    Object.assign(envBaseMerged, readEnvFileDynamic(path.join(dir, '.env')));
    Object.assign(envLocalMerged, readEnvFileDynamic(path.join(dir, '.env.local')));
  }

  // Sync non-secret env vars such as PORT if not already set in process.env
  for (const [k, v] of Object.entries({ ...envBaseMerged, ...envLocalMerged })) {
    if (k !== 'GEMINI_API_KEY' && k !== 'GOOGLE_API_KEY' && process.env[k] === undefined) {
      process.env[k] = v;
    }
  }

  const candidates: Array<{
    raw: string | undefined;
    source: ApiKeyResolution['source'];
  }> = [
    { raw: INITIAL_HOST_ENV.GEMINI_API_KEY, source: 'process.env.GEMINI_API_KEY' },
    { raw: envLocalMerged.GEMINI_API_KEY, source: '.env.local (GEMINI_API_KEY)' },
    { raw: envBaseMerged.GEMINI_API_KEY, source: '.env (GEMINI_API_KEY)' },
    { raw: process.env.GEMINI_API_KEY, source: 'process.env.GEMINI_API_KEY' },
    { raw: INITIAL_HOST_ENV.GOOGLE_API_KEY, source: 'process.env.GOOGLE_API_KEY' },
    { raw: envLocalMerged.GOOGLE_API_KEY, source: '.env.local (GOOGLE_API_KEY)' },
    { raw: envBaseMerged.GOOGLE_API_KEY, source: '.env (GOOGLE_API_KEY)' },
    { raw: process.env.GOOGLE_API_KEY, source: 'process.env.GOOGLE_API_KEY' },
  ];

  for (const candidate of candidates) {
    const valid = sanitizeApiKey(candidate.raw);
    if (valid) {
      const result: ApiKeyResolution = {
        apiKey: valid,
        configured: true,
        authMode: isVertexExpressKey(valid) ? 'vertex-express' : 'gemini-api',
        source: candidate.source,
        keyLength: valid.length,
      };
      logApiKeyDiagnostics(result, logContext);
      return result;
    }
  }

  const missing: ApiKeyResolution = {
    apiKey: null,
    configured: false,
    authMode: 'none',
    source: 'none',
    keyLength: 0,
  };
  logApiKeyDiagnostics(missing, logContext);
  return missing;
}

const initialKeyCheck = resolveGeminiApiKey('startup');
void initialKeyCheck;

const PORT = Number(process.env.PORT) || 3000;

function buildMissingKeyMessage(): string {
  const isCloudContainer = Boolean(
    process.env.K_SERVICE ||
      process.env.CLOUD_RUN_JOB ||
      process.env.AI_STUDIO_RUNTIME
  );
  if (isCloudContainer) {
    return 'GEMINI_API_KEY is not configured in the server runtime. Please add GEMINI_API_KEY in Settings > Secrets and restart or redeploy the app.';
  }
  return 'GEMINI_API_KEY is not configured. Open .env.local in the project root, set GEMINI_API_KEY=your_api_key_here, and save — the server detects it automatically without restarting.';
}

function getAiClient(): GoogleGenAI {
  const { apiKey, authMode } = resolveGeminiApiKey('request');
  if (!apiKey) {
    throw new Error(buildMissingKeyMessage());
  }
  if (authMode === 'vertex-express') {
    return new GoogleGenAI({
      vertexai: true,
      apiKey,
    });
  }
  return new GoogleGenAI({
    vertexai: false,
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Raw message is already plain text
  }
  return raw || fallback;
}

function isQuotaExceededError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('"code":429') ||
    msg.includes('Quota exceeded')
  );
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg.includes('Quota exceeded') || msg.includes('per day')) {
    return false;
  }
  return (
    msg.includes('"code":503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand')
  );
}

async function callWithRetry<T>(
  fn: () => Promise<T>,
  maxAttempts = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientError(err)) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function isModelUnavailableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const name = err instanceof Error ? err.name : '';
  return (
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    msg.includes('aborted') ||
    msg.includes('timed out') ||
    msg.includes('"code":404') ||
    msg.includes('"code":403') ||
    msg.includes('"code":400') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('PERMISSION_DENIED') ||
    msg.includes('INVALID_ARGUMENT') ||
    msg.includes('is not found') ||
    msg.includes('not supported') ||
    msg.includes('Publisher Model')
  );
}

function buildThinkingConfig(model: string): Record<string, unknown> {
  if (model.startsWith('gemini-3') || model.startsWith('gemini-4')) {
    return { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } };
  }
  return {};
}

async function generateWithTextModelFallback(
  ai: GoogleGenAI,
  buildRequest: (model: string) => Parameters<GoogleGenAI['models']['generateContent']>[0]
) {
  const models = ai.vertexai
    ? ['gemini-3.8-flash', 'gemini-3.1-flash-lite']
    : ['gemini-3.8-flash', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen'];
  let lastErr: unknown;
  for (let i = 0; i < models.length; i++) {
    const model = models[i];
    try {
      return await callWithRetry(() => {
        const req = buildRequest(model);
        return ai.models.generateContent({
          ...req,
          config: {
            ...req.config,
            abortSignal: req.config?.abortSignal ?? AbortSignal.timeout(15000),
          },
        });
      });
    } catch (err) {
      lastErr = err;
      const canFallback =
        i < models.length - 1 &&
        (isQuotaExceededError(err) ||
          isTransientError(err) ||
          isModelUnavailableError(err));
      if (canFallback) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function normalizeAudioMimeType(
  rawMimeType: string | undefined,
  audioBase64?: string
): string {
  const base = (rawMimeType ?? '').split(';')[0].trim().toLowerCase();
  if (base === 'audio/x-wav') return 'audio/wav';
  if (base === 'audio/mpeg') return 'audio/mp3';
  if (base === 'audio/x-m4a' || base === 'audio/m4a' || base === 'video/mp4') {
    return 'audio/mp4';
  }
  if (base.startsWith('audio/')) return base;

  if (audioBase64) {
    try {
      const head = Buffer.from(audioBase64.slice(0, 32), 'base64');
      const ascii = head.toString('ascii');
      if (ascii.startsWith('RIFF')) return 'audio/wav';
      if (ascii.startsWith('ID3') || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0)) {
        return 'audio/mp3';
      }
      if (ascii.startsWith('OggS')) return 'audio/ogg';
      if (ascii.startsWith('fLaC')) return 'audio/flac';
      if (ascii.slice(4, 8) === 'ftyp') return 'audio/mp4';
    } catch {
      // Ignore header inspection failure
    }
  }
  return 'audio/webm';
}

interface EmotionBreakdown {
  happy: number;
  sad: number;
  angry: number;
  neutral: number;
  fearful: number;
}

function normalizeEmotions(raw: Partial<EmotionBreakdown> | undefined): {
  emotions: EmotionBreakdown;
  dominantEmotion: 'Happy' | 'Sad' | 'Angry' | 'Neutral' | 'Fearful';
} {
  const clamp = (val: unknown) => {
    const num = typeof val === 'number' && Number.isFinite(val) ? val : 0;
    return Math.max(0, Math.min(100, num));
  };

  const vals = {
    happy: clamp(raw?.happy),
    sad: clamp(raw?.sad),
    angry: clamp(raw?.angry),
    neutral: clamp(raw?.neutral),
    fearful: clamp(raw?.fearful),
  };

  const sum = vals.happy + vals.sad + vals.angry + vals.neutral + vals.fearful;
  if (sum <= 0) {
    vals.neutral = 100;
  } else {
    vals.happy = Math.round((vals.happy / sum) * 100);
    vals.sad = Math.round((vals.sad / sum) * 100);
    vals.angry = Math.round((vals.angry / sum) * 100);
    vals.fearful = Math.round((vals.fearful / sum) * 100);
    vals.neutral = Math.max(
      0,
      100 - (vals.happy + vals.sad + vals.angry + vals.fearful)
    );
  }

  const entries: Array<['Happy' | 'Sad' | 'Angry' | 'Neutral' | 'Fearful', number]> = [
    ['Happy', vals.happy],
    ['Sad', vals.sad],
    ['Angry', vals.angry],
    ['Neutral', vals.neutral],
    ['Fearful', vals.fearful],
  ];
  entries.sort((a, b) => b[1] - a[1]);

  return {
    emotions: vals,
    dominantEmotion: entries[0][0],
  };
}

type NuancedEmotion =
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

interface MoodBoostPayload {
  nuancedEmotion: NuancedEmotion;
  emotionConfidence: number;
  heading: string;
  message: string;
  emoji: string;
}

const VALID_NUANCED_EMOTIONS = new Set<NuancedEmotion>([
  'sadness',
  'stress',
  'anger',
  'happiness',
  'confidence',
  'loneliness',
  'fear',
  'disappointment',
  'confusion',
  'neutral',
]);

const EMOTION_PRESETS: Record<
  NuancedEmotion,
  {
    emoji: string;
    headings: string[];
    messages: string[];
  }
> = {
  sadness: {
    emoji: '💙',
    headings: [
      'A little reminder for you 💙',
      'A moment of kindness 💙',
      'Be gentle with yourself 💙',
    ],
    messages: [
      'Things may feel heavy right now. Please remember that you are important, and you deserve kindness and patience—especially on the difficult days. Be gentle with yourself. 💙',
      'Even when today feels quiet or weighed down, your worth has not changed a bit. Take all the softness and rest you need right now. 💙',
      'Heavy moments are real, and there is no rush to push past them. Give yourself the same warmth and grace you so readily offer others. 💙',
      'You do not have to carry every thought all at once. Pausing to breathe and care for yourself today is more than enough. 💙',
    ],
  },
  stress: {
    emoji: '✨',
    headings: [
      'You deserve to hear this ✨',
      'A calm pause for you ✨',
      'A little reminder for you ✨',
    ],
    messages: [
      "Take a slow, steady breath. You don't have to solve everything today—one small step is enough, and you're handling more than you realize. ✨",
      "Pause your shoulders for just a second. You don't need to carry tomorrow's tasks in this single moment; one calm breath at a time is plenty. ✨",
      'When a lot is asking for your attention, remember you are allowed to pace yourself. Doing what you reasonably can today truly counts. ✨',
      'Even small, quiet progress matters when things feel busy. Give yourself permission to slow down and take the next gentle step. ✨',
    ],
  },
  anger: {
    emoji: '🌿',
    headings: [
      'A moment of space for you 🌿',
      'Your feelings matter 🌿',
      'A gentle pause 🌿',
    ],
    messages: [
      "It's okay to feel frustrated—your feelings are valid. Give yourself a little breathing room; you don't have to respond to everything immediately. 🌿",
      'Frustration often shows how deeply you care about fairness or clarity. Stepping back for a quiet breath is a kind gift to yourself. 🌿',
      "You're allowed to feel upset when things push your limits. Take a calm moment for yourself first—your peace of mind matters. 🌿",
      'Nothing requires an instant answer when tension runs high. Unclench your jaw, take a slow breath, and give yourself space to reset. 🌿',
    ],
  },
  happiness: {
    emoji: '☀️',
    headings: [
      'Your daily encouragement ☀️',
      'Celebrating this moment ☀️',
      'You deserve to hear this ☀️',
    ],
    messages: [
      'Your warmth and joy come right through! Savor these bright little moments—you truly deserve days that make you smile like this. ☀️',
      'There is such a lovely lightness in your voice right now. Hold onto this good energy and let yourself enjoy every bit of it. ☀️',
      'Hearing genuine brightness in your words is wonderful. May this uplifting spark stay with you and color the rest of your day. ☀️',
      'Moments that lift your spirits are worth celebrating fully. Keep soaking in the good—you deserve every reason to smile today. ☀️',
    ],
  },
  confidence: {
    emoji: '⭐',
    headings: [
      'You deserve to hear this ⭐',
      'Your daily encouragement ⭐',
      'A bright reminder for you ⭐',
    ],
    messages: [
      'Look at you showing up with clarity and purpose! Your effort, courage, and determination are worth celebrating—keep trusting your stride. ⭐',
      'The steadiness and drive in your words stand out clearly. Every bit of preparation and heart you bring is building something meaningful. ⭐',
      'Showing up with intention takes real strength. Keep backing yourself—your focus and capability speak volumes. ⭐',
      'Your momentum and self-belief shine through. Take pride in how thoughtfully you are stepping forward today. ⭐',
    ],
  },
  loneliness: {
    emoji: '💛',
    headings: [
      'A little reminder for you 💛',
      'A moment of kindness 💛',
      'You matter deeply 💛',
    ],
    messages: [
      'You matter more than you may realize right now. Your presence makes a real difference, and you deserve genuine connection, care, and warmth. 💛',
      'Quiet stretches can feel isolating, yet your voice, thoughts, and story truly matter. You are worthy of meaningful warmth and belonging. 💛',
      'Even in moments that feel distant from others, you are deserving of kindness, thoughtful company, and gentle care—starting right here. 💛',
      'Your perspective and presence bring something irreplaceable to the world. Please treat yourself with extra warmth tonight. 💛',
    ],
  },
  fear: {
    emoji: '🌷',
    headings: [
      'A moment of kindness 🌷',
      'Gentle courage for you 🌷',
      'A little reminder for you 🌷',
    ],
    messages: [
      "It's okay to feel nervous. Courage doesn't mean having zero fear—it means taking things one small, steady step at a time. You've got this. 🌷",
      'Feeling uncertain before something important is completely natural. Take a grounding breath and trust the care you bring into this moment. 🌷',
      "You don't need to feel fearless to move forward gently. One calm breath and one manageable step at a time is real bravery. 🌷",
      'Even when nerves show up, your resilience is still right there beside them. Go at your own pace and be kind to yourself. 🌷',
    ],
  },
  disappointment: {
    emoji: '🌈',
    headings: [
      'A little reminder for you 🌈',
      'You deserve to hear this 🌈',
      'A moment of kindness 🌈',
    ],
    messages: [
      "One difficult moment or setback doesn't define you. You still have so many open possibilities ahead—give yourself grace and time to regroup. 🌈",
      'It makes sense to feel let down when something you cared about went differently. Your effort still counts, and new doors remain open ahead. 🌈',
      'Setbacks sting because you genuinely cared and tried. Rest for a moment without judging yourself—your story stretches far beyond today. 🌈',
      'A single chapter turning out unexpectedly never erases your strengths. Take time to recharge before choosing your next step. 🌈',
    ],
  },
  confusion: {
    emoji: '🌱',
    headings: [
      'One step at a time 🌱',
      'A little reminder for you 🌱',
      'A moment of clarity 🌱',
    ],
    messages: [
      "You don't need to have all the answers right now. Take your time, breathe, and let clarity come together one small piece at a time. 🌱",
      'Not knowing the whole path yet is a normal part of figuring things out. Give yourself permission to explore one simple question first. 🌱',
      'Clarity rarely arrives all at once, and that is completely okay. Pause, breathe, and trust yourself to sort things out step by step. 🌱',
      'When thoughts feel tangled, slowing down is wiser than rushing. Focus only on the clearest tiny next step in front of you. 🌱',
    ],
  },
  neutral: {
    emoji: '💫',
    headings: [
      'A little reminder for you 💫',
      'You deserve to hear this ✨',
      'Your daily encouragement ☀️',
    ],
    messages: [
      'Just a little reminder: you deserve respect, kindness, peace of mind, and good moments in your day. Never forget how much you matter. 💫',
      'Thank you for sharing your voice today. May the hours ahead bring you steady calm, small joys, and moments you genuinely appreciate. 💫',
      'Amidst everything on your plate today, remember to save a little appreciation for how far you have already come. ✨',
      'Here is a quiet note of encouragement for your day: your effort, thoughtfulness, and presence are genuinely worth appreciating. 💫',
    ],
  },
};

const DISALLOWED_BOOST_PATTERNS = [
  /everything will definitely be okay/i,
  /everything is guaranteed to be fine/i,
  /i know exactly how you feel/i,
  /as a fellow human/i,
  /you('re| are) overreacting/i,
  /stop feeling/i,
  /just get over it/i,
];

function mapDominantToNuanced(
  dominant: 'Happy' | 'Sad' | 'Angry' | 'Neutral' | 'Fearful'
): NuancedEmotion {
  switch (dominant) {
    case 'Happy':
      return 'happiness';
    case 'Sad':
      return 'sadness';
    case 'Angry':
      return 'anger';
    case 'Fearful':
      return 'fear';
    default:
      return 'neutral';
  }
}

function sanitizeMoodBoost(
  raw: {
    nuancedEmotion?: string;
    emotionConfidence?: number;
    heading?: string;
    message?: string;
  },
  fallbackDominant: 'Happy' | 'Sad' | 'Angry' | 'Neutral' | 'Fearful',
  previousMessages: string[] = []
): MoodBoostPayload {
  const conf =
    typeof raw.emotionConfidence === 'number' && Number.isFinite(raw.emotionConfidence)
      ? Math.max(0, Math.min(100, Math.round(raw.emotionConfidence)))
      : 75;

  const candidateEmotion = (raw.nuancedEmotion ?? '').trim().toLowerCase() as NuancedEmotion;
  // If emotional signal confidence is low (< 55), gently use neutral-positive tone instead of guessing
  const resolvedEmotion: NuancedEmotion =
    conf < 55
      ? 'neutral'
      : VALID_NUANCED_EMOTIONS.has(candidateEmotion)
        ? candidateEmotion
        : mapDominantToNuanced(fallbackDominant);

  const preset = EMOTION_PRESETS[resolvedEmotion];
  const prevSet = new Set(previousMessages.map((m) => m.trim().toLowerCase()));

  const rawMsg = (raw.message ?? '').trim();
  const hasDisallowed = DISALLOWED_BOOST_PATTERNS.some((re) => re.test(rawMsg));
  const isDuplicate = rawMsg.length > 0 && prevSet.has(rawMsg.toLowerCase());
  const validAiMsg =
    rawMsg.length >= 28 &&
    rawMsg.length <= 280 &&
    !hasDisallowed &&
    !isDuplicate;

  let finalMessage = rawMsg;
  if (!validAiMsg) {
    const unseen = preset.messages.filter(
      (m) => !prevSet.has(m.trim().toLowerCase())
    );
    const pool = unseen.length > 0 ? unseen : preset.messages;
    finalMessage = pool[Math.floor(Math.random() * pool.length)];
  }

  const rawHeading = (raw.heading ?? '').trim();
  const finalHeading =
    rawHeading.length >= 8 && rawHeading.length <= 54
      ? rawHeading
      : preset.headings[Math.floor(Math.random() * preset.headings.length)];

  return {
    nuancedEmotion: resolvedEmotion,
    emotionConfidence: conf,
    heading: finalHeading,
    message: finalMessage,
    emoji: preset.emoji,
  };
}

const MOOD_BOOST_PROMPT_RULES = `
Mood Boost & Multimodal Emotion Rules:
- Weigh BOTH vocal acoustics AND the actual meaning of the spoken words together:
  * If the speaker says something positive (e.g. "I'm happy", gratitude, excitement) in a soft or quiet voice, classify as "happiness" or "confidence" rather than mistaking quietness for sadness.
  * If the speaker sounds energetic or fast-paced while expressing worry, pressure, or fear, honor their words ("stress" or "fear").
- Choose nuancedEmotion from: "sadness", "stress", "anger", "happiness", "confidence", "loneliness", "fear", "disappointment", "confusion", "neutral".
- Score emotionConfidence (0-100). If emotionConfidence < 55 (uncertain or subtle emotional cue), set nuancedEmotion to "neutral" and write a warm, gentle appreciation-based message rather than guessing.
- Write moodBoostHeading (3-6 warm words + 1 gentle emoji, e.g. "A little reminder for you 💙", "You deserve to hear this ✨", "A moment of kindness 🌷", "Your daily encouragement ☀️").
- Write moodBoostMessage (20-38 words, 1-2 short natural sentences + 1 fitting emoji):
  * Warm, genuine, supportive, and subtly personalized to the speaker's actual spoken topic when appropriate.
  * Never sound robotic, preachy, dramatic, judgmental, or dismissive.
  * Never imply the speaker is weak, overreacting, or should stop feeling how they feel.
  * Never make false guarantees like "everything will definitely be okay".
  * Never pretend to be a human or claim "I know exactly how you feel".`;

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    const keyInfo = resolveGeminiApiKey('health');
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      modelReady: keyInfo.configured,
      keyConfigured: keyInfo.configured,
      authMode: keyInfo.authMode,
      keySource: keyInfo.source,
      engine:
        keyInfo.authMode === 'vertex-express'
          ? 'vertex-express (gemini-2.5-flash)'
          : 'gemini-3.5-transcribe + gemini-4-hydrogen',
    });
  });

  app.post('/api/analyze-voice', async (req, res) => {
    try {
      const { audioBase64, mimeType, languageHint, durationSec } = req.body ?? {};

      if (!audioBase64 || typeof audioBase64 !== 'string') {
        res.status(400).json({ error: 'Missing base64 audio payload.' });
        return;
      }

      const cleanMime = normalizeAudioMimeType(mimeType, audioBase64);
      const ai = getAiClient();

      const audioPart = {
        inlineData: {
          mimeType: cleanMime,
          data: audioBase64,
        },
      };

      const transcribePrompt =
        languageHint && languageHint !== 'Auto-detect'
          ? `Transcribe the spoken audio verbatim. Expected language: ${languageHint}. If the audio contains only silence or background noise with no discernible speech, respond with exactly "[NO_SPEECH]".`
          : 'Transcribe the spoken audio verbatim in its original language. If the audio contains only silence or background noise with no discernible speech, respond with exactly "[NO_SPEECH]".';

      let transcriptionText: string | null = null;
      if (!ai.vertexai) {
        try {
          const transcriptionResponse = await ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [audioPart, { text: transcribePrompt }],
            },
            config: {
              abortSignal: AbortSignal.timeout(4500),
            },
          });
          transcriptionText = (transcriptionResponse.text ?? '').trim();
        } catch {
          transcriptionText = null;
        }
      }

      const safeParseJsonObject = <T extends Record<string, unknown>>(
        raw: string | undefined
      ): Partial<T> => {
        const cleaned = (raw ?? '{}')
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        try {
          return JSON.parse(cleaned || '{}') as Partial<T>;
        } catch {
          const match = cleaned.match(/\{[\s\S]*\}/);
          if (match) {
            try {
              return JSON.parse(match[0]) as Partial<T>;
            } catch {
              return {};
            }
          }
          return {};
        }
      };

      if (transcriptionText === null) {
        const hintClause =
          languageHint && languageHint !== 'Auto-detect'
            ? `Expected spoken language: ${languageHint}.`
            : 'Detect the primary spoken language automatically.';

        const combinedResponse = await generateWithTextModelFallback(
          ai,
          (model) => ({
            model,
            contents: {
              parts: [
                audioPart,
                {
                  text: `Listen to the attached spoken audio carefully. ${hintClause}
If there is only silence or background noise with no discernible speech, set hasSpeech to false and transcript to "".
Otherwise set hasSpeech to true, transcribe the spoken audio verbatim in its original language, identify the primary language name, score speech recognition confidence (65-99), estimate percentage breakdown across happy, sad, angry, neutral, fearful summing to 100 (weighing BOTH spoken meaning and vocal tone), and provide a concise 1-sentence vocal tone observation (max 18 words).
${MOOD_BOOST_PROMPT_RULES}`,
                },
              ],
            },
            config: {
              ...buildThinkingConfig(model),
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  hasSpeech: { type: Type.BOOLEAN },
                  transcript: { type: Type.STRING },
                  language: { type: Type.STRING },
                  confidence: { type: Type.NUMBER },
                  emotions: {
                    type: Type.OBJECT,
                    properties: {
                      happy: { type: Type.NUMBER },
                      sad: { type: Type.NUMBER },
                      angry: { type: Type.NUMBER },
                      neutral: { type: Type.NUMBER },
                      fearful: { type: Type.NUMBER },
                    },
                  },
                  toneSummary: { type: Type.STRING },
                  nuancedEmotion: { type: Type.STRING },
                  emotionConfidence: { type: Type.NUMBER },
                  moodBoostHeading: { type: Type.STRING },
                  moodBoostMessage: { type: Type.STRING },
                },
              },
            },
          })
        );

        const combined = safeParseJsonObject<{
          hasSpeech: boolean;
          transcript: string;
          language: string;
          confidence: number;
          emotions: Partial<EmotionBreakdown>;
          toneSummary: string;
          nuancedEmotion: string;
          emotionConfidence: number;
          moodBoostHeading: string;
          moodBoostMessage: string;
        }>(combinedResponse.text);

        const transcriptText = (combined.transcript ?? '').trim();
        const hasSpeech =
          combined.hasSpeech !== false &&
          transcriptText.length > 0 &&
          transcriptText !== '[NO_SPEECH]';

        if (!hasSpeech) {
          res.json({
            transcript: '',
            language:
              languageHint && languageHint !== 'Auto-detect'
                ? languageHint
                : 'Undetected',
            confidence: 0,
            durationSec: typeof durationSec === 'number' ? durationSec : 0,
            dominantEmotion: 'Neutral',
            emotions: {
              happy: 0,
              sad: 0,
              angry: 0,
              neutral: 100,
              fearful: 0,
            },
            toneSummary: 'No discernible speech detected in the recorded audio.',
            moodBoost: sanitizeMoodBoost(
              { nuancedEmotion: 'neutral', emotionConfidence: 0 },
              'Neutral'
            ),
          });
          return;
        }

        const { emotions, dominantEmotion } = normalizeEmotions(combined.emotions);
        const confidence =
          typeof combined.confidence === 'number' &&
          Number.isFinite(combined.confidence)
            ? Math.max(1, Math.min(99.9, Number(combined.confidence.toFixed(1))))
            : 94.5;

        const moodBoost = sanitizeMoodBoost(
          {
            nuancedEmotion: combined.nuancedEmotion,
            emotionConfidence: combined.emotionConfidence,
            heading: combined.moodBoostHeading,
            message: combined.moodBoostMessage,
          },
          dominantEmotion
        );

        res.json({
          transcript: transcriptText,
          language: combined.language?.trim() || 'English',
          confidence,
          durationSec: typeof durationSec === 'number' ? durationSec : 0,
          dominantEmotion,
          emotions,
          toneSummary:
            combined.toneSummary?.trim() ||
            `Vocal cadence aligns primarily with a ${dominantEmotion.toLowerCase()} emotional register.`,
          moodBoost,
        });
        return;
      }

      const hasSpeech =
        transcriptionText.length > 0 && transcriptionText !== '[NO_SPEECH]';
      const transcript = hasSpeech ? transcriptionText : '';

      if (!hasSpeech) {
        res.json({
          transcript: '',
          language:
            languageHint && languageHint !== 'Auto-detect'
              ? languageHint
              : 'Undetected',
          confidence: 0,
          durationSec: typeof durationSec === 'number' ? durationSec : 0,
          dominantEmotion: 'Neutral',
          emotions: {
            happy: 0,
            sad: 0,
            angry: 0,
            neutral: 100,
            fearful: 0,
          },
          toneSummary: 'No discernible speech detected in the recorded audio.',
          moodBoost: sanitizeMoodBoost(
            { nuancedEmotion: 'neutral', emotionConfidence: 0 },
            'Neutral'
          ),
        });
        return;
      }

      const analysisPrompt = `Analyze the attached spoken audio together with its verbatim transcript below.
Transcript: "${transcript}"

Evaluate BOTH the acoustic vocal qualities (pitch, pace, energy, tremor, warmth) AND the semantic meaning of the spoken words to determine:
1. The primary spoken language name (e.g. "English", "Tamil", "Spanish", "French", "Japanese").
2. Speech recognition confidence score from 65 to 99 based on audio clarity.
3. Percentage breakdown across the 5 target emotions (happy, sad, angry, neutral, fearful) that sum to 100.
4. A concise 1-sentence observation of the speaker's vocal tone and emotional inflection (maximum 18 words).
${MOOD_BOOST_PROMPT_RULES}`;

      const analysisSchema = {
        type: Type.OBJECT,
        properties: {
          language: {
            type: Type.STRING,
            description: 'Detected spoken language name.',
          },
          confidence: {
            type: Type.NUMBER,
            description: 'Speech recognition confidence percentage from 0 to 100.',
          },
          emotions: {
            type: Type.OBJECT,
            properties: {
              happy: { type: Type.NUMBER },
              sad: { type: Type.NUMBER },
              angry: { type: Type.NUMBER },
              neutral: { type: Type.NUMBER },
              fearful: { type: Type.NUMBER },
            },
          },
          toneSummary: {
            type: Type.STRING,
            description: 'Brief one-sentence observation of vocal tone and emotion.',
          },
          nuancedEmotion: { type: Type.STRING },
          emotionConfidence: { type: Type.NUMBER },
          moodBoostHeading: { type: Type.STRING },
          moodBoostMessage: { type: Type.STRING },
        },
      };

      let analysisResponse;
      try {
        analysisResponse = await generateWithTextModelFallback(ai, (model) => ({
          model,
          contents: {
            parts: [audioPart, { text: analysisPrompt }],
          },
          config: {
            ...buildThinkingConfig(model),
            responseMimeType: 'application/json',
            responseSchema: analysisSchema,
          },
        }));
      } catch {
        analysisResponse = await generateWithTextModelFallback(ai, (model) => ({
          model,
          contents: analysisPrompt,
          config: {
            ...buildThinkingConfig(model),
            responseMimeType: 'application/json',
            responseSchema: analysisSchema,
          },
        }));
      }

      const parsed = safeParseJsonObject<{
        language: string;
        confidence: number;
        emotions: Partial<EmotionBreakdown>;
        toneSummary: string;
        nuancedEmotion: string;
        emotionConfidence: number;
        moodBoostHeading: string;
        moodBoostMessage: string;
      }>(analysisResponse.text);

      const { emotions, dominantEmotion } = normalizeEmotions(parsed.emotions);
      const confidence =
        typeof parsed.confidence === 'number' && Number.isFinite(parsed.confidence)
          ? Math.max(1, Math.min(99.9, Number(parsed.confidence.toFixed(1))))
          : 94.5;

      const moodBoost = sanitizeMoodBoost(
        {
          nuancedEmotion: parsed.nuancedEmotion,
          emotionConfidence: parsed.emotionConfidence,
          heading: parsed.moodBoostHeading,
          message: parsed.moodBoostMessage,
        },
        dominantEmotion
      );

      res.json({
        transcript,
        language: parsed.language?.trim() || 'English',
        confidence,
        durationSec: typeof durationSec === 'number' ? durationSec : 0,
        dominantEmotion,
        emotions,
        toneSummary:
          parsed.toneSummary?.trim() ||
          `Vocal cadence aligns primarily with a ${dominantEmotion.toLowerCase()} emotional register.`,
        moodBoost,
      });
    } catch (err: unknown) {
      const quotaHit = isQuotaExceededError(err);
      const message = quotaHit
        ? 'Free-tier Gemini API daily quota reached. Please try again later or select a billing-enabled API key in Settings > Secrets.'
        : extractReadableErrorMessage(err, 'Failed to analyze voice input.');
      const statusCode = quotaHit
        ? 429
        : message.includes('GEMINI_API_KEY') || message.includes('API_KEY')
          ? 400
          : 500;
      res.status(statusCode).json({ error: message });
    }
  });

  app.post('/api/mood-boost', async (req, res) => {
    const {
      nuancedEmotion,
      dominantEmotion,
      emotionConfidence,
      transcript,
      toneSummary,
      previousMessages,
    } = req.body ?? {};

    const validDominant: 'Happy' | 'Sad' | 'Angry' | 'Neutral' | 'Fearful' =
      dominantEmotion === 'Happy' ||
      dominantEmotion === 'Sad' ||
      dominantEmotion === 'Angry' ||
      dominantEmotion === 'Fearful'
        ? dominantEmotion
        : 'Neutral';

    const prevList = Array.isArray(previousMessages)
      ? previousMessages
          .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
          .slice(-8)
      : [];

    const confNum =
      typeof emotionConfidence === 'number' && Number.isFinite(emotionConfidence)
        ? emotionConfidence
        : 75;

    const targetEmotion =
      confNum < 55
        ? 'neutral'
        : typeof nuancedEmotion === 'string' &&
            VALID_NUANCED_EMOTIONS.has(nuancedEmotion.toLowerCase() as NuancedEmotion)
          ? (nuancedEmotion.toLowerCase() as NuancedEmotion)
          : mapDominantToNuanced(validDominant);

    try {
      const keyInfo = resolveGeminiApiKey('mood-boost');
      if (!keyInfo.apiKey) {
        const curated = sanitizeMoodBoost(
          { nuancedEmotion: targetEmotion, emotionConfidence: Math.max(60, confNum) },
          validDominant,
          prevList
        );
        res.json({ moodBoost: curated });
        return;
      }

      const ai = getAiClient();
      const contextSnippet =
        typeof transcript === 'string' && transcript.trim().length > 0
          ? `User's spoken words: "${transcript.trim().slice(0, 320)}"`
          : 'No spoken words captured (silent/ambient clip).';
      const toneSnippet =
        typeof toneSummary === 'string' && toneSummary.trim().length > 0
          ? `Vocal tone note: "${toneSummary.trim().slice(0, 180)}"`
          : '';
      const avoidBlock =
        prevList.length > 0
          ? `Do NOT repeat or closely paraphrase any of these earlier messages:\n${prevList
              .map((m, idx) => `${idx + 1}. ${m}`)
              .join('\n')}`
          : '';

      const regenResponse = await generateWithTextModelFallback(ai, (model) => ({
        model,
        contents: `Generate a fresh, warm, emotionally intelligent Mood Boost pop-up message for a listener whose detected emotional state is "${targetEmotion}".
${contextSnippet}
${toneSnippet}
${avoidBlock}

${MOOD_BOOST_PROMPT_RULES}
Offer a distinctly fresh angle, phrasing, and opening words compared to any prior messages.`,
        config: {
          temperature: 0.92,
          ...buildThinkingConfig(model),
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              heading: { type: Type.STRING },
              message: { type: Type.STRING },
            },
          },
        },
      }));

      let rawJson: { heading?: string; message?: string } = {};
      try {
        const cleaned = (regenResponse.text ?? '{}')
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        rawJson = JSON.parse(cleaned || '{}') as {
          heading?: string;
          message?: string;
        };
      } catch {
        rawJson = {};
      }

      const nextBoost = sanitizeMoodBoost(
        {
          nuancedEmotion: targetEmotion,
          emotionConfidence: Math.max(60, confNum),
          heading: rawJson.heading,
          message: rawJson.message,
        },
        validDominant,
        prevList
      );

      res.json({ moodBoost: nextBoost });
    } catch {
      const fallbackBoost = sanitizeMoodBoost(
        { nuancedEmotion: targetEmotion, emotionConfidence: Math.max(60, confNum) },
        validDominant,
        prevList
      );
      res.json({ moodBoost: fallbackBoost });
    }
  });

  app.post('/api/sample-voice', async (req, res) => {
    try {
      const { preset } = req.body ?? {};
      const samples: Record<string, { text: string; style: string; voice: string }> = {
        optimistic: {
          text: "I can't believe how clearly everything came together today. The resonance tests exceeded every single expectation we had.",
          style: 'Warm, genuinely excited and upbeat',
          voice: 'Zephyr',
        },
        reflective: {
          text: 'Sometimes the quiet hours after midnight carry thoughts we never quite find the right words to say out loud.',
          style: 'Soft, melancholic, thoughtful and slow',
          voice: 'Charon',
        },
        urgent: {
          text: 'Wait—did you hear that signal drop in sector four? We need to isolate the telemetry channel before the cascade spreads.',
          style: 'Tense, anxious, breathless urgency',
          voice: 'Puck',
        },
        calm: {
          text: 'Calibration sequence is nominal. Ambient acoustic floor remains steady across all frequency bands.',
          style: 'Calm, poised, neutral analytical delivery',
          voice: 'Kore',
        },
      };

      const selected = samples[String(preset)] ?? samples.optimistic;
      const ai = getAiClient();

      const ttsModels = ['gemini-3.8-flash-lite-tts'];
      let response;
      let lastTtsErr: unknown;
      for (let i = 0; i < ttsModels.length; i++) {
        const ttsModel = ttsModels[i];
        try {
          response = await callWithRetry(() =>
            ai.models.generateContent({
              model: ttsModel,
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: selected.text,
                      ...(ttsModel === 'gemini-3.8-flash-lite-tts'
                        ? { speechMetadata: { style: selected.style } }
                        : {}),
                    },
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName: selected.voice },
                  },
                },
              },
            })
          );
          break;
        } catch (err) {
          lastTtsErr = err;
          if (
            i < ttsModels.length - 1 &&
            (isQuotaExceededError(err) ||
              isTransientError(err) ||
              isModelUnavailableError(err))
          ) {
            continue;
          }
          throw err;
        }
      }
      if (!response) {
        throw lastTtsErr ?? new Error('Failed to generate sample voice.');
      }

      const inlineAudio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const rawBase64Audio = inlineAudio?.data;

      if (!rawBase64Audio) {
        res.status(502).json({ error: 'Audio synthesis returned no audio data.' });
        return;
      }

      const rawBuf = Buffer.from(rawBase64Audio, 'base64');
      let wavBase64 = rawBase64Audio;
      if (rawBuf.length >= 4 && rawBuf.toString('ascii', 0, 4) !== 'RIFF') {
        const sampleRateMatch = (inlineAudio?.mimeType ?? '').match(/rate=(\d+)/i);
        const sampleRate = sampleRateMatch ? Number(sampleRateMatch[1]) || 24000 : 24000;
        const header = Buffer.alloc(44);
        header.write('RIFF', 0);
        header.writeUInt32LE(36 + rawBuf.length, 4);
        header.write('WAVE', 8);
        header.write('fmt ', 12);
        header.writeUInt32LE(16, 16);
        header.writeUInt16LE(1, 20);
        header.writeUInt16LE(1, 22);
        header.writeUInt32LE(sampleRate, 24);
        header.writeUInt32LE(sampleRate * 2, 28);
        header.writeUInt16LE(2, 32);
        header.writeUInt16LE(16, 34);
        header.write('data', 36);
        header.writeUInt32LE(rawBuf.length, 40);
        wavBase64 = Buffer.concat([header, rawBuf]).toString('base64');
      }

      res.json({
        audioBase64: wavBase64,
        mimeType: 'audio/wav',
      });
    } catch (err: unknown) {
      const quotaHit = isQuotaExceededError(err);
      const message = quotaHit
        ? 'Free-tier Gemini API daily quota reached. Please try again later or configure a billing-enabled GEMINI_API_KEY.'
        : extractReadableErrorMessage(err, 'Failed to generate sample voice.');
      const statusCode = quotaHit
        ? 429
        : message.includes('GEMINI_API_KEY') || message.includes('API_KEY')
          ? 400
          : 500;
      res.status(statusCode).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, allowedHosts: true as const },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VOX AI server running on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start VOX AI server:', err);
  process.exit(1);
});
