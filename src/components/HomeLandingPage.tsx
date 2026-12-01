import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, X } from 'lucide-react';
import type { EmotionKey, NavTab } from '../types/vox';

interface HomeLandingPageProps {
  onStartExperience: () => void;
  onNavigate: (tab: NavTab) => void;
  pointer?: { x: number; y: number };
}

const CAPABILITY_CARDS = [
  {
    code: '01 — SPEECH TO TEXT',
    title: 'Precision Acoustic Transcription',
    description:
      'Captures natural cadence, pauses, and subtle phrasing in real time with studio-grade clarity.',
  },
  {
    code: '02 — MULTILINGUAL RECOGNITION',
    title: 'Seamless Language Awareness',
    description:
      'Fluidly understands Tamil, English, and cross-lingual expression without manual mode switching.',
  },
  {
    code: '03 — EMOTION INTELLIGENCE',
    title: 'Affective Vocal Resonance',
    description:
      'Reads micro-inflections in pitch, energy, and rhythm to surface the feeling beneath the words.',
  },
];

const PROCESS_STEPS = [
  {
    step: '01',
    title: 'Speak',
    detail: 'Share a thought naturally in your own rhythm, tone, and language.',
  },
  {
    step: '02',
    title: 'Recognize',
    detail: 'Neural speech models isolate linguistic structure and acoustic timbre.',
  },
  {
    step: '03',
    title: 'Understand',
    detail: 'Reveal emotional balance, dominant mood, and subtle vocal nuance.',
  },
];

const EMOTION_NODES: Array<{
  label: EmotionKey;
  angleDeg: number;
  harmonic: string;
  descriptor: string;
}> = [
  {
    label: 'Happy',
    angleDeg: -90,
    harmonic: 'Bright upward inflection · buoyant tempo',
    descriptor: 'Radiant cadence and open harmonic lift.',
  },
  {
    label: 'Neutral',
    angleDeg: -18,
    harmonic: 'Balanced fundamental · measured pace',
    descriptor: 'Grounded tonal clarity with steady breath.',
  },
  {
    label: 'Sad',
    angleDeg: 54,
    harmonic: 'Softened intensity · descending contour',
    descriptor: 'Reflective stillness and gentle low-register warmth.',
  },
  {
    label: 'Fearful',
    angleDeg: 126,
    harmonic: 'Heightened micro-tremor · crisp breath',
    descriptor: 'Alert acoustic tension and rapid phrasing shifts.',
  },
  {
    label: 'Angry',
    angleDeg: 198,
    harmonic: 'Dense spectral energy · sharp onset',
    descriptor: 'Concentrated vocal force and assertive emphasis.',
  },
];

export const HomeLandingPage: React.FC<HomeLandingPageProps> = ({
  onStartExperience,
  onNavigate,
}) => {
  const [activeEmotion, setActiveEmotion] = useState<EmotionKey>('Neutral');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const orbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroSparkleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeEmotionRef = useRef<EmotionKey>(activeEmotion);

  useEffect(() => {
    activeEmotionRef.current = activeEmotion;
  }, [activeEmotion]);

  // Atmospheric cool silver-white & subtle lavender-blue "Who Am I?" artwork + cohesive sparkles
  useEffect(() => {
    const canvas = heroSparkleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const PAD = 36;
    let rafId = 0;
    let innerW = 0;
    let innerH = 0;
    let canvasW = 0;
    let canvasH = 0;
    let dpr = 1;
    let disposed = false;
    let artworkReady = false;

    const artImg = new Image();
    const tintedBuffer = document.createElement('canvas');
    const glowBuffer = document.createElement('canvas');
    const shimmerBuffer = document.createElement('canvas');

    interface NormPoint {
      nx: number;
      ny: number;
    }

    type SparkleKind = 'outlineStar' | 'letterStar' | 'outlineDust' | 'letterDust';

    interface Sparkle {
      kind: SparkleKind;
      nx: number;
      ny: number;
      ox: number;
      oy: number;
      life: number;
      maxLife: number;
      size: number;
      maxAlpha: number;
      phase: number;
      twinkleSpeed: number;
    }

    let outlineEdgePoints: NormPoint[] = [];
    let outlineStrokePoints: NormPoint[] = [];
    let letterEdgePoints: NormPoint[] = [];
    let letterStrokePoints: NormPoint[] = [];
    let sparkles: Sparkle[] = [];

    const pickFrom = (pts: NormPoint[], jitter: number) => {
      if (pts.length === 0) return null;
      const pt = pts[Math.floor(Math.random() * pts.length)];
      return {
        nx: pt.nx,
        ny: pt.ny,
        ox: (Math.random() - 0.5) * jitter,
        oy: (Math.random() - 0.5) * jitter,
      };
    };

    const pickPoint = (kind: SparkleKind): { nx: number; ny: number; ox: number; oy: number } => {
      const picked =
        kind === 'outlineStar'
          ? pickFrom(outlineEdgePoints, 1.4) ?? pickFrom(outlineStrokePoints, 1.4)
          : kind === 'letterStar'
            ? pickFrom(letterEdgePoints, 1.2) ?? pickFrom(letterStrokePoints, 1.2)
            : kind === 'outlineDust'
              ? pickFrom(outlineStrokePoints, 2.2) ?? pickFrom(outlineEdgePoints, 2.0)
              : pickFrom(letterStrokePoints, 1.8) ?? pickFrom(letterEdgePoints, 1.6);

      if (picked) return picked;
      return { nx: 0.5, ny: 0.6, ox: 0, oy: 0 };
    };

    const respawnSparkle = (s: Sparkle, initial = false) => {
      const picked = pickPoint(s.kind);
      s.nx = picked.nx;
      s.ny = picked.ny;
      s.ox = picked.ox;
      s.oy = picked.oy;
      s.maxLife =
        s.kind === 'outlineStar' || s.kind === 'letterStar'
          ? 135 + Math.random() * 145
          : 110 + Math.random() * 130;
      s.life = initial ? Math.random() * s.maxLife : 0;
      s.phase = Math.random() * Math.PI * 2;
    };

    const buildSparkles = () => {
      if (outlineStrokePoints.length === 0 && letterStrokePoints.length === 0) {
        sparkles = [];
        return;
      }
      const specs: Array<{ kind: SparkleKind; count: number }> = [
        { kind: 'outlineStar', count: 9 },
        { kind: 'letterStar', count: 6 },
        { kind: 'outlineDust', count: 22 },
        { kind: 'letterDust', count: 18 },
      ];
      const next: Sparkle[] = [];
      for (const spec of specs) {
        const isStar = spec.kind === 'outlineStar' || spec.kind === 'letterStar';
        for (let i = 0; i < spec.count; i++) {
          const item: Sparkle = {
            kind: spec.kind,
            nx: 0.5,
            ny: 0.5,
            ox: 0,
            oy: 0,
            life: 0,
            maxLife: 140,
            size: isStar ? 3.2 + Math.random() * 2.6 : 0.75 + Math.random() * 0.9,
            maxAlpha: isStar ? 0.64 + Math.random() * 0.24 : 0.38 + Math.random() * 0.36,
            phase: Math.random() * Math.PI * 2,
            twinkleSpeed: 0.022 + Math.random() * 0.032,
          };
          respawnSparkle(item, true);
          next.push(item);
        }
      }
      sparkles = next;
    };

    const rebuildGlowBuffer = () => {
      if (!artworkReady || innerW <= 0 || innerH <= 0) return;

      // Build cool silver-white + subtle lavender-blue tinted artwork (preserving exact alpha & shape)
      tintedBuffer.width = Math.max(1, Math.floor(innerW * dpr));
      tintedBuffer.height = Math.max(1, Math.floor(innerH * dpr));
      const tctx = tintedBuffer.getContext('2d');
      if (!tctx) return;
      tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0, 0, innerW, innerH);
      tctx.drawImage(artImg, 0, 0, innerW, innerH);

      tctx.globalCompositeOperation = 'source-in';
      const toneGrad = tctx.createLinearGradient(0, 0, innerW, innerH * 0.9);
      toneGrad.addColorStop(0, '#EEF2FA');
      toneGrad.addColorStop(0.42, '#DCE5F7');
      toneGrad.addColorStop(0.78, '#D0CEF2');
      toneGrad.addColorStop(1, '#C5CBE0');
      tctx.fillStyle = toneGrad;
      tctx.fillRect(0, 0, innerW, innerH);

      glowBuffer.width = Math.max(1, Math.floor(canvasW * dpr));
      glowBuffer.height = Math.max(1, Math.floor(canvasH * dpr));
      const gctx = glowBuffer.getContext('2d');
      if (!gctx) return;
      gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gctx.clearRect(0, 0, canvasW, canvasH);

      // Wide outer lavender-blue cosmic mist for seamless atmospheric falloff into #030305
      gctx.save();
      gctx.shadowColor = 'rgba(182, 190, 236, 0.18)';
      gctx.shadowBlur = 26;
      gctx.drawImage(tintedBuffer, PAD, PAD, innerW, innerH);
      gctx.restore();

      // Mid-range cool silver-blue diffusion
      gctx.save();
      gctx.shadowColor = 'rgba(206, 218, 246, 0.24)';
      gctx.shadowBlur = 13;
      gctx.drawImage(tintedBuffer, PAD, PAD, innerW, innerH);
      gctx.restore();

      // Soft inner silver cushion (replaces harsh pure-white bloom)
      gctx.save();
      gctx.shadowColor = 'rgba(226, 233, 248, 0.28)';
      gctx.shadowBlur = 4.5;
      gctx.drawImage(tintedBuffer, PAD, PAD, innerW, innerH);
      gctx.restore();

      // Crisp yet harmonized cool silver-white foreground strokes
      gctx.save();
      gctx.globalAlpha = 0.94;
      gctx.drawImage(tintedBuffer, PAD, PAD, innerW, innerH);
      gctx.restore();

      shimmerBuffer.width = Math.max(1, Math.floor(innerW * dpr));
      shimmerBuffer.height = Math.max(1, Math.floor(innerH * dpr));
    };

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      innerW = parent.clientWidth;
      innerH = parent.clientHeight;
      canvasW = innerW + PAD * 2;
      canvasH = innerH + PAD * 2;
      canvas.width = Math.max(1, Math.floor(canvasW * dpr));
      canvas.height = Math.max(1, Math.floor(canvasH * dpr));
      canvas.style.left = `-${PAD}px`;
      canvas.style.top = `-${PAD}px`;
      canvas.style.width = `${canvasW}px`;
      canvas.style.height = `${canvasH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildGlowBuffer();
    };

    const render = (now = 0) => {
      if (disposed) return;
      ctx.clearRect(0, 0, canvasW, canvasH);

      // Normalized shimmer sweep position (-0.25 .. 1.25 across artwork width)
      const cycle = ((now * 0.001) % 6.8) / 6.8;
      const easedCycle = cycle < 0.78 ? cycle / 0.78 : 1;
      const sweepNorm = -0.25 + easedCycle * 1.5;

      if (artworkReady && innerW > 0 && innerH > 0) {
        // Base luminous pure-white artwork
        ctx.drawImage(glowBuffer, 0, 0, canvasW, canvasH);

        // Travelling shimmering light strictly masked to the artwork strokes
        if (!prefersReducedMotion && cycle < 0.78) {
          const sctx = shimmerBuffer.getContext('2d');
          if (sctx) {
            sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            sctx.globalCompositeOperation = 'source-over';
            sctx.clearRect(0, 0, innerW, innerH);
            sctx.drawImage(artImg, 0, 0, innerW, innerH);

            sctx.globalCompositeOperation = 'source-in';
            const bandCenter = sweepNorm * innerW;
            const bandHalf = innerW * 0.16;
            const grad = sctx.createLinearGradient(
              bandCenter - bandHalf,
              0,
              bandCenter + bandHalf,
              innerH * 0.32
            );
            grad.addColorStop(0, 'rgba(220, 228, 246, 0)');
            grad.addColorStop(0.28, 'rgba(199, 210, 254, 0.2)');
            grad.addColorStop(0.5, 'rgba(242, 246, 255, 0.7)');
            grad.addColorStop(0.72, 'rgba(214, 224, 248, 0.2)');
            grad.addColorStop(1, 'rgba(220, 228, 246, 0)');
            sctx.fillStyle = grad;
            sctx.fillRect(0, 0, innerW, innerH);

            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.28;
            ctx.shadowColor = 'rgba(204, 214, 248, 0.38)';
            ctx.shadowBlur = 7;
            ctx.drawImage(shimmerBuffer, PAD, PAD, innerW, innerH);
            ctx.restore();
          }
        }
      }

      // Delicate cool silver-lavender sparkles and tiny star glints strictly along strokes
      for (const s of sparkles) {
        if (!prefersReducedMotion) {
          s.life += 1;
          s.phase += s.twinkleSpeed;
          if (s.life >= s.maxLife) {
            respawnSparkle(s, false);
          }
        }

        const progress = prefersReducedMotion ? 0.5 : s.life / s.maxLife;
        const envelope = Math.pow(Math.sin(Math.min(1, progress) * Math.PI), 1.4);
        const twinkle = prefersReducedMotion
          ? 0.85
          : 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(s.phase));
        const shimmerDist = Math.abs(s.nx - sweepNorm);
        const shimmerBoost =
          !prefersReducedMotion && cycle < 0.78 && shimmerDist < 0.14
            ? 1 + 0.28 * (1 - shimmerDist / 0.14)
            : 1;
        const alpha = Math.min(1, s.maxAlpha * envelope * twinkle * shimmerBoost);
        if (alpha <= 0.02) continue;

        const px = PAD + s.nx * innerW + s.ox;
        const py = PAD + s.ny * innerH + s.oy;
        const isStar = s.kind === 'outlineStar' || s.kind === 'letterStar';

        if (isStar) {
          const arm = s.size * (0.72 + 0.34 * twinkle);
          const diag = arm * 0.34;

          const glow = ctx.createRadialGradient(px, py, 0, px, py, arm * 1.65);
          glow.addColorStop(0, `rgba(240, 244, 255, ${(alpha * 0.78).toFixed(3)})`);
          glow.addColorStop(0.42, `rgba(199, 210, 254, ${(alpha * 0.34).toFixed(3)})`);
          glow.addColorStop(0.78, `rgba(180, 192, 232, ${(alpha * 0.12).toFixed(3)})`);
          glow.addColorStop(1, 'rgba(180, 192, 232, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(px, py, arm * 1.65, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = `rgba(198, 208, 240, ${(alpha * 0.42).toFixed(3)})`;
          ctx.lineWidth = 1.15;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
          ctx.stroke();

          ctx.strokeStyle = `rgba(238, 243, 252, ${Math.min(1, alpha * 0.88).toFixed(3)})`;
          ctx.lineWidth = 0.75;
          ctx.beginPath();
          ctx.moveTo(px - arm, py);
          ctx.lineTo(px + arm, py);
          ctx.moveTo(px, py - arm);
          ctx.lineTo(px, py + arm);
          ctx.moveTo(px - diag, py - diag);
          ctx.lineTo(px + diag, py + diag);
          ctx.moveTo(px - diag, py + diag);
          ctx.lineTo(px + diag, py - diag);
          ctx.stroke();

          ctx.fillStyle = `rgba(246, 249, 255, ${(alpha * 0.92).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, 0.95, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const r = s.size * (0.85 + 0.25 * twinkle);
          const haloR = r * 2.7;
          const halo = ctx.createRadialGradient(px, py, 0, px, py, haloR);
          halo.addColorStop(0, `rgba(236, 242, 252, ${(alpha * 0.78).toFixed(3)})`);
          halo.addColorStop(0.48, `rgba(199, 210, 254, ${(alpha * 0.34).toFixed(3)})`);
          halo.addColorStop(1, 'rgba(180, 192, 232, 0)');

          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(px, py, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(240, 245, 255, ${(alpha * 0.88).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(render);
      }
    };

    artImg.src = '/assets/aistudio/who_am_i_white.png';
    artImg.onload = () => {
      if (disposed) return;
      artworkReady = true;

      const iw = artImg.naturalWidth || 978;
      const ih = artImg.naturalHeight || 764;
      const off = document.createElement('canvas');
      off.width = iw;
      off.height = ih;
      const octx = off.getContext('2d');
      if (octx) {
        octx.drawImage(artImg, 0, 0, iw, ih);
        const { data } = octx.getImageData(0, 0, iw, ih);

        const isInk = (x: number, y: number, thresh = 140) => {
          if (x < 0 || y < 0 || x >= iw || y >= ih) return false;
          return data[(y * iw + x) * 4 + 3] >= thresh;
        };

        const oEdges: NormPoint[] = [];
        const oStrokes: NormPoint[] = [];
        const lEdges: NormPoint[] = [];
        const lStrokes: NormPoint[] = [];

        // Sample every 2px in 2x-res artwork for crisp edge & stroke distribution
        for (let y = 2; y < ih - 2; y += 2) {
          for (let x = 2; x < iw - 2; x += 2) {
            if (!isInk(x, y, 130)) continue;

            const nx = x / iw;
            const ny = y / ih;
            const onEdge =
              !isInk(x - 2, y, 100) ||
              !isInk(x + 2, y, 100) ||
              !isInk(x, y - 2, 100) ||
              !isInk(x, y + 2, 100);
            const strongInterior = isInk(x, y, 190);

            // "Who Am I" occupies nx ~ 0.03..0.68, ny ~ 0.56..0.77; head outline & dot occupy the rest
            const isLettering = nx <= 0.68 && ny >= 0.54;
            if (isLettering) {
              if (onEdge) lEdges.push({ nx, ny });
              if (strongInterior) lStrokes.push({ nx, ny });
            } else {
              if (onEdge) oEdges.push({ nx, ny });
              if (strongInterior) oStrokes.push({ nx, ny });
            }
          }
        }

        outlineEdgePoints = oEdges;
        outlineStrokePoints = oStrokes;
        letterEdgePoints = lEdges;
        letterStrokePoints = lStrokes;
      }

      buildSparkles();
      resize();
      cancelAnimationFrame(rafId);
      render(performance.now());
    };

    resize();
    window.addEventListener('resize', resize);
    const ro =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => resize())
        : null;
    if (ro && canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ro?.disconnect();
    };
  }, []);

  // Interactive circular silver particle orb for "Beyond Words. Into Emotions."
  useEffect(() => {
    const canvas = orbCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = 340;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles = Array.from({ length: 180 }, (_, idx) => {
      const layer = idx % 3;
      const baseRadius = 56 + layer * 28 + Math.random() * 24;
      return {
        angle: (idx / 180) * Math.PI * 2 + Math.random() * 0.4,
        radius: baseRadius,
        speed: (0.0018 + Math.random() * 0.0026) * (layer === 1 ? -1 : 1),
        size: 0.7 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        tint:
          idx % 7 === 0
            ? 'rgba(196, 181, 253,'
            : idx % 4 === 0
            ? 'rgba(219, 234, 254,'
            : 'rgba(235, 240, 248,',
      };
    });

    const render = (time: number) => {
      ctx.clearRect(0, 0, size, size);
      const cx = size / 2;
      const cy = size / 2;
      const t = time * 0.001;
      const emotion = activeEmotionRef.current;

      const freqMult =
        emotion === 'Angry'
          ? 2.2
          : emotion === 'Fearful'
          ? 1.75
          : emotion === 'Happy'
          ? 1.35
          : emotion === 'Sad'
          ? 0.65
          : 1.0;

      const waveAmp =
        emotion === 'Angry'
          ? 11
          : emotion === 'Happy'
          ? 8.5
          : emotion === 'Fearful'
          ? 9.5
          : emotion === 'Sad'
          ? 4.5
          : 6;

      // Ambient inner core glow
      const coreGlow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 130);
      coreGlow.addColorStop(0, 'rgba(196, 181, 253, 0.14)');
      coreGlow.addColorStop(0.45, 'rgba(219, 234, 254, 0.05)');
      coreGlow.addColorStop(1, 'rgba(3, 3, 5, 0)');
      ctx.fillStyle = coreGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, 130, 0, Math.PI * 2);
      ctx.fill();

      // Subtle concentric harmonic rings
      [68, 102, 134].forEach((r, idx) => {
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.08; a += 0.08) {
          const offset =
            Math.sin(a * (3 + idx) + t * freqMult + idx) * (waveAmp * 0.38);
          const px = cx + Math.cos(a) * (r + offset);
          const py = cy + Math.sin(a) * (r + offset);
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle =
          idx === 1
            ? 'rgba(196, 181, 253, 0.16)'
            : 'rgba(226, 232, 240, 0.09)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      });

      // Orbiting particles
      for (const p of particles) {
        p.angle += p.speed * freqMult;
        const radialRipple =
          Math.sin(p.angle * 3 + t * 1.4 * freqMult + p.phase) * waveAmp;
        const r = p.radius + radialRipple;
        const x = cx + Math.cos(p.angle) * r;
        const y = cy + Math.sin(p.angle) * r;
        const alpha = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2 + p.phase));

        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `${p.tint} ${alpha.toFixed(2)})`;
        ctx.fill();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const selectedEmotionMeta =
    EMOTION_NODES.find((e) => e.label === activeEmotion) ?? EMOTION_NODES[1];

  const scrollToHowItWorks = () => {
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="relative w-full text-[#E6EAF2]">
      {/* ============================================================
          SECTION 1: FULL-SCREEN IMMERSIVE HERO
      ============================================================ */}
      <section className="relative min-h-[calc(100vh-4rem)] flex items-center overflow-hidden">
        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-6 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-6 flex flex-col items-start">
            <div className="text-[10px] sm:text-[11px] uppercase tracking-[0.34em] text-slate-400/90 font-light">
              NEXT GENERATION VOICE INTELLIGENCE
            </div>

            <h1 className="font-display mt-5 text-[2.6rem] sm:text-[3.5rem] lg:text-[4.25rem] font-medium leading-[1.04] tracking-[-0.025em] [text-wrap:balance]">
              <span className="block vox-silver-text pb-[0.15em] -mb-[0.15em] pr-1">
                Every Voice
              </span>
              <span className="block vox-lavender-glow mt-1 pb-[0.22em] -mb-[0.22em] pr-2">
                Has A Feeling.
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-[15px] sm:text-base text-slate-300/80 font-light leading-relaxed">
              Speak naturally. Let AI listen to your words, recognize your
              language, and uncover the emotions hidden within your voice.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onStartExperience}
                className="group inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-gradient-to-b from-white/18 via-white/10 to-white/[0.04] border border-white/25 text-[12px] uppercase tracking-[0.2em] font-medium text-white whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-xl shadow-[0_0_32px_rgba(196,181,253,0.18),inset_0_1px_0_rgba(255,255,255,0.28)] hover:border-white/45 hover:shadow-[0_0_44px_rgba(196,181,253,0.34),inset_0_1px_0_rgba(255,255,255,0.4)] transition-all duration-300"
              >
                <span>Start Experience</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-200 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                type="button"
                onClick={scrollToHowItWorks}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-transparent border border-white/12 text-[12px] uppercase tracking-[0.2em] font-light text-slate-300 hover:text-white hover:border-white/30 hover:bg-white/[0.03] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-300"
              >
                <span>Explore Technology</span>
              </button>
            </div>

            {/* Unboxed Metadata Sub-label */}
            <div className="mt-8 text-[10px] uppercase tracking-[0.3em] text-slate-400/75 font-light">
              TAMIL · ENGLISH · AI POWERED
            </div>
          </div>

          {/* Right Hero: Luminous White Sparkling "Who Am I?" Artwork Seamlessly Merged Over Background */}
          <div className="lg:col-span-6 flex items-center justify-center">
            <div
              className="relative w-full max-w-[489px] aspect-[489/382]"
              style={{ transform: 'translateY(-1cm)' }}
            >
              <canvas
                ref={heroSparkleCanvasRef}
                role="img"
                aria-label="Who Am I? head silhouette outline"
                className="pointer-events-none absolute select-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 2: HOW IT WORKS / CAPABILITY CARDS
      ============================================================ */}
      <section
        id="how-it-works"
        className="relative z-10 max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-16 sm:py-20 lg:py-24"
      >
        <div className="max-w-2xl">
          <div className="text-[10px] uppercase tracking-[0.32em] text-slate-400/80 font-light">
            ARCHITECTURE
          </div>
          <h2 className="font-display mt-3 text-3xl sm:text-4xl lg:text-[2.75rem] font-medium vox-silver-text tracking-tight [text-wrap:balance]">
            Your Voice. Our Intelligence.
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          {CAPABILITY_CARDS.map((card) => (
            <article
              key={card.code}
              className="vox-glass rounded-2xl p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 hover:border-white/20 hover:shadow-[0_24px_60px_-20px_rgba(196,181,253,0.16)]"
            >
              <div>
                <div className="font-mono-hud text-[10px] uppercase tracking-[0.26em] text-slate-400">
                  {card.code}
                </div>
                <h3 className="font-display mt-4 text-xl font-medium text-slate-100">
                  {card.title}
                </h3>
                <p className="mt-3 text-sm text-slate-300/75 font-light leading-relaxed">
                  {card.description}
                </p>
              </div>
              <div className="mt-7 h-px w-full bg-gradient-to-r from-white/15 via-purple-200/20 to-transparent" />
            </article>
          ))}
        </div>
      </section>

      {/* ============================================================
          SECTION 3: 3-STEP VISUAL PROCESS (SPEAK -> RECOGNIZE -> UNDERSTAND)
      ============================================================ */}
      <section className="relative z-10 max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-16 sm:py-20 lg:py-24">
        <div className="relative">
          {/* Flowing horizontal silver-lavender particle line on desktop */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 60"
            preserveAspectRatio="none"
            className="hidden md:block pointer-events-none absolute top-3 left-[16.67%] w-[66.67%] h-12"
          >
            <defs>
              <linearGradient id="stepTrail" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
                <stop offset="50%" stopColor="rgba(196,181,253,0.55)" />
                <stop offset="100%" stopColor="rgba(219,234,254,0.15)" />
              </linearGradient>
            </defs>
            <path
              d="M 0 30 Q 300 4, 600 30 T 1200 30"
              fill="none"
              stroke="url(#stepTrail)"
              strokeWidth="1.2"
              strokeDasharray="4 6"
            />
          </svg>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-14 relative">
            {PROCESS_STEPS.map((item) => (
              <div
                key={item.step}
                className="flex flex-col items-center text-center px-4"
              >
                <div className="relative w-[72px] h-[72px] rounded-full vox-glass flex items-center justify-center shadow-[0_0_30px_rgba(196,181,253,0.12)]">
                  <span className="font-mono-hud text-xs tracking-[0.22em] text-slate-200">
                    {item.step}
                  </span>
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full border border-white/10"
                  />
                </div>
                <h3 className="font-display mt-6 text-2xl font-medium vox-silver-text">
                  {item.title}
                </h3>
                <p className="mt-2.5 max-w-xs text-sm text-slate-400 font-light leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 4: EMOTION PREVIEW (BEYOND WORDS. INTO EMOTIONS.)
      ============================================================ */}
      <section className="relative z-10 max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-16 sm:py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="text-[10px] uppercase tracking-[0.32em] text-slate-400/80 font-light">
              AFFECTIVE SPECTRUM
            </div>
            <h2 className="font-display mt-3 text-3xl sm:text-4xl lg:text-[2.75rem] font-medium leading-[1.1] [text-wrap:balance]">
              <span className="vox-silver-text">Beyond Words.</span>{' '}
              <span className="vox-lavender-glow block sm:inline">
                Into Emotions.
              </span>
            </h2>
            <p className="mt-5 text-[15px] text-slate-300/80 font-light leading-relaxed max-w-md">
              Words tell us what you say. Your voice helps us explore how you
              say it.
            </p>

            {/* Interactive readout for selected emotion */}
            <div className="mt-8 vox-glass-subtle rounded-2xl p-5 max-w-md">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase tracking-[0.26em] text-slate-400">
                  Selected Resonance
                </span>
                <span className="text-xs uppercase tracking-[0.22em] text-purple-200/90 font-medium">
                  {selectedEmotionMeta.label}
                </span>
              </div>
              <p className="mt-2.5 text-sm text-slate-200 font-light">
                {selectedEmotionMeta.descriptor}
              </p>
              <div className="mt-2 font-mono-hud text-[11px] text-slate-400/85">
                {selectedEmotionMeta.harmonic}
              </div>
            </div>
          </div>

          {/* Circular Silver Particle Visualization + Glowing Emotion Labels */}
          <div className="lg:col-span-7 flex items-center justify-center">
            <div className="relative w-[280px] h-[280px] min-[400px]:w-[340px] min-[400px]:h-[340px] sm:w-[420px] sm:h-[420px] flex items-center justify-center">
              <canvas
                ref={orbCanvasRef}
                aria-label="Interactive circular silver particle emotion resonance visualization"
                className="w-[240px] h-[240px] min-[400px]:w-[300px] min-[400px]:h-[300px] sm:w-[340px] sm:h-[340px] pointer-events-none"
              />

              {/* Center subtle label */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[9px] uppercase tracking-[0.34em] text-slate-400/80">
                  STATE
                </span>
                <span className="font-display mt-1 text-lg tracking-wide vox-lavender-glow">
                  {activeEmotion}
                </span>
              </div>

              {/* Orbiting Minimal Glowing Emotion Labels (Zero Emojis) */}
              {EMOTION_NODES.map((node) => {
                const rad = (node.angleDeg * Math.PI) / 180;
                const radiusPct = 44;
                const left = 50 + Math.cos(rad) * radiusPct;
                const top = 50 + Math.sin(rad) * radiusPct;
                const isSelected = activeEmotion === node.label;

                return (
                  <button
                    key={node.label}
                    type="button"
                    onMouseEnter={() => setActiveEmotion(node.label)}
                    onClick={() => setActiveEmotion(node.label)}
                    style={{ left: `${left}%`, top: `${top}%` }}
                    className={`-translate-x-1/2 -translate-y-1/2 absolute px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.22em] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-300 ${
                      isSelected
                        ? 'text-white bg-white/12 border border-purple-200/40 shadow-[0_0_24px_rgba(196,181,253,0.35)]'
                        : 'text-slate-300/80 bg-[#080a0f]/80 border border-white/10 hover:text-white hover:border-white/25'
                    }`}
                  >
                    {node.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 5: BOTTOM CTA
      ============================================================ */}
      <section className="relative z-10 max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-16 sm:py-20 lg:py-24">
        <div className="vox-glass rounded-3xl px-8 py-14 sm:px-14 sm:py-20 text-center relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-3xl overflow-hidden opacity-60"
            style={{
              background:
                'radial-gradient(600px circle at 50% 0%, rgba(196,181,253,0.12), transparent 65%)',
            }}
          />
          <div className="relative z-10 max-w-2xl mx-auto">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[2.75rem] font-medium vox-silver-text tracking-tight [text-wrap:balance]">
              Ready to let your voice be heard?
            </h2>
            <p className="mt-4 text-[15px] sm:text-base text-slate-300/80 font-light leading-relaxed">
              Step into a new way of experiencing speech, language, and emotion.
            </p>

            <div className="mt-9 flex justify-center">
              <button
                type="button"
                onClick={onStartExperience}
                className="group inline-flex items-center gap-3 px-8 py-4 rounded-full bg-gradient-to-b from-white/18 via-white/10 to-white/[0.04] border border-white/25 text-xs uppercase tracking-[0.22em] font-medium text-white whitespace-nowrap shrink-0 cursor-pointer backdrop-blur-xl shadow-[0_0_36px_rgba(196,181,253,0.2),inset_0_1px_0_rgba(255,255,255,0.28)] hover:border-white/45 hover:shadow-[0_0_48px_rgba(196,181,253,0.36)] transition-all duration-300"
              >
                <span>Begin Your Voice Experience</span>
                <span
                  aria-hidden="true"
                  className="group-hover:translate-x-1 transition-transform"
                >
                  →
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================
          SECTION 6: MINIMAL FOOTER
      ============================================================ */}
      <footer className="relative z-10 border-t border-white/[0.07] bg-[#030305]/80">
        <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 py-9 flex flex-col sm:flex-row flex-wrap lg:grid lg:grid-cols-[1fr_auto_1fr] items-center justify-between gap-6">
          <div className="flex items-center justify-start gap-2.5">
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-slate-300"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="4" y1="10" x2="4" y2="14" />
              <line x1="8" y1="7" x2="8" y2="17" />
              <line x1="12" y1="4" x2="12" y2="20" />
              <line x1="16" y1="7" x2="16" y2="17" />
              <line x1="20" y1="10" x2="20" y2="14" />
            </svg>
            <span className="text-[11px] font-light uppercase tracking-[0.34em] text-slate-300">
              VOX AI
            </span>
          </div>

          <div className="flex items-center gap-7 text-[11px] uppercase tracking-[0.22em] text-slate-400 font-light">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Home
            </button>
            <button
              type="button"
              onClick={onStartExperience}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Voice Lab
            </button>
            <button
              type="button"
              onClick={() => onNavigate('about')}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Privacy
            </button>
          </div>

          <div className="text-[11px] text-slate-500 font-light tracking-wide lg:text-right">
            © VOX AI — Voice Intelligence Experience
          </div>
        </div>
      </footer>

      {/* Privacy Modal */}
      {privacyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="VOX AI Privacy Overview"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
        >
          <div className="vox-glass rounded-2xl max-w-md w-full p-6 sm:p-7 relative">
            <button
              type="button"
              onClick={() => setPrivacyOpen(false)}
              aria-label="Close privacy dialog"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="text-[10px] uppercase tracking-[0.28em] text-slate-400">
              PRIVACY &amp; AUDIO HANDLING
            </div>
            <h3 className="font-display mt-2 text-xl font-medium vox-silver-text">
              Your Voice Stays Yours
            </h3>
            <p className="mt-3 text-sm text-slate-300/80 font-light leading-relaxed">
              Microphone access is activated only inside Voice Lab when you
              explicitly initiate recording. Spoken audio is analyzed transiently
              for transcription and emotional tone without permanent server-side
              voice storage, and your session history remains locally in your
              browser.
            </p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="px-5 py-2 rounded-full border border-white/20 text-xs uppercase tracking-[0.18em] text-slate-200 hover:text-white hover:border-white/40 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
