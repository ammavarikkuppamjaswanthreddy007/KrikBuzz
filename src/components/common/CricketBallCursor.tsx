import { useEffect, useRef } from 'react';

interface TrailParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

interface RippleRing {
  active: boolean;
  x: number;
  y: number;
  maxRadius: number;
  life: number;
  maxLife: number;
}

const BALL_RADIUS = 10.2;
const MAX_TRAIL = 26;
const MAX_SPARKS = 36;
const MAX_RIPPLES = 4;

const CURSOR_ACTIVE_CLASS = 'kbz-custom-cursor-active';
const DARK_SPARK_COLORS = ['#168BFF', '#83CFFF', '#FFE066', '#F4C86A', '#FFFFFF'];
const LIGHT_SPARK_COLORS = ['#315FEA', '#168BFF', '#F4C86A', '#E09F1F', '#83CFFF'];

// Deterministic subtle leather micro-texture coordinates (normalized inside unit sphere)
// so the red leather surface visibly rolls together with the curved white seam.
const LEATHER_SPECKS: ReadonlyArray<{ x: number; y: number; r: number; light: boolean }> = [
  { x: -0.45, y: -0.25, r: 0.7, light: true },
  { x: -0.32, y: 0.38, r: 0.65, light: false },
  { x: -0.18, y: -0.58, r: 0.6, light: true },
  { x: 0.22, y: -0.42, r: 0.7, light: false },
  { x: 0.34, y: 0.24, r: 0.75, light: false },
  { x: 0.48, y: -0.16, r: 0.6, light: true },
  { x: 0.14, y: 0.56, r: 0.65, light: false },
  { x: -0.58, y: 0.12, r: 0.6, light: false },
  { x: 0.05, y: -0.12, r: 0.55, light: true },
  { x: 0.54, y: 0.34, r: 0.55, light: false },
];

/**
 * Full-viewport 60fps canvas overlay that completely replaces the OS mouse arrow
 * on fine-pointer desktop devices (when reduced motion is not requested):
 * - Direct, zero-lag tracking centered at the exact pointer hotspot.
 * - Realistic 3D red leather cricket ball with rolling leather grain & white
 *   double-stitched seam that rotates naturally with movement direction.
 * - Controlled subtle electric-blue neon trail weighted by movement speed.
 * - Crisp golden-and-electric-blue particle burst + circular ripple on click.
 * - Zero React re-renders, pre-allocated pools, pointer-events: none, z-[9999].
 * - Automatically disabled on touch-only devices & prefers-reduced-motion.
 */
export function CricketBallCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const finePointerMQ = window.matchMedia?.('(pointer: fine) and (hover: hover)');
    const reducedMotionMQ = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const isEnabled = () => Boolean(finePointerMQ?.matches) && !reducedMotionMQ?.matches;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let active = false;
    let rafId = 0;
    let cleanupActiveListeners: (() => void) | null = null;

    const clearCanvas = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const start = () => {
      if (active) return;
      active = true;
      document.documentElement.classList.add(CURSOR_ACTIVE_CLASS);

      let dpr = Math.min(window.devicePixelRatio || 1, 2);
      let width = window.innerWidth;
      let height = window.innerHeight;

      const resize = () => {
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      resize();

      // Fixed pre-allocated pools (zero GC churn per frame)
      const trail: TrailParticle[] = Array.from({ length: MAX_TRAIL }, () => ({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 1.8,
        life: 0,
        maxLife: 1,
      }));
      const sparks: SparkParticle[] = Array.from({ length: MAX_SPARKS }, () => ({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 1.8,
        color: '#168BFF',
        life: 0,
        maxLife: 1,
      }));
      const ripples: RippleRing[] = Array.from({ length: MAX_RIPPLES }, () => ({
        active: false,
        x: 0,
        y: 0,
        maxRadius: 34,
        life: 0,
        maxLife: 1,
      }));

      let trailCursor = 0;
      let sparkCursor = 0;
      let rippleCursor = 0;

      let pointerSeen = false;
      let pointerInside = false;
      let ballX = width * 0.5;
      let ballY = height * 0.5;
      let lastEventX = ballX;
      let lastEventY = ballY;
      let pendingDx = 0;
      let pendingDy = 0;
      let angle = 0;
      let spinVel = 0;
      let scale = 1;
      let targetScale = 1;
      let alpha = 0;
      let targetAlpha = 1;
      let isInteractive = false;
      let isDark = document.documentElement.getAttribute('data-theme') !== 'light';
      let lastSpawnDist = 0;

      const themeObserver = new MutationObserver(() => {
        isDark = document.documentElement.getAttribute('data-theme') !== 'light';
      });
      themeObserver.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme'],
      });

      const updateHoverState = (target: EventTarget | null) => {
        const el = target instanceof Element ? target : null;
        if (el?.closest('input, textarea, [contenteditable="true"]')) {
          isInteractive = false;
          targetAlpha = 0.88;
          targetScale = 0.86;
        } else if (el?.closest('a, button, select, [role="button"], [role="tab"], label')) {
          isInteractive = true;
          targetAlpha = 1;
          targetScale = 1.12;
        } else {
          isInteractive = false;
          targetAlpha = 1;
          targetScale = 1;
        }
      };

      const spawnTrail = (x: number, y: number, dx: number, dy: number, speed: number) => {
        const p = trail[trailCursor];
        trailCursor = (trailCursor + 1) % MAX_TRAIL;
        const spread = Math.min(3.8, speed * 0.11);
        p.active = true;
        p.x = x - dx * 0.22 + (Math.random() - 0.5) * spread;
        p.y = y - dy * 0.22 + (Math.random() - 0.5) * spread;
        p.vx = -dx * 0.03 + (Math.random() - 0.5) * 0.28;
        p.vy = -dy * 0.03 + (Math.random() - 0.5) * 0.28;
        p.radius = Math.min(4.4, 1.65 + speed * 0.055);
        p.maxLife = Math.min(0.42, 0.22 + speed * 0.0032);
        p.life = p.maxLife;
      };

      const spawnBurst = (x: number, y: number) => {
        const palette = isDark ? DARK_SPARK_COLORS : LIGHT_SPARK_COLORS;
        const count = 18;
        for (let i = 0; i < count; i++) {
          const s = sparks[sparkCursor];
          sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
          const theta = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.24;
          const mag = 2.0 + Math.random() * 2.9;
          s.active = true;
          s.x = x;
          s.y = y;
          s.vx = Math.cos(theta) * mag;
          s.vy = Math.sin(theta) * mag;
          s.radius = 1.6 + Math.random() * 1.8;
          s.color = palette[i % palette.length];
          s.maxLife = 0.28 + Math.random() * 0.16;
          s.life = s.maxLife;
        }

        const r = ripples[rippleCursor];
        rippleCursor = (rippleCursor + 1) % MAX_RIPPLES;
        r.active = true;
        r.x = x;
        r.y = y;
        r.maxRadius = 40;
        r.maxLife = 0.34;
        r.life = r.maxLife;

        // Crisp tactile bat-impact recoil & slight spin kick
        spinVel += (Math.random() > 0.5 ? 1 : -1) * 0.22;
        scale = 0.84;
      };

      const onPointerMove = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        const x = e.clientX;
        const y = e.clientY;
        if (!pointerSeen) {
          lastEventX = x;
          lastEventY = y;
          pointerSeen = true;
          alpha = 1;
        } else {
          pendingDx += x - lastEventX;
          pendingDy += y - lastEventY;
          lastEventX = x;
          lastEventY = y;
        }
        // Instantaneous direct tracking — exact pointer location with zero lag
        ballX = x;
        ballY = y;
        pointerInside = true;
        updateHoverState(e.target);
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        ballX = e.clientX;
        ballY = e.clientY;
        lastEventX = e.clientX;
        lastEventY = e.clientY;
        pointerSeen = true;
        pointerInside = true;
        alpha = Math.max(alpha, 0.92);
        updateHoverState(e.target);
        spawnBurst(e.clientX, e.clientY);
      };

      const onPointerLeave = () => {
        pointerInside = false;
      };

      const onWindowBlur = () => {
        pointerInside = false;
      };

      const onPointerEnter = (e: PointerEvent) => {
        if (e.pointerType === 'touch') return;
        ballX = e.clientX;
        ballY = e.clientY;
        lastEventX = e.clientX;
        lastEventY = e.clientY;
        pointerSeen = true;
        pointerInside = true;
      };

      window.addEventListener('resize', resize, { passive: true });
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      window.addEventListener('pointerdown', onPointerDown, { passive: true });
      document.addEventListener('pointerenter', onPointerEnter, { passive: true });
      document.addEventListener('mouseleave', onPointerLeave);
      window.addEventListener('blur', onWindowBlur);

      const drawCricketBall = (x: number, y: number, r: number, rot: number, curAlpha: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = curAlpha;

        // Enhanced electric-blue neon halo (noticeable without overwhelming content)
        const haloRadius = r * (isInteractive ? 2.65 : 2.35);
        const halo = ctx.createRadialGradient(0, 0, r * 0.48, 0, 0, haloRadius);
        if (isDark) {
          halo.addColorStop(0, isInteractive ? 'rgba(22, 139, 255, 0.72)' : 'rgba(22, 139, 255, 0.58)');
          halo.addColorStop(0.45, 'rgba(75, 123, 255, 0.24)');
          halo.addColorStop(1, 'rgba(22, 139, 255, 0)');
        } else {
          halo.addColorStop(0, isInteractive ? 'rgba(49, 95, 234, 0.52)' : 'rgba(49, 95, 234, 0.4)');
          halo.addColorStop(0.48, 'rgba(22, 139, 255, 0.16)');
          halo.addColorStop(1, 'rgba(49, 95, 234, 0)');
        }
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
        ctx.fill();

        // Grounded soft drop shadow in Light Mode for clean separation on white surfaces
        if (!isDark) {
          ctx.fillStyle = 'rgba(23, 32, 51, 0.18)';
          ctx.beginPath();
          ctx.arc(1.1, 2.0, r * 0.96, 0, Math.PI * 2);
          ctx.fill();
        }

        // Rotating red leather sphere, subtle grain texture & curved white stitched seam
        ctx.save();
        ctx.rotate(rot);

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.clip();

        // Rich 3D crimson leather body
        const bodyGrad = ctx.createRadialGradient(
          -r * 0.32,
          -r * 0.34,
          r * 0.12,
          0,
          0,
          r * 1.08
        );
        bodyGrad.addColorStop(0, '#FF687B');
        bodyGrad.addColorStop(0.28, '#DC263F');
        bodyGrad.addColorStop(0.68, '#960E25');
        bodyGrad.addColorStop(1, '#440413');
        ctx.fillStyle = bodyGrad;
        ctx.fillRect(-r, -r, r * 2, r * 2);

        // Subtle leather pore/grain flecks that roll visibly with the ball
        for (let i = 0; i < LEATHER_SPECKS.length; i++) {
          const sp = LEATHER_SPECKS[i];
          ctx.fillStyle = sp.light ? 'rgba(255, 190, 200, 0.18)' : 'rgba(48, 4, 14, 0.28)';
          ctx.beginPath();
          ctx.arc(sp.x * r, sp.y * r, sp.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Recessed dark leather groove under seam
        ctx.strokeStyle = 'rgba(54, 4, 14, 0.62)';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(-r * 0.55, 0, r * 1.2, -0.94, 0.94);
        ctx.stroke();

        // Primary curved white double-stitched seam (tuned crisp for compact radius)
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.15;
        ctx.setLineDash([2.0, 1.45]);
        ctx.beginPath();
        ctx.arc(-r * 0.58, 0, r * 1.18, -1.0, 1.0);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(241, 245, 249, 0.92)';
        ctx.lineWidth = 1.0;
        ctx.setLineDash([1.85, 1.6]);
        ctx.beginPath();
        ctx.arc(-r * 0.47, 0, r * 1.22, -0.95, 0.95);
        ctx.stroke();
        ctx.setLineDash([]);

        // Secondary rear-side curved seam hint for continuous rolling depth
        ctx.strokeStyle = 'rgba(255, 224, 229, 0.4)';
        ctx.lineWidth = 0.8;
        ctx.setLineDash([1.4, 2.0]);
        ctx.beginPath();
        ctx.arc(r * 0.96, 0, r * 0.86, Math.PI - 0.72, Math.PI + 0.72);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.restore();

        // Non-rotating overhead studio specular gloss (keeps 3D lighting physically fixed)
        const gloss = ctx.createRadialGradient(-r * 0.36, -r * 0.38, 0, -r * 0.34, -r * 0.36, r * 0.52);
        gloss.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
        gloss.addColorStop(0.45, 'rgba(255, 255, 255, 0.14)');
        gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = gloss;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        // Crisp glowing electric-blue / royal-blue rim ring
        ctx.save();
        ctx.shadowColor = isDark ? '#168BFF' : '#315FEA';
        ctx.shadowBlur = isDark ? 8 : 5;
        ctx.strokeStyle = isDark
          ? isInteractive
            ? 'rgba(131, 207, 255, 1)'
            : 'rgba(131, 207, 255, 0.92)'
          : isInteractive
            ? 'rgba(49, 95, 234, 0.98)'
            : 'rgba(49, 95, 234, 0.84)';
        ctx.lineWidth = isInteractive ? 1.45 : 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        ctx.restore();
      };

      let lastTime = performance.now();

      const tick = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;

        ctx.clearRect(0, 0, width, height);

        // Consume accumulated exact mouse movement since last frame
        const moveDx = pendingDx;
        const moveDy = pendingDy;
        pendingDx = 0;
        pendingDy = 0;
        const speed = Math.hypot(moveDx, moveDy);

        // Natural physical rolling rotation tied directly to movement direction
        // (moving right spins CW, left CCW, vertical/diagonal blends smoothly)
        if (speed > 0.01) {
          const rollDelta = (moveDx * 0.85 + moveDy * 0.55) / BALL_RADIUS;
          angle += rollDelta * 0.72;
          spinVel = Math.max(-0.55, Math.min(0.55, spinVel * 0.5 + rollDelta * 0.28));
        }
        // Exponential deceleration so rotation coasts gently and stops when mouse stops
        spinVel *= Math.pow(0.008, dt);
        if (Math.abs(spinVel) > 0.0005) {
          angle += spinVel;
        } else {
          spinVel = 0;
        }

        // Fast snappy scale response for hover/click feedback
        const scaleEase = 1 - Math.pow(0.0002, dt);
        scale += (targetScale - scale) * scaleEase;
        alpha += ((pointerInside ? targetAlpha : 0) - alpha) * (1 - Math.pow(0.0005, dt));

        // Spawn brighter speed-weighted electric-blue neon trail behind the moving ball
        if (pointerInside && speed > 0.5) {
          lastSpawnDist += speed;
          const threshold = Math.max(3.6, 8.8 - speed * 0.14);
          if (lastSpawnDist >= threshold) {
            lastSpawnDist = 0;
            spawnTrail(ballX, ballY, moveDx, moveDy, speed);
          }
        } else {
          lastSpawnDist = 0;
        }

        // Draw electric-blue neon trail particles
        for (let i = 0; i < MAX_TRAIL; i++) {
          const p = trail[i];
          if (!p.active) continue;
          p.life -= dt;
          if (p.life <= 0) {
            p.active = false;
            continue;
          }
          p.x += p.vx;
          p.y += p.vy;
          const ratio = p.life / p.maxLife;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 2.25);
          if (isDark) {
            grad.addColorStop(0, `rgba(131, 207, 255, ${(ratio * 0.92).toFixed(3)})`);
            grad.addColorStop(0.48, `rgba(22, 139, 255, ${(ratio * 0.54).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(22, 139, 255, 0)');
          } else {
            grad.addColorStop(0, `rgba(49, 95, 234, ${(ratio * 0.68).toFixed(3)})`);
            grad.addColorStop(0.5, `rgba(22, 139, 255, ${(ratio * 0.34).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(49, 95, 234, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * 2.25, 0, Math.PI * 2);
          ctx.fill();
        }

        // Draw brighter circular click ripple rings
        for (let i = 0; i < MAX_RIPPLES; i++) {
          const r = ripples[i];
          if (!r.active) continue;
          r.life -= dt;
          if (r.life <= 0) {
            r.active = false;
            continue;
          }
          const progress = 1 - r.life / r.maxLife;
          const curRadius = 10 + (r.maxRadius - 10) * progress;
          const opacity = (1 - progress) * (isDark ? 0.95 : 0.78);
          ctx.save();
          ctx.shadowColor = isDark ? '#168BFF' : '#315FEA';
          ctx.shadowBlur = isDark ? 10 : 5;
          ctx.strokeStyle = isDark
            ? `rgba(131, 207, 255, ${opacity.toFixed(3)})`
            : `rgba(49, 95, 234, ${opacity.toFixed(3)})`;
          ctx.lineWidth = 2.2 * (1 - progress * 0.45);
          ctx.beginPath();
          ctx.arc(r.x, r.y, curRadius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Draw brighter golden & electric-blue click burst sparks
        for (let i = 0; i < MAX_SPARKS; i++) {
          const s = sparks[i];
          if (!s.active) continue;
          s.life -= dt;
          if (s.life <= 0) {
            s.active = false;
            continue;
          }
          s.x += s.vx;
          s.y += s.vy;
          s.vx *= 0.9;
          s.vy *= 0.9;
          const ratio = s.life / s.maxLife;
          ctx.save();
          ctx.globalAlpha = Math.min(1, ratio * 1.05);
          ctx.fillStyle = s.color;
          ctx.shadowColor = s.color;
          ctx.shadowBlur = isDark ? 11 : 6;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.radius * (0.48 + ratio * 0.56), 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Draw main 3D rotating cricket ball directly at exact pointer position
        if (pointerSeen && alpha > 0.02) {
          drawCricketBall(ballX, ballY, BALL_RADIUS * scale, angle, alpha);
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);

      cleanupActiveListeners = () => {
        window.cancelAnimationFrame(rafId);
        themeObserver.disconnect();
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerdown', onPointerDown);
        document.removeEventListener('pointerenter', onPointerEnter);
        document.removeEventListener('mouseleave', onPointerLeave);
        window.removeEventListener('blur', onWindowBlur);
        clearCanvas();
      };
    };

    const stop = () => {
      if (!active) return;
      active = false;
      document.documentElement.classList.remove(CURSOR_ACTIVE_CLASS);
      cleanupActiveListeners?.();
      cleanupActiveListeners = null;
    };

    const syncMode = () => {
      if (isEnabled()) {
        start();
      } else {
        stop();
      }
    };

    syncMode();
    finePointerMQ?.addEventListener?.('change', syncMode);
    reducedMotionMQ?.addEventListener?.('change', syncMode);

    return () => {
      finePointerMQ?.removeEventListener?.('change', syncMode);
      reducedMotionMQ?.removeEventListener?.('change', syncMode);
      stop();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[9999] pointer-events-none select-none"
    />
  );
}
