import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import type { EmotionKey, EnginePhase } from '../types/vox';

interface CenterFaceCanvasProps {
  phase: EnginePhase;
  audioLevel: number;
  dominantEmotion?: EmotionKey;
  confidence?: number;
  onMicClick: () => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  twinklePhase: number;
  twinkleSpeed: number;
  orbitBias: number;
}

const BUST_IMAGE_PATH = '/src/assets/images/vox_bust_centerpiece_1795925549498.jpg';

export const CenterFaceCanvas: React.FC<CenterFaceCanvasProps> = ({
  phase,
  audioLevel,
  dominantEmotion,
  confidence,
  onMicClick,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  const audioLevelRef = useRef(audioLevel);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    audioLevelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let animId = 0;
    let width = 0;
    let height = 0;
    let particles: Particle[] = [];
    let smoothLevel = 0;
    let waveTick = 0;

    const initParticles = (w: number, h: number) => {
      const count = Math.min(115, Math.max(65, Math.floor((w * h) / 6200)));
      particles = Array.from({ length: count }, (_, idx) => {
        const clustered = idx < count * 0.58;
        const angle = Math.random() * Math.PI * 2;
        const radius = clustered
          ? Math.min(w, h) * 0.14 + Math.random() * (Math.min(w, h) * 0.28)
          : Math.random() * Math.max(w, h) * 0.55;
        return {
          x: w / 2 + Math.cos(angle) * radius,
          y: h / 2 + Math.sin(angle) * radius * 0.92,
          vx: (Math.random() - 0.5) * 0.24,
          vy: -0.06 - Math.random() * 0.22,
          size: clustered ? 0.8 + Math.random() * 1.9 : 0.6 + Math.random() * 1.4,
          alpha: 0.2 + Math.random() * 0.65,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.015 + Math.random() * 0.03,
          orbitBias: (Math.random() - 0.5) * 0.0035,
        };
      });
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth;
      height = parent.clientHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initParticles(width, height);
    };

    resize();
    window.addEventListener('resize', resize);

    const render = () => {
      const currentPhase = phaseRef.current;
      const targetLevel = audioLevelRef.current;
      smoothLevel += (targetLevel - smoothLevel) * 0.2;
      waveTick += 0.032 + smoothLevel * 0.05;

      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height * 0.48;
      const baseRadius = Math.min(width, height) * 0.32;

      for (const p of particles) {
        if (!prefersReducedMotion) {
          const dx = p.x - cx;
          const dy = p.y - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const speedBoost =
            currentPhase === 'listening'
              ? 1 + smoothLevel * 2.4
              : currentPhase === 'processing'
                ? 1.9
                : 1;

          const swirl =
            currentPhase === 'processing' ? p.orbitBias * 3.5 : p.orbitBias;
          p.x += p.vx * speedBoost - dy * swirl;
          p.y += p.vy * speedBoost + dx * swirl;

          if (
            currentPhase === 'listening' &&
            smoothLevel > 0.08 &&
            dist < baseRadius * 1.5
          ) {
            p.x += (dx / dist) * smoothLevel * 0.7;
            p.y += (dy / dist) * smoothLevel * 0.7;
          }

          if (p.y < -10) p.y = height + 10;
          if (p.y > height + 10) p.y = -10;
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;

          p.twinklePhase += p.twinkleSpeed * speedBoost;
        }

        const edgeX = Math.min(1, Math.min(p.x, width - p.x) / Math.max(40, width * 0.14));
        const edgeY = Math.min(1, Math.min(p.y, height - p.y) / Math.max(32, height * 0.12));
        const edgeFade = Math.max(0, edgeX * edgeY);

        const twinkle = 0.45 + 0.55 * Math.sin(p.twinklePhase);
        const alpha =
          p.alpha *
          twinkle *
          edgeFade *
          (currentPhase === 'listening' ? 0.85 + smoothLevel * 0.45 : 0.9);

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(235, 240, 248, ${Math.min(1, alpha)})`;
        ctx.fill();

        if (p.size > 2.0 && twinkle > 0.86) {
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.55})`;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(p.x - p.size * 2.1, p.y);
          ctx.lineTo(p.x + p.size * 2.1, p.y);
          ctx.moveTo(p.x, p.y - p.size * 2.1);
          ctx.lineTo(p.x, p.y + p.size * 2.1);
          ctx.stroke();
        }
      }

      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(render);
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const bustScale =
    phase === 'listening' ? 1 + Math.min(0.045, audioLevel * 0.06) : 1;

  const statusTag =
    phase === 'listening'
      ? "I'M LISTENING"
      : phase === 'processing'
        ? 'ANALYZING VOICE'
        : phase === 'result'
          ? 'ANALYSIS COMPLETE'
          : "I'M LISTENING";

  return (
    <section
      aria-label="Central AI Voice Intelligence Core"
      className="relative flex flex-col items-center justify-between xl:h-full w-full py-2 lg:py-4 select-none"
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 z-0 w-full h-full"
        aria-hidden="true"
      />

      {/* Hero Typography Above the Bust */}
      <div className="relative z-20 shrink-0 opacity-100 text-center max-w-xl px-4 pt-1">
        <div className="text-[10px] uppercase tracking-[0.38em] text-slate-400/90 font-light mb-2.5">
          {statusTag}
        </div>
        <h1 className="font-display text-xl sm:text-2xl xl:text-[1.85rem] font-light uppercase tracking-[0.22em] text-[#E8EDF6] opacity-100 leading-[1.25] [text-wrap:balance]">
          SPEAK. I&apos;LL UNDERSTAND.
        </h1>
        <p className="mt-2.5 text-xs sm:text-[13px] text-slate-300 opacity-100 font-light max-w-md mx-auto leading-relaxed tracking-wide">
          Your voice carries more than words. Let AI uncover the emotion behind it.
        </p>
      </div>

      {/* Central Question-Mark Bust Focal Visual */}
      <div className="relative z-10 flex-1 flex items-center justify-center w-full min-h-[240px] max-h-[430px] my-1">
        <div
          className="relative w-[245px] h-[245px] sm:w-[300px] sm:h-[300px] xl:w-[320px] xl:h-[320px] 2xl:w-[355px] 2xl:h-[355px] flex items-center justify-center transition-transform duration-150 ease-out"
          style={{ transform: `scale(${bustScale})` }}
        >
          {!imgError ? (
            <img
              src={BUST_IMAGE_PATH}
              alt="Mysterious dark AI bust silhouette with glowing silver dust question mark"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-contain mix-blend-screen brightness-100 contrast-125 pointer-events-none"
              style={{
                WebkitMaskImage:
                  'radial-gradient(ellipse 46% 42% at 50% 44%, rgba(0,0,0,1) 42%, rgba(0,0,0,0.72) 58%, rgba(0,0,0,0) 76%)',
                maskImage:
                  'radial-gradient(ellipse 46% 42% at 50% 44%, rgba(0,0,0,1) 42%, rgba(0,0,0,0.72) 58%, rgba(0,0,0,0) 76%)',
              }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <svg
                viewBox="0 0 240 240"
                className="w-64 h-64 drop-shadow-[0_0_24px_rgba(225,232,245,0.25)]"
                aria-label="AI Question Mark Bust Silhouette"
              >
                <defs>
                  <linearGradient id="bustChrome" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#1e222b" />
                    <stop offset="50%" stopColor="#0b0d12" />
                    <stop offset="100%" stopColor="#161922" />
                  </linearGradient>
                  <linearGradient id="silverMark" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="100%" stopColor="#8d96a8" />
                  </linearGradient>
                </defs>
                <path
                  d="M120 26 C88 26 70 50 70 84 C70 112 84 134 96 144 L96 164 C70 172 48 188 42 216 L198 216 C192 188 170 172 144 164 L144 144 C156 134 170 112 170 84 C170 50 152 26 120 26 Z"
                  fill="url(#bustChrome)"
                  stroke="rgba(220,230,245,0.3)"
                  strokeWidth="1.5"
                />
                <text
                  x="120"
                  y="114"
                  textAnchor="middle"
                  fill="url(#silverMark)"
                  fontSize="74"
                  fontWeight="600"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                >
                  ?
                </text>
              </svg>
            </div>
          )}
        </div>
      </div>

      {/* Large Circular Microphone Action Control Beneath Face */}
      <div className="relative z-10 flex flex-col items-center gap-3 pb-1">
        <div className="relative flex items-center justify-center">
          {phase === 'listening' && (
            <>
              <span
                className="pointer-events-none absolute w-24 h-24 rounded-full border border-white/30 animate-ping"
                style={{ animationDuration: '2s' }}
              />
              <span
                className="pointer-events-none absolute rounded-full border border-white/25 transition-transform duration-75"
                style={{
                  width: '84px',
                  height: '84px',
                  transform: `scale(${1 + audioLevel * 0.42})`,
                }}
              />
            </>
          )}

          {phase === 'processing' && (
            <span className="pointer-events-none absolute w-20 h-20 rounded-full border-2 border-transparent border-t-white/80 border-r-slate-300/40 animate-vox-spin-fast" />
          )}

          <button
            type="button"
            onClick={onMicClick}
            disabled={phase === 'processing'}
            aria-label={
              phase === 'listening'
                ? 'Stop voice capture'
                : phase === 'processing'
                  ? 'Analyzing speech'
                  : 'Start voice capture'
            }
            className={`relative w-16 h-16 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
              phase === 'listening'
                ? 'bg-gradient-to-b from-white to-slate-300 text-[#050608] shadow-[0_0_40px_rgba(255,255,255,0.45)] scale-105'
                : phase === 'processing'
                  ? 'vox-glass text-slate-300 cursor-wait border-white/25'
                  : phase === 'result'
                    ? 'vox-glass text-white border-white/35 shadow-[0_0_32px_rgba(220,230,245,0.28)] hover:scale-105'
                    : 'vox-glass text-slate-100 border-white/20 hover:border-white/40 hover:shadow-[0_0_30px_rgba(220,230,245,0.24)] hover:scale-105'
            }`}
          >
            {phase === 'listening' ? (
              <Square className="w-5 h-5 fill-current" />
            ) : phase === 'processing' ? (
              <Loader2 className="w-6 h-6 animate-spin text-slate-200" />
            ) : (
              <Mic className="w-6 h-6" />
            )}
          </button>
        </div>

        <div className="text-center text-[11px] uppercase tracking-[0.2em] text-slate-400 whitespace-nowrap">
          {phase === 'idle' && 'Tap to Speak'}
          {phase === 'listening' && 'Listening · Tap to Stop'}
          {phase === 'processing' && 'Processing Acoustic Signature'}
          {phase === 'result' && dominantEmotion
            ? `${dominantEmotion}${typeof confidence === 'number' ? ` · ${confidence}%` : ''} · Tap to Speak Again`
            : phase === 'result'
              ? 'Tap to Speak Again'
              : null}
        </div>
      </div>
    </section>
  );
};
