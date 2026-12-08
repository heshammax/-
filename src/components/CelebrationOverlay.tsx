import { useEffect, useRef } from 'react';

interface FireworkRocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  exploded: boolean;
}

interface CelebrationParticle {
  kind: 'spark' | 'confetti' | 'star';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  spin: number;
  wobblePhase: number;
}

const CELEBRATION_PALETTE = [
  '#F4D77A',
  '#7FA9C9',
  '#A8C9A0',
  '#E8AEB5',
  '#F59E0B',
  '#3B82F6',
];

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = color;
  ctx.strokeStyle = '#343434';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function CelebrationOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rockets: FireworkRocket[] = [];
    const particles: CelebrationParticle[] = [];

    const isMobile =
      typeof window !== 'undefined' &&
      (window.innerWidth < 768 || navigator.maxTouchPoints > 0);
    const maxParticles = isMobile ? 120 : 210;

    const spawnFireworkBurst = (bx: number, by: number, baseColor: string) => {
      const sparkCount = isMobile ? 22 : 34;
      for (let i = 0; i < sparkCount; i++) {
        if (particles.length >= maxParticles) particles.shift();
        const angle = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
        const speed = 110 + Math.random() * 195;
        particles.push({
          kind: i % 5 === 0 ? 'star' : 'spark',
          x: bx,
          y: by,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: i % 5 === 0 ? 7 + Math.random() * 4 : 3.2 + Math.random() * 2.5,
          color:
            i % 3 === 0
              ? CELEBRATION_PALETTE[Math.floor(Math.random() * CELEBRATION_PALETTE.length)]
              : baseColor,
          alpha: 1,
          life: 1.05 + Math.random() * 0.55,
          maxLife: 1.5,
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 6,
          wobblePhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const spawnConfettiBatch = (w: number, count: number) => {
      for (let i = 0; i < count; i++) {
        if (particles.length >= maxParticles) particles.shift();
        const isStar = i % 6 === 0;
        particles.push({
          kind: isStar ? 'star' : 'confetti',
          x: Math.random() * w,
          y: -15 - Math.random() * 90,
          vx: (Math.random() - 0.5) * 85,
          vy: 75 + Math.random() * 125,
          size: isStar ? 7 + Math.random() * 4 : 7 + Math.random() * 6,
          color: CELEBRATION_PALETTE[Math.floor(Math.random() * CELEBRATION_PALETTE.length)],
          alpha: 1,
          life: 3.4 + Math.random() * 1.8,
          maxLife: 4.8,
          rotation: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 7,
          wobblePhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const launchRocket = (w: number, h: number, sideHint?: 'left' | 'right' | 'center') => {
      const startX =
        sideHint === 'left'
          ? w * (0.12 + Math.random() * 0.18)
          : sideHint === 'right'
          ? w * (0.7 + Math.random() * 0.18)
          : w * (0.18 + Math.random() * 0.64);
      const targetY = h * (0.14 + Math.random() * 0.28);
      rockets.push({
        x: startX,
        y: h + 12,
        vx: (Math.random() - 0.5) * 60,
        vy: -(480 + Math.random() * 170),
        targetY,
        color: CELEBRATION_PALETTE[Math.floor(Math.random() * CELEBRATION_PALETTE.length)],
        exploded: false,
      });
    };

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    const syncBounds = () => {
      const r = canvas.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        viewW = r.width;
        viewH = r.height;
      }
    };
    syncBounds();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncBounds) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', syncBounds);

    spawnConfettiBatch(viewW, isMobile ? 42 : 68);
    launchRocket(viewW, viewH, 'left');
    launchRocket(viewW, viewH, 'right');

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let nextRocketAt = 0.55;
    let nextConfettiAt = 0.85;

    const frame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.round(viewW * dpr);
      const targetH = Math.round(viewH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      // Emit bursts & confetti across the ~6-second celebration window
      if (elapsed <= 5.2 && elapsed >= nextRocketAt) {
        nextRocketAt = elapsed + (isMobile ? 0.85 : 0.65);
        launchRocket(
          viewW,
          viewH,
          Math.random() < 0.5 ? 'left' : 'right'
        );
      }
      if (elapsed <= 4.6 && elapsed >= nextConfettiAt) {
        nextConfettiAt = elapsed + 0.9;
        spawnConfettiBatch(viewW, isMobile ? 16 : 26);
      }

      // Update & draw rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 260 * dt;

        ctx.save();
        ctx.fillStyle = r.color;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (r.y <= r.targetY || r.vy >= -40) {
          spawnFireworkBurst(r.x, r.y, r.color);
          rockets.splice(i, 1);
        }
      }

      // Update & draw sparks, confetti, stars
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0 || p.y > viewH + 40) {
          particles.splice(i, 1);
          continue;
        }

        if (p.kind === 'spark') {
          p.vx *= Math.pow(0.28, dt);
          p.vy = p.vy * Math.pow(0.35, dt) + 210 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.alpha = Math.max(0, Math.min(1, p.life / 0.8));

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'confetti') {
          p.wobblePhase += dt * 6;
          p.x += (p.vx + Math.sin(p.wobblePhase) * 38) * dt;
          p.y += p.vy * dt;
          p.vy = Math.min(240, p.vy + 45 * dt);
          p.rotation += p.spin * dt;
          p.alpha = Math.min(1, p.life / 0.9);

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          const tiltScale = Math.cos(p.wobblePhase * 0.8);
          ctx.fillStyle = p.color;
          ctx.strokeStyle = 'rgba(52, 52, 52, 0.35)';
          ctx.lineWidth = 0.8;
          ctx.fillRect(-p.size * 0.5, -p.size * 0.28 * tiltScale, p.size, p.size * 0.56 * tiltScale);
          ctx.restore();
        } else {
          p.wobblePhase += dt * 4;
          p.x += (p.vx + Math.cos(p.wobblePhase) * 24) * dt;
          p.y += p.vy * dt;
          p.vy += 90 * dt;
          p.rotation += p.spin * dt;
          p.alpha = Math.min(1, p.life / 0.85);
          drawStarShape(ctx, p.x, p.y, p.size, p.rotation, p.color, p.alpha);
        }
      }

      if (elapsed < 7.2 || rockets.length > 0 || particles.length > 0) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, viewW, viewH);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', syncBounds);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 w-full h-full"
    />
  );
}
