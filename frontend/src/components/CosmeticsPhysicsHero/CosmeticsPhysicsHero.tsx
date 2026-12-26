'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import Link from 'next/link';
import Matter from 'matter-js';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Sparkles, RotateCcw, Plus, Hand, ChevronDown } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { HERO_THEMES } from '@/config/heroThemes';
import {
  COSMETIC_SPECS,
  CosmeticSpec,
  createCosmeticSpriteMap,
} from './cosmeticSprites';
import styles from './CosmeticsPhysicsHero.module.css';

interface CosmeticBody extends Matter.Body {
  cosmeticSpec?: CosmeticSpec;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  decay: number;
  color: string;
  rotation: number;
}

const MAX_BODIES = 26;

const INITIAL_ORDER: CosmeticSpec['kind'][] = [
  'lipstick',
  'eyeshadow',
  'cleanser',
  'perfume',
  'lip-gloss',
  'brush',
  'lip-liner',
  'toner',
  'eyeliner',
  'serum',
  'blush',
  'nail-polish',
  'mascara',
  'cream-jar',
  'lipstick',
  'eyeshadow',
];

export default function CosmeticsPhysicsHero() {
  const { lang } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const heroCardRef = useRef<HTMLDivElement>(null);

  const engineRef = useRef<Matter.Engine | null>(null);
  const cosmeticBodiesRef = useRef<CosmeticBody[]>([]);
  const spawnItemRef = useRef<((spec: CosmeticSpec, xRatio?: number, yOffset?: number) => void) | null>(null);
  const shakeAllRef = useRef<(() => void) | null>(null);

  const { themeIndex, activeTheme, activeHeroInk, isMobileHero, selectTheme } = useTheme();
  const sparkleColorsRef = useRef<string[]>(activeTheme.sparkleColors);
  const [loadedIndices, setLoadedIndices] = useState<number[]>(() => [themeIndex]);

  const [selectedItem, setSelectedItem] = useState<CosmeticSpec | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    sparkleColorsRef.current = activeTheme.sparkleColors;
  }, [activeTheme]);

  // Mount active theme immediately and gently warm up the next theme after initial paint
  // so mobile never downloads all 10 high-res backgrounds at once.
  useEffect(() => {
    setLoadedIndices((prev) => (prev.includes(themeIndex) ? prev : [...prev, themeIndex]));
    const nextIdx = (themeIndex + 1) % HERO_THEMES.length;
    const warmTimer = setTimeout(() => {
      setLoadedIndices((prev) => (prev.includes(nextIdx) ? prev : [...prev, nextIdx]));
    }, 2800);
    return () => clearTimeout(warmTimer);
  }, [themeIndex]);

  const handleSelectTheme = (idx: number) => {
    selectTheme(idx);
  };

  const showItemToast = useCallback((spec: CosmeticSpec) => {
    setSelectedItem(spec);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setSelectedItem(null), 4500);
  }, []);

  const copy = (() => {
    switch (lang) {
      case 'arm':
        return {
          eyebrow: 'ONEGA BEAUTY ATELIER',
          slogan: 'Գեղեցիկը մեր աչքերով',
          hint: 'Բռնեք և նետեք',
          dropMore: 'Ավելացնել',
          shake: 'Թափահարել',
        };
      case 'ru':
        return {
          eyebrow: 'ONEGA BEAUTY ATELIER',
          slogan: 'Красота нашими глазами',
          hint: 'Хватайте и бросайте',
          dropMore: 'Ещё косметики',
          shake: 'Встряхнуть',
        };
      case 'en':
      default:
        return {
          eyebrow: 'ONEGA BEAUTY ATELIER',
          slogan: 'Beauty through our eyes',
          hint: 'Grab & toss',
          dropMore: 'Drop More',
          shake: 'Shake',
        };
    }
  })();

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    if (!section || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobileDevice =
      window.innerWidth < 768 || window.matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobileDevice ? 1.25 : 2);
    const sprites = createCosmeticSpriteMap(isMobileDevice ? 1.25 : 2);
    const maxBodies = isMobileDevice ? 12 : MAX_BODIES;

    const getSize = () => ({
      width: section.clientWidth,
      height: section.clientHeight,
    });

    let { width, height } = getSize();
    const resizeCanvas = () => {
      const next = getSize();
      width = next.width;
      height = next.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resizeCanvas();

    // Graceful static flat-lay for reduced motion users
    if (prefersReducedMotion) {
      const drawStatic = () => {
        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, width, height);
        const count = Math.min(COSMETIC_SPECS.length, width < 640 ? 6 : 10);
        for (let i = 0; i < count; i++) {
          const spec = COSMETIC_SPECS[i];
          const sprite = sprites.get(spec.kind);
          if (!sprite) continue;
          const x = ((i + 0.5) / count) * width;
          const y = height - spec.height / 2 - 20;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate((i % 2 === 0 ? 1 : -1) * 0.14);
          ctx.shadowColor = 'rgba(60, 35, 30, 0.18)';
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 8;
          ctx.drawImage(sprite, -spec.width / 2, -spec.height / 2, spec.width, spec.height);
          ctx.restore();
        }
        ctx.restore();
      };
      drawStatic();
      const ro = new ResizeObserver(() => {
        resizeCanvas();
        drawStatic();
      });
      ro.observe(section);
      return () => ro.disconnect();
    }

    // Create Matter.js physics engine (lighter solver on mobile for steady 60fps)
    const engine = Matter.Engine.create({
      gravity: { x: 0, y: 1.08, scale: 0.001 },
      positionIterations: isMobileDevice ? 4 : 8,
      velocityIterations: isMobileDevice ? 4 : 6,
    });
    engineRef.current = engine;
    const world = engine.world;

    const wallThickness = 120;
    const createBoundaries = (w: number, h: number) => {
      const floor = Matter.Bodies.rectangle(
        w / 2,
        h + wallThickness / 2 - 6,
        w + wallThickness * 2,
        wallThickness,
        { isStatic: true, friction: 0.7, restitution: 0.35, label: 'floor' },
      );
      const leftWall = Matter.Bodies.rectangle(
        -wallThickness / 2,
        h / 2 - 300,
        wallThickness,
        h + 1200,
        { isStatic: true, friction: 0.4, restitution: 0.5, label: 'leftWall' },
      );
      const rightWall = Matter.Bodies.rectangle(
        w + wallThickness / 2,
        h / 2 - 300,
        wallThickness,
        h + 1200,
        { isStatic: true, friction: 0.4, restitution: 0.5, label: 'rightWall' },
      );
      return [floor, leftWall, rightWall];
    };

    let boundaries = createBoundaries(width, height);
    Matter.Composite.add(world, boundaries);

    // Static collider matching the bottom frosted hero slogan card
    let cardCollider: Matter.Body | null = null;
    const syncCardCollider = () => {
      if (cardCollider) {
        Matter.Composite.remove(world, cardCollider);
        cardCollider = null;
      }
      const cardEl = heroCardRef.current;
      if (!cardEl) return;
      const sectionRect = section.getBoundingClientRect();
      const cardRect = cardEl.getBoundingClientRect();
      if (cardRect.width <= 0 || cardRect.height <= 0) return;

      const cx = cardRect.left - sectionRect.left + cardRect.width / 2;
      const cy = cardRect.top - sectionRect.top + cardRect.height / 2;
      cardCollider = Matter.Bodies.rectangle(cx, cy, cardRect.width - 8, cardRect.height - 8, {
        isStatic: true,
        chamfer: { radius: 24 },
        restitution: 0.42,
        friction: 0.55,
        label: 'heroCard',
      });
      Matter.Composite.add(world, cardCollider);
    };
    syncCardCollider();
    const colliderSettleTimer = setTimeout(syncCardCollider, 920);

    // Scale factor for smaller mobile screens
    const getScale = () => (width < 640 ? 0.82 : width < 1024 ? 0.9 : 1);

    const spawnItem = (spec: CosmeticSpec, xRatio?: number, yOffset = -90) => {
      const s = getScale();
      const bw = spec.width * s;
      const bh = spec.height * s;
      const margin = Math.max(60, bw);
      const x =
        xRatio !== undefined
          ? margin + xRatio * Math.max(40, width - margin * 2)
          : margin + Math.random() * Math.max(40, width - margin * 2);

      const commonOptions: Matter.IBodyDefinition = {
        restitution: spec.restitution,
        friction: spec.friction,
        frictionAir: 0.008,
        density: spec.density,
        angle: (Math.random() - 0.5) * 0.9,
      };

      const body: CosmeticBody = spec.isCircle
        ? Matter.Bodies.circle(x, yOffset, bw / 2, commonOptions)
        : Matter.Bodies.rectangle(x, yOffset, bw, bh, {
            ...commonOptions,
            chamfer: spec.chamfer ? { radius: spec.chamfer * s } : undefined,
          });

      body.cosmeticSpec = spec;
      Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.09);

      Matter.Composite.add(world, body);
      cosmeticBodiesRef.current.push(body);
      wakePhysics();

      while (cosmeticBodiesRef.current.length > maxBodies) {
        const oldest = cosmeticBodiesRef.current.shift();
        if (oldest) {
          Matter.Composite.remove(world, oldest);
        }
      }
    };
    spawnItemRef.current = spawnItem;

    const shakeAll = () => {
      for (const body of cosmeticBodiesRef.current) {
        Matter.Body.setVelocity(body, {
          x: (Math.random() - 0.5) * 14,
          y: -(10 + Math.random() * 10),
        });
        Matter.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.25);
      }
      wakePhysics();
    };
    shakeAllRef.current = shakeAll;

    // Staggered luxury cascade from the ceiling on load
    const spawnTimers: ReturnType<typeof setTimeout>[] = [];
    const initialCount = width < 640 ? 7 : INITIAL_ORDER.length;
    for (let i = 0; i < initialCount; i++) {
      const kind = INITIAL_ORDER[i % INITIAL_ORDER.length];
      const spec = COSMETIC_SPECS.find((item) => item.kind === kind) || COSMETIC_SPECS[0];
      const spreadX = (i + 0.5) / initialCount;
      const jitterX = Math.max(0.04, Math.min(0.96, spreadX + (Math.random() - 0.5) * 0.12));
      const timer = setTimeout(() => {
        spawnItem(spec, jitterX, -70 - Math.random() * 80);
      }, 120 + i * 115);
      spawnTimers.push(timer);
    }

    // Mouse / Touch Drag & Throw via Matter.MouseConstraint
    const mouse = Matter.Mouse.create(canvas);
    mouse.pixelRatio = dpr;

    const mouseAny = mouse as any;
    if (mouseAny.mousewheel) {
      mouse.element.removeEventListener('wheel', mouseAny.mousewheel);
      mouse.element.removeEventListener('mousewheel', mouseAny.mousewheel);
      mouse.element.removeEventListener('DOMMouseScroll', mouseAny.mousewheel);
    }

    const mouseConstraint = Matter.MouseConstraint.create(engine, {
      mouse,
      constraint: {
        stiffness: 0.24,
        damping: 0.12,
        render: { visible: false },
      },
    });
    Matter.Composite.add(world, mouseConstraint);

    let pointerDownPos: { x: number; y: number } | null = null;
    let pointerDownBody: CosmeticBody | null = null;
    let isDraggingTouchBody = false;

    const getCanvasPoint = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return { x: clientX - rect.left, y: clientY - rect.top };
    };

    const findHitBody = (pt: { x: number; y: number }, pad = 0): CosmeticBody | null => {
      const direct = Matter.Query.point(cosmeticBodiesRef.current, pt);
      if (direct.length > 0) return direct[0] as CosmeticBody;
      if (pad <= 0) return null;
      const nearby = Matter.Query.region(cosmeticBodiesRef.current, {
        min: { x: pt.x - pad, y: pt.y - pad },
        max: { x: pt.x + pad, y: pt.y + pad },
      });
      if (nearby.length === 0) return null;
      let closest = nearby[0] as CosmeticBody;
      let bestDist = Math.hypot(closest.position.x - pt.x, closest.position.y - pt.y);
      for (let i = 1; i < nearby.length; i++) {
        const candidate = nearby[i] as CosmeticBody;
        const d = Math.hypot(candidate.position.x - pt.x, candidate.position.y - pt.y);
        if (d < bestDist) {
          bestDist = d;
          closest = candidate;
        }
      }
      return closest;
    };

    const handlePointerDown = (e: PointerEvent) => {
      wakePhysics();
      const pt = getCanvasPoint(e.clientX, e.clientY);
      const isTouch = e.pointerType === 'touch';
      const hit = findHitBody(pt, isTouch ? 16 : 0);
      if (hit) {
        pointerDownPos = pt;
        pointerDownBody = hit;
        canvas.style.cursor = 'grabbing';
        if (isTouch && Matter.Query.point([hit], pt).length > 0) {
          isDraggingTouchBody = true;
        }
      } else {
        pointerDownPos = null;
        pointerDownBody = null;
        isDraggingTouchBody = false;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pt = getCanvasPoint(e.clientX, e.clientY);
      section.style.setProperty('--mx', `${pt.x}px`);
      section.style.setProperty('--my', `${pt.y}px`);
      if (mouseConstraint.body) {
        canvas.style.cursor = 'grabbing';
        return;
      }
      const hits = Matter.Query.point(cosmeticBodiesRef.current, pt);
      canvas.style.cursor = hits.length > 0 ? 'grab' : 'default';
    };

    const handlePointerUp = (e: PointerEvent) => {
      canvas.style.cursor = 'default';
      isDraggingTouchBody = false;
      if (pointerDownPos && pointerDownBody?.cosmeticSpec) {
        const pt = getCanvasPoint(e.clientX, e.clientY);
        const dist = Math.hypot(pt.x - pointerDownPos.x, pt.y - pointerDownPos.y);
        const tapThreshold = e.pointerType === 'touch' ? 12 : 7;
        if (dist < tapThreshold) {
          showItemToast(pointerDownBody.cosmeticSpec);
        }
      }
      pointerDownPos = null;
      pointerDownBody = null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (isDraggingTouchBody && e.cancelable) {
        e.preventDefault();
      }
    };

    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    canvas.addEventListener('touchmove', handleTouchMove, { passive: false });

    const resizeObserver = new ResizeObserver(() => {
      const next = getSize();
      // Ignore iOS/Android dynamic browser toolbar height jitters during scroll
      if (isMobileDevice && next.width === width && Math.abs(next.height - height) < 100) {
        return;
      }
      resizeCanvas();
      for (const b of boundaries) {
        Matter.Composite.remove(world, b);
      }
      boundaries = createBoundaries(width, height);
      Matter.Composite.add(world, boundaries);
      syncCardCollider();
      wakePhysics();
    });
    resizeObserver.observe(section);
    if (heroCardRef.current) {
      resizeObserver.observe(heroCardRef.current);
    }

    let isVisible = true;
    const sparkles: SparkleParticle[] = [];
    let rafId = 0;
    let lastTime = performance.now();
    let settledFrames = 0;
    let physicsAwake = true;
    const targetFrameMs = isMobileDevice ? 30 : 0;

    const wakePhysics = () => {
      settledFrames = 0;
      physicsAwake = true;
      ensureLoopRunning();
    };

    const drawFourPointStar = (
      context: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      rot: number,
    ) => {
      context.save();
      context.translate(x, y);
      context.rotate(rot);
      context.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        context.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        const mid = a + Math.PI / 4;
        context.lineTo(Math.cos(mid) * r * 0.28, Math.sin(mid) * r * 0.28);
      }
      context.closePath();
      context.fill();
      context.restore();
    };

    const render = (now: number) => {
      if (!isVisible || document.hidden || !physicsAwake) {
        rafId = 0;
        return;
      }

      rafId = requestAnimationFrame(render);
      const rawDelta = now - lastTime;
      if (targetFrameMs > 0 && rawDelta < targetFrameMs) {
        return;
      }
      const delta = Math.min(rawDelta, 32);
      lastTime = now;

      Matter.Engine.update(engine, delta);

      const palette = sparkleColorsRef.current;
      const maxSparkles = isMobileDevice ? 18 : 64;
      let maxMotion = 0;

      for (const body of cosmeticBodiesRef.current) {
        if (body.position.y > height + 180 || body.position.x < -160 || body.position.x > width + 160) {
          Matter.Body.setPosition(body, {
            x: 80 + Math.random() * Math.max(60, width - 160),
            y: -80,
          });
          Matter.Body.setVelocity(body, { x: 0, y: 0 });
        }

        const speed = Math.hypot(body.velocity.x, body.velocity.y);
        const motion = speed + Math.abs(body.angularVelocity) * 8;
        if (motion > maxMotion) maxMotion = motion;
        if (speed > 8.5 && sparkles.length < maxSparkles && Math.random() < 0.45) {
          sparkles.push({
            x: body.position.x + (Math.random() - 0.5) * 26,
            y: body.position.y + (Math.random() - 0.5) * 26,
            vx: -body.velocity.x * 0.08 + (Math.random() - 0.5) * 1.1,
            vy: -body.velocity.y * 0.08 + (Math.random() - 0.5) * 1.1 - 0.3,
            size: 3.5 + Math.random() * 4.5,
            alpha: 0.9,
            decay: 0.022 + Math.random() * 0.016,
            color: palette[Math.floor(Math.random() * palette.length)],
            rotation: Math.random() * Math.PI,
          });
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.alpha -= sp.decay;
        sp.rotation += 0.06;
        if (sp.alpha <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = sp.alpha;
        ctx.fillStyle = sp.color;
        if (!isMobileDevice) {
          ctx.shadowColor = sp.color;
          ctx.shadowBlur = 8;
        }
        drawFourPointStar(ctx, sp.x, sp.y, sp.size * sp.alpha + 1.2, sp.rotation);
        ctx.restore();
      }

      const scale = getScale();
      const heldBody = mouseConstraint.body;

      for (const body of cosmeticBodiesRef.current) {
        const spec = body.cosmeticSpec;
        if (!spec) continue;
        const sprite = sprites.get(spec.kind);
        if (!sprite) continue;

        const isHeld = heldBody === body;
        const drawW = spec.width * scale * (isHeld ? 1.05 : 1);
        const drawH = spec.height * scale * (isHeld ? 1.05 : 1);

        ctx.save();
        ctx.translate(body.position.x, body.position.y);
        ctx.rotate(body.angle);
        if (!isMobileDevice) {
          ctx.shadowColor = isHeld ? 'rgba(30, 18, 16, 0.36)' : 'rgba(24, 14, 12, 0.24)';
          ctx.shadowBlur = isHeld ? 26 : 16;
          ctx.shadowOffsetX = isHeld ? 4 : 2;
          ctx.shadowOffsetY = isHeld ? 14 : 8;
        }

        ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      ctx.restore();

      // Auto-sleep physics once cosmetics settle so mobile scrolling & theme switches use 0% canvas CPU/GPU
      if (
        !heldBody &&
        sparkles.length === 0 &&
        cosmeticBodiesRef.current.length >= initialCount &&
        maxMotion < 0.14
      ) {
        settledFrames += 1;
        if (settledFrames > (isMobileDevice ? 24 : 50)) {
          physicsAwake = false;
          if (rafId !== 0) {
            cancelAnimationFrame(rafId);
            rafId = 0;
          }
        }
      } else {
        settledFrames = 0;
      }
    };

    const ensureLoopRunning = () => {
      if (isVisible && !document.hidden && physicsAwake && rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(render);
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) {
          ensureLoopRunning();
        } else if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      { threshold: 0.02 },
    );
    io.observe(section);

    const handleVisibilityChange = () => {
      if (document.hidden && rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        ensureLoopRunning();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    ensureLoopRunning();

    return () => {
      if (rafId !== 0) cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearTimeout(colliderSettleTimer);
      spawnTimers.forEach(clearTimeout);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      resizeObserver.disconnect();
      io.disconnect();
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      canvas.removeEventListener('touchmove', handleTouchMove);
      Matter.Composite.clear(world, false);
      Matter.Engine.clear(engine);
      cosmeticBodiesRef.current = [];
      engineRef.current = null;
    };
  }, [showItemToast]);

  const handleDropMore = () => {
    if (!spawnItemRef.current) return;
    for (let i = 0; i < 5; i++) {
      const randomSpec = COSMETIC_SPECS[Math.floor(Math.random() * COSMETIC_SPECS.length)];
      setTimeout(() => {
        spawnItemRef.current?.(randomSpec, 0.12 + Math.random() * 0.76, -80 - i * 35);
      }, i * 95);
    }
  };

  const handleShake = () => {
    shakeAllRef.current?.();
  };

  const langKey = (lang === 'arm' || lang === 'ru' ? lang : 'en') as 'en' | 'ru' | 'arm';

  return (
    <section ref={sectionRef} className={styles.heroSection}>
      {/* Smooth Crossfading Hero Background Photo Stack (mobile uses *_mobile.jpg exclusively) */}
      <div className={styles.heroBgLayer} aria-hidden="true">
        {HERO_THEMES.map((theme, idx) => {
          const shouldMount = idx === themeIndex || loadedIndices.includes(idx);
          if (!shouldMount) return null;
          return (
            <picture key={theme.id} className={styles.heroBgPicture}>
              <source media="(max-width: 768px)" srcSet={theme.mobileImage} />
              <img
                src={theme.image}
                alt=""
                className={`${styles.heroBgImage} ${idx === themeIndex ? styles.heroBgImageActive : ''}`}
                style={{
                  objectPosition: isMobileHero ? theme.mobileImagePosition : theme.imagePosition,
                }}
                decoding="async"
                fetchPriority={idx === themeIndex ? 'high' : 'low'}
              />
            </picture>
          );
        })}
        <div className={styles.heroPhotoVeil} />
      </div>

      {/* Synchronized Ambient Luminous Glow Layer */}
      <div className={styles.glowLayer} aria-hidden="true">
        <div className={`${styles.glowOrb} ${styles.glowOrbPrimary}`} />
        <div className={`${styles.glowOrb} ${styles.glowOrbSoft}`} />
        <div className={`${styles.glowOrb} ${styles.glowOrbCenter}`} />
      </div>
      <div className={styles.cursorSpotlight} aria-hidden="true" />

      <div className={styles.floorHighlight} />
      <canvas
        ref={canvasRef}
        className={styles.physicsCanvas}
        aria-label="Interactive falling cosmetics showcase"
      />

      {/* Wide Bottom Frosted Slogan Banner */}
      <div className={styles.bottomOverlay}>
        <motion.div
          ref={heroCardRef}
          className={`${styles.heroCard} ${
            activeHeroInk === 'light' ? styles.heroCardDark : ''
          }`}
          initial={{ opacity: 0, y: 26, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, ease: 'easeOut' }}
        >
          <span className={styles.eyebrow}>{copy.eyebrow}</span>
          <h1 className={styles.sloganMain}>{copy.slogan}</h1>
        </motion.div>

        <button
          type="button"
          className={`${styles.scrollCueBtn} ${
            activeHeroInk === 'light' ? styles.scrollCueBtnDark : ''
          }`}
          onClick={() => {
            window.scrollTo({ top: window.innerHeight * 0.92, behavior: 'smooth' });
          }}
          aria-label="Scroll to collections"
        >
          <ChevronDown size={17} />
        </button>
      </div>

      <AnimatePresence>
        {selectedItem && (
          <motion.div
            key={selectedItem.kind}
            className={styles.itemToast}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
          >
            <Sparkles size={15} color="var(--salmon-soft)" />
            <span>{selectedItem.label[langKey]}</span>
            <Link
              href={`/products?category=${encodeURIComponent(selectedItem.category)}`}
              className={styles.toastLink}
            >
              <span>{selectedItem.categoryLabel[langKey]}</span>
              <ArrowRight size={14} />
            </Link>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top-right Physics Controls & Theme Swatch Indicator */}
      <div
        className={`${styles.controlsBar} ${
          activeHeroInk === 'light' ? styles.controlsBarDark : ''
        }`}
      >
        <div className={styles.themeDots} role="group" aria-label="Hero theme selector">
          {HERO_THEMES.map((theme, idx) => (
            <button
              key={theme.id}
              type="button"
              className={`${styles.themeDot} ${idx === themeIndex ? styles.themeDotActive : ''}`}
              style={{ backgroundColor: theme.salmon }}
              onClick={() => handleSelectTheme(idx)}
              aria-label={`Switch to ${theme.label} theme`}
              title={theme.label}
            />
          ))}
        </div>
        <span className={styles.hintPill}>
          <Hand size={14} />
          {copy.hint}
        </span>
        <button
          type="button"
          className={styles.controlBtn}
          onClick={handleDropMore}
          aria-label={copy.dropMore}
          title={copy.dropMore}
        >
          <Plus size={15} />
          <span className={styles.controlBtnLabel}>{copy.dropMore}</span>
        </button>
        <button
          type="button"
          className={styles.controlBtn}
          onClick={handleShake}
          aria-label={copy.shake}
          title={copy.shake}
        >
          <RotateCcw size={15} />
          <span className={styles.controlBtnLabel}>{copy.shake}</span>
        </button>
      </div>
    </section>
  );
}
