import React, { useEffect, useRef } from 'react';

interface AmbientParticlesProps {
  active: boolean;
  color: string;
  secondaryColor?: string;
  count?: number;
  antiMagic?: boolean;
}

/**
 * Editorial Canvas2D atmospheric particles.
 * Supports standard studio light motes AND Black Clover Anti-Magic mode
 * (pitch-black ink wisps outlined in glowing crimson mana!).
 */
export const AmbientParticles: React.FC<AmbientParticlesProps> = ({
  active,
  color,
  secondaryColor = '#E6B956',
  count = 14,
  antiMagic = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width));
      canvas.height = Math.max(1, Math.round(rect.height));
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const motes = Array.from({ length: count }, (_, i) => ({
      x: ((i * 71 + 19) % 100) / 100,
      y: ((i * 43 + 11) % 100) / 100,
      r: antiMagic ? 1.4 + (i % 4) * 0.7 : 0.7 + (i % 3) * 0.45,
      vx: antiMagic ? (i % 2 === 0 ? 0.0002 : -0.00018) : 0.00022 + (i % 3) * 0.00008,
      vy: antiMagic ? -0.00068 - (i % 4) * 0.00022 : -0.00025 - (i % 4) * 0.00008,
      phase: i * 1.37,
      alt: i % 3 === 0,
    }));

    let lastRender = 0;
    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (document.hidden || now - lastRender < 33) return;
      lastRender = now;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const m of motes) {
        m.x = (m.x + m.vx + Math.sin(now * 0.002 + m.phase) * (antiMagic ? 0.0004 : 0) + 1) % 1;
        m.y = (m.y + m.vy + 1) % 1;

        const breath = 0.5 + 0.5 * Math.sin(now * 0.0022 + m.phase);
        const px = m.x * w;
        const py = m.y * h;

        if (antiMagic) {
          // Black Clover Anti-Magic Ember: vivid crimson aura halo + pitch-black ink core!
          const alpha = 0.35 + 0.52 * breath;
          ctx.beginPath();
          ctx.arc(px, py, m.r * 2.5, 0, Math.PI * 2);
          ctx.fillStyle = '#E11D48';
          ctx.globalAlpha = alpha * 0.28;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(px, py, m.r * 1.25, 0, Math.PI * 2);
          ctx.fillStyle = m.alt ? '#FF2A4D' : '#080104';
          ctx.strokeStyle = '#FF1E44';
          ctx.lineWidth = 0.9;
          ctx.globalAlpha = alpha;
          ctx.fill();
          ctx.stroke();
        } else {
          const alpha = 0.12 + 0.34 * breath;
          const fill = m.alt ? secondaryColor : color;
          ctx.beginPath();
          ctx.arc(px, py, m.r * 2.6, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.globalAlpha = alpha * 0.18;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(px, py, m.r, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.globalAlpha = alpha;
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [active, color, secondaryColor, count, antiMagic]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    />
  );
};
