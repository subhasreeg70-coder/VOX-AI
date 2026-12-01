import React, { useEffect, useRef } from 'react';
import type { EnginePhase } from '../types/vox';

interface GalaxyAtmosphereProps {
  phase: EnginePhase;
  audioLevel: number;
  pointer: { x: number; y: number };
  minimal?: boolean;
}

interface DustStar {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  glow: boolean;
  tint: 'silver' | 'ice' | 'lavender';
  twinklePhase: number;
  twinkleSpeed: number;
}

interface FlowParticle {
  pathIndex: number;
  t: number;
  speed: number;
  size: number;
  alpha: number;
  history: Array<{ x: number; y: number }>;
}

export const GalaxyAtmosphere: React.FC<GalaxyAtmosphereProps> = ({
  phase,
  audioLevel,
  pointer,
  minimal = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(phase);
  const audioRef = useRef(audioLevel);
  const pointerRef = useRef(pointer);
  const minimalRef = useRef(minimal);

  useEffect(() => {
    minimalRef.current = minimal;
  }, [minimal]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    audioRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    pointerRef.current = pointer;
  }, [pointer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let stars: DustStar[] = [];
    let flowParticles: FlowParticle[] = [];
    let smoothLevel = 0;
    let smoothPx = 50;
    let smoothPy = 45;
    let time = 0;

    const initScene = (w: number, h: number) => {
      const starCount = Math.min(200, Math.max(95, Math.floor((w * h) / 9600)));
      stars = Array.from({ length: starCount }, (_, i) => {
        const z = 0.25 + Math.random() * 0.75;
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          z,
          vx: (Math.random() - 0.5) * 0.07 * z,
          vy: (-0.025 - Math.random() * 0.08) * z,
          radius: 0.45 + Math.random() * 1.2 * z,
          alpha: 0.14 + Math.random() * 0.52,
          glow: Math.random() > 0.78,
          tint: i % 5 === 0 ? 'lavender' : i % 3 === 0 ? 'ice' : 'silver',
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.008 + Math.random() * 0.016,
        };
      });

      flowParticles = Array.from({ length: 24 }, (_, i) => ({
        pathIndex: i % 4,
        t: Math.random(),
        speed: 0.00048 + Math.random() * 0.00055,
        size: 0.85 + Math.random() * 1.2,
        alpha: 0.26 + Math.random() * 0.42,
        history: [],
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initScene(width, height);
    };

    resize();
    window.addEventListener('resize', resize);

    const evalPath = (pathIndex: number, t: number, tOffset: number) => {
      const x = t * (width + 160) - 80;
      const baseY =
        pathIndex === 0
          ? height * 0.2
          : pathIndex === 1
            ? height * 0.36
            : pathIndex === 2
              ? height * 0.62
              : height * 0.78;
      const amp = pathIndex % 2 === 0 ? height * 0.06 : height * 0.08;
      const freq = pathIndex === 1 ? 2.0 : 1.6;
      const phaseShift = pathIndex * 1.4 + tOffset * 0.1;
      const y =
        baseY +
        Math.sin(t * Math.PI * freq + phaseShift) * amp +
        Math.cos(t * Math.PI * 0.8 - phaseShift * 0.6) * (amp * 0.35);
      return { x, y };
    };

    const render = () => {
      const currentPhase = phaseRef.current;
      const targetLevel = audioRef.current;
      smoothLevel += (targetLevel - smoothLevel) * 0.16;
      smoothPx += (pointerRef.current.x - smoothPx) * 0.04;
      smoothPy += (pointerRef.current.y - smoothPy) * 0.04;

      const parallaxX = (smoothPx - 50) * 0.4;
      const parallaxY = (smoothPy - 50) * 0.3;

      const speedMultiplier =
        currentPhase === 'listening'
          ? 1 + smoothLevel * 2.6
          : currentPhase === 'processing'
            ? 1.8
            : 1;

      time += 0.014 * speedMultiplier;

      ctx.clearRect(0, 0, width, height);

      if (!minimalRef.current) {
        for (let p = 0; p < 4; p++) {
          ctx.beginPath();
          const steps = 44;
          for (let s = 0; s <= steps; s++) {
            const pt = evalPath(p, s / steps, time);
            const px = pt.x - parallaxX * (0.14 + p * 0.05);
            const py = pt.y - parallaxY * (0.14 + p * 0.05);
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          const pathAlpha =
            currentPhase === 'listening'
              ? 0.032 + smoothLevel * 0.05
              : 0.02;
          ctx.strokeStyle = `rgba(210, 222, 245, ${pathAlpha})`;
          ctx.lineWidth = 0.75;
          ctx.stroke();
        }

        for (const fp of flowParticles) {
          if (!prefersReducedMotion) {
            fp.t += fp.speed * speedMultiplier;
            if (fp.t > 1) {
              fp.t = 0;
              fp.history = [];
            }
          }
          const pt = evalPath(fp.pathIndex, fp.t, time);
          const px = pt.x - parallaxX * 0.35;
          const py = pt.y - parallaxY * 0.35;

          fp.history.push({ x: px, y: py });
          if (fp.history.length > 15) fp.history.shift();

          if (fp.history.length > 2) {
            for (let i = 1; i < fp.history.length; i++) {
              const frac = i / fp.history.length;
              const trailAlpha =
                fp.alpha *
                frac *
                (currentPhase === 'listening' ? 0.35 + smoothLevel * 0.45 : 0.24);
              ctx.beginPath();
              ctx.moveTo(fp.history[i - 1].x, fp.history[i - 1].y);
              ctx.lineTo(fp.history[i].x, fp.history[i].y);
              ctx.strokeStyle = `rgba(220, 232, 250, ${trailAlpha})`;
              ctx.lineWidth = fp.size * frac;
              ctx.stroke();
            }
          }

          ctx.beginPath();
          ctx.arc(px, py, fp.size, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(242, 246, 255, ${
            fp.alpha * (currentPhase === 'listening' ? 0.8 + smoothLevel * 0.4 : 0.72)
          })`;
          ctx.fill();
        }
      }

      for (const s of stars) {
        if (!prefersReducedMotion) {
          s.x += s.vx * speedMultiplier;
          s.y += s.vy * speedMultiplier;
          if (s.y < -12) s.y = height + 12;
          if (s.y > height + 12) s.y = -12;
          if (s.x < -12) s.x = width + 12;
          if (s.x > width + 12) s.x = -12;
          s.twinklePhase += s.twinkleSpeed * speedMultiplier;
        }

        const drawX = s.x - parallaxX * s.z;
        const drawY = s.y - parallaxY * s.z;
        const twinkle = 0.45 + 0.55 * Math.sin(s.twinklePhase);
        const alpha =
          s.alpha *
          twinkle *
          (currentPhase === 'listening' ? 0.85 + smoothLevel * 0.45 : 0.9);

        const rgb =
          s.tint === 'lavender'
            ? '216, 205, 254'
            : s.tint === 'ice'
              ? '205, 228, 252'
              : '235, 240, 248';

        if (s.glow && !minimalRef.current) {
          const bloom = ctx.createRadialGradient(
            drawX,
            drawY,
            0,
            drawX,
            drawY,
            s.radius * 5
          );
          bloom.addColorStop(0, `rgba(${rgb}, ${alpha * 0.52})`);
          bloom.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(drawX, drawY, s.radius * 5, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(drawX, drawY, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${Math.min(1, alpha)})`;
        ctx.fill();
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

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 w-full h-full"
    />
  );
};
