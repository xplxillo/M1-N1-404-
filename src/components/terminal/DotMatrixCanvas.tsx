// @ai-module: dot-matrix-canvas
// @ai-desc: 双层 Canvas 280 混合粒子引擎（12/24/60fps 混合调度、轮廓吸附、404穿镜色散、4种散开动力学）
import React, { useEffect, useRef } from 'react';
import { ACT1_LOCK_CONFIG } from '../../constants/act1Lock.constants';
import { ACT1_PARTICLE_CONFIG as P } from '../../constants/act1Particle.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';

type ParticleKind = 'A' | 'B' | 'C' | 'D' | 'E';

interface Particle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gridX: number;
  gridY: number;
  anchorIdx: number;
  size: number;
  angle: number;
  seed: number;
  accumMs: number;
  glyph: string;
  color: string;
  isLongSnow: boolean;
  isHollowBox: boolean;
  isTriangle: boolean;
  isBorderFrozen: boolean;
  isWelded: boolean;
}

interface AnchorPoint {
  nx: number; // 相对 404 窗中心的归一化 x (-0.5 ~ 0.5)
  ny: number; // 相对 404 窗中心的归一化 y (-0.5 ~ 0.5)
  outX: number;
  outY: number;
}

// 预采样 140 个 404 刀刻剪影轮廓锚点（头、肩、高脚杯、风衣下摆）
function buildSilhouetteAnchors(count: number): AnchorPoint[] {
  const poly: [number, number][] = [
    [73, 35], [88, 40], [92, 54], [84, 68], [83, 84],
    [98, 98], [103, 124], [91, 137], [98, 168], [104, 218],
    [50, 218], [52, 164], [49, 134], [38, 136], [24, 111],
    [19, 105], [17, 79], [36, 79], [42, 118], [46, 101],
    [63, 85], [60, 69], [55, 62], [58, 44],
  ];
  const anchors: AnchorPoint[] = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * poly.length;
    const idx = Math.floor(t) % poly.length;
    const next = (idx + 1) % poly.length;
    const frac = t - Math.floor(t);
    const px = poly[idx][0] + (poly[next][0] - poly[idx][0]) * frac;
    const py = poly[idx][1] + (poly[next][1] - poly[idx][1]) * frac;
    const dx = poly[next][0] - poly[idx][0];
    const dy = poly[next][1] - poly[idx][1];
    const len = Math.hypot(dx, dy) || 1;
    // 顺时针多边形外法线 (dy, -dx)
    anchors.push({
      nx: px / 140 - 0.5,
      ny: py / 220 - 0.5,
      outX: dy / len,
      outY: -dx / len,
    });
  }
  return anchors;
}

// 射线法判断点是否在中央旋转 404 碎片多边形内
function isInsideShard(
  px: number,
  py: number,
  cx: number,
  cy: number,
  shardW: number,
  shardH: number,
  prismDeg: number
): boolean {
  const rad = (-prismDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = px - cx;
  const dy = py - cy;
  const lx = (dx * cos - dy * sin) / shardW + 0.5;
  const ly = (dx * sin + dy * cos) / shardH + 0.5;

  const poly = P.SHARD_POLY_NORM;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    if ((yi > ly) !== (yj > ly) && lx < ((xj - xi) * (ly - yi)) / (yj - yi + 1e-9) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export const DotMatrixCanvas: React.FC = () => {
  const filmCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hudCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const filmCanvas = filmCanvasRef.current;
    const hudCanvas = hudCanvasRef.current;
    if (!filmCanvas || !hudCanvas) return;
    const filmCtx = filmCanvas.getContext('2d');
    const hudCtx = hudCanvas.getContext('2d');
    if (!filmCtx || !hudCtx) return;

    let width = 0;
    let height = 0;
    let mouseNx = 0;
    let mouseNy = 0;
    const anchors = buildSilhouetteAnchors(140);

    // 预分配 280 个定长粒子（零 GC）
    const particles: Particle[] = [];
    const popColors = [P.COLORS.POP_MAGENTA, P.COLORS.POP_YELLOW, P.COLORS.POP_VIOLET];
    const kinds: [ParticleKind, number][] = [
      ['A', P.COUNTS.SNOW_A],
      ['B', P.COUNTS.SAMPLE_B],
      ['C', P.COUNTS.TELEMETRY_C],
      ['D', P.COUNTS.HALFTONE_D],
      ['E', P.COUNTS.COLLAGE_E],
    ];

    let globalIdx = 0;
    for (const [kind, count] of kinds) {
      for (let i = 0; i < count; i++) {
        const cols = 12;
        const rows = 10;
        const gx = ((globalIdx % cols) + 0.5) / cols;
        const gy = (Math.floor((globalIdx / cols) % rows) + 0.5) / rows;
        const ringAng = (i / Math.max(1, count)) * Math.PI * 2;
        const rx = kind === 'C' ? 0.42 : 0.24;
        const ry = kind === 'C' ? 0.41 : 0.28;
        const bx = kind === 'B' ? gx : kind === 'C' || kind === 'D' ? 0.5 + Math.cos(ringAng) * rx : Math.random();
        const by = kind === 'B' ? gy : kind === 'C' || kind === 'D' ? 0.5 + Math.sin(ringAng) * ry : Math.random();
        particles.push({
          kind,
          x: bx,
          y: by,
          vx: 0,
          vy: 0,
          gridX: bx,
          gridY: by,
          anchorIdx: (globalIdx * 3) % anchors.length,
          size: kind === 'E' ? 4 + Math.random() * 14 : kind === 'A' ? (Math.random() > 0.5 ? 2 : 1) : 1.5,
          angle: (Math.random() - 0.5) * 1.1,
          seed: Math.random() * 100,
          accumMs: Math.random() * P.STEP_12FPS_MS,
          glyph: P.TELEMETRY_GLYPHS[i % P.TELEMETRY_GLYPHS.length],
          color:
            kind === 'E'
              ? popColors[i % popColors.length]
              : kind === 'B'
              ? P.COLORS.SAMPLE_WHITE
              : kind === 'D'
              ? i % 3 === 0
                ? P.COLORS.HALFTONE_PAPER
                : P.COLORS.HALFTONE_INK
              : P.COLORS.SNOW,
          isLongSnow: kind === 'A' && i % 6 === 0,
          isHollowBox: kind === 'B' && i % 4 === 0,
          isTriangle: kind === 'E' && i % 2 === 0,
          isBorderFrozen: false,
          isWelded: (kind === 'B' || kind === 'D' || kind === 'E') && i % 5 < 2, // 40% 内焊
        });
        globalIdx++;
      }
    }

    function resize() {
      const box = hudCanvas!.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      height = box.height;
      for (const c of [filmCanvas!, hudCanvas!]) {
        c.width = Math.round(width * dpr);
        c.height = Math.round(height * dpr);
      }
      filmCtx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      hudCtx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      filmCtx!.imageSmoothingEnabled = false;
      hudCtx!.imageSmoothingEnabled = false;

      for (const p of particles) {
        p.x = p.gridX * width;
        p.y = p.gridY * height;
      }
    }

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(hudCanvas);

    function onPointerMove(e: PointerEvent) {
      const rect = hudCanvas!.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouseNx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseNy = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }
    window.addEventListener('pointermove', onPointerMove);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let prevTime = performance.now();
    let prevSlipping = useAct1LockStore.getState().isSlipping;
    let prevBreath = useAct1LockStore.getState().isHoldingBreath;
    let prevPrism = useAct1LockStore.getState().prismDeg;
    let prevPhase = useAct1LockStore.getState().phase;

    let slipElapsedMs = -1;
    let breathWaveMs = -1;
    let hitstopElapsedMs = 0;
    let popBlasted = false;
    let rafId = 0;

    const render = (now: number) => {
      const rawDt = Math.min(50, now - prevTime);
      prevTime = now;
      const state = useAct1LockStore.getState();
      const { coherence, holdMs, holdRequiredMs, isInLockZone, isSlipping, isHoldingBreath, prismDeg, alcoholEmf, phase, visualMode } = state;
      const holdRatio = Math.min(1, holdMs / holdRequiredMs);
      const cx = width / 2;
      const cy = height / 2;
      const winW = 132;
      const winH = 180;
      const shardW = Math.min(320, width * 0.88);
      const shardH = (shardW * 260) / 320;
      const prismErr = Math.abs(prismDeg - ACT1_LOCK_CONFIG.TARGET_PRISM_DEG);
      const isPrismAligned = prismErr <= ACT1_LOCK_CONFIG.PRISM_TOLERANCE;
      const isPop = phase === 'HITSTOP_CLASH' || phase === 'FLASH_CARDS' || visualMode === 'POP_CLASH';

      // 重置检测
      if (phase === 'WAIT_SHARD' && popBlasted) {
        popBlasted = false;
        hitstopElapsedMs = 0;
        for (const p of particles) {
          p.isBorderFrozen = false;
          p.vx = 0;
          p.vy = 0;
        }
      }

      // 四种物理诱因边沿触发
      if (!prevSlipping && isSlipping) {
        slipElapsedMs = 0;
        for (const p of particles) {
          if (p.kind === 'B' || p.kind === 'E') {
            const ang = Math.atan2(p.y - cy, p.x - cx);
            const speed = 6 + Math.random() * 6;
            p.vx = Math.cos(ang) * speed;
            p.vy = Math.sin(ang) * speed;
            if (Math.abs(p.y - cy) <= P.SLIP_SHEAR_BAND_PX * 0.5) {
              p.vx += (p.seed % 2 > 1 ? 1 : -1) * 14;
            }
          }
        }
      }
      if (prevBreath && !isHoldingBreath) {
        breathWaveMs = 0;
      }
      if (prevPhase !== 'HITSTOP_CLASH' && phase === 'HITSTOP_CLASH') {
        hitstopElapsedMs = 0;
        popBlasted = false;
      }

      // 棱镜失焦转动：沿法线双向线性剥离
      const dPrism = prismDeg - prevPrism;
      if (Math.abs(dPrism) > 0.25 && !isPop && !reducedMotion.matches) {
        const theta = (prismDeg * Math.PI) / 180;
        const nx = Math.cos(theta);
        const ny = Math.sin(theta);
        const push = Math.sign(prismDeg - ACT1_LOCK_CONFIG.TARGET_PRISM_DEG) * Math.min(4.5, Math.abs(dPrism) * 0.45);
        for (const p of particles) {
          if (p.kind === 'E') {
            p.vx -= nx * push;
            p.vy -= ny * push;
          } else if (p.kind === 'B') {
            p.vx += nx * push * 0.7;
            p.vy += ny * push * 0.7;
          }
        }
      }

      prevSlipping = isSlipping;
      prevBreath = isHoldingBreath;
      prevPrism = prismDeg;
      prevPhase = phase;

      // 33ms Hitstop 定格期间所有粒子 dt = 0
      let dt = reducedMotion.matches ? 0 : rawDt;
      if (phase === 'HITSTOP_CLASH' && hitstopElapsedMs < P.HITSTOP_FREEZE_MS) {
        hitstopElapsedMs += rawDt;
        dt = 0;
      } else if (isPop && !popBlasted) {
        popBlasted = true;
        for (const p of particles) {
          if (p.isWelded) {
            const a = anchors[p.anchorIdx];
            p.x = cx + a.nx * winW;
            p.y = cy + a.ny * winH;
            p.vx = 0;
            p.vy = 0;
          } else {
            const ang = Math.atan2(p.y - cy, p.x - cx);
            p.vx = Math.cos(ang) * 18;
            p.vy = Math.sin(ang) * 18;
          }
        }
      }

      if (slipElapsedMs >= 0) {
        slipElapsedMs += dt;
        if (slipElapsedMs > 460) slipElapsedMs = -1;
      }
      if (breathWaveMs >= 0) {
        breathWaveMs += dt;
        if (breathWaveMs > P.BREATH_WAVE_DURATION_MS) breathWaveMs = -1;
      }

      const breathWaveR = breathWaveMs >= 0
        ? (1 - (1 - breathWaveMs / P.BREATH_WAVE_DURATION_MS) ** 2) * P.BREATH_WAVE_RADIUS_PX
        : -1;

      filmCtx.clearRect(0, 0, width, height);
      hudCtx.clearRect(0, 0, width, height);

      const t = now * 0.001;
      const eActiveCount = isPop
        ? P.COUNTS.COLLAGE_E
        : phase === 'LOCK_HOLD'
        ? Math.ceil(holdRatio * P.COUNTS.COLLAGE_E)
        : alcoholEmf === 0.08
        ? Math.ceil(P.COUNTS.COLLAGE_E * 0.5)
        : coherence > 0.85
        ? Math.ceil(P.COUNTS.COLLAGE_E * 0.4)
        : 0;

      let eDrawn = 0;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const stepMs =
          p.kind === 'A' || p.kind === 'D'
            ? P.STEP_12FPS_MS
            : p.kind === 'C'
            ? P.STEP_24FPS_MS
            : P.STEP_60FPS_MS;

        // LOCK_HOLD 帧率冻结反差：A 降至 15% 流速
        const timeScale = p.kind === 'A' && phase === 'LOCK_HOLD' ? 0.15 : 1;
        p.accumMs += dt * timeScale;
        const shouldStep = p.accumMs >= stepMs;
        if (shouldStep) p.accumMs %= stepMs;

        const stepFactor = shouldStep ? stepMs / 16.67 : 0;

        if (isPop && popBlasted) {
          if (!p.isWelded && !p.isBorderFrozen && stepFactor > 0) {
            p.x += p.vx * stepFactor;
            p.y += p.vy * stepFactor;
            if (
              p.x <= P.POP_FRAME_MARGIN_PX ||
              p.x >= width - P.POP_FRAME_MARGIN_PX ||
              p.y <= P.POP_FRAME_MARGIN_PX ||
              p.y >= height - P.POP_FRAME_MARGIN_PX
            ) {
              p.x = Math.max(P.POP_FRAME_MARGIN_PX, Math.min(width - P.POP_FRAME_MARGIN_PX, p.x));
              p.y = Math.max(P.POP_FRAME_MARGIN_PX, Math.min(height - P.POP_FRAME_MARGIN_PX, p.y));
              p.vx = 0;
              p.vy = 0;
              p.isBorderFrozen = true;
            }
          }
        } else if (stepFactor > 0) {
          // 呼气环状气浪推散 A 和 D
          if (breathWaveR >= 0 && (p.kind === 'A' || p.kind === 'D')) {
            const dx = p.x - cx;
            const dy = p.y - cy;
            const dist = Math.hypot(dx, dy) || 1;
            if (Math.abs(dist - breathWaveR) <= P.BREATH_WAVE_BAND_PX) {
              p.vx += (dx / dist) * 2.4 - (dy / dist) * 1.1;
              p.vy += (dy / dist) * 2.4 + (dx / dist) * 1.1;
            }
          }

          if (p.kind === 'A') {
            // -18° 冬夜斜向飘雪
            p.x += (-0.28 * stepFactor + p.vx);
            p.y += (0.85 * stepFactor + p.vy);
            p.vx *= 0.9;
            p.vy *= 0.9;
            if (p.y > height + 4) {
              p.y = -4;
              p.x = Math.random() * width;
            }
            if (p.x < -4) p.x = width + 4;
          } else {
            // 目标位置计算：外围矩阵 vs 轮廓吸附
            const a = anchors[p.anchorIdx];
            let targetX = p.gridX * width + mouseNx * 5;
            let targetY = p.gridY * height + mouseNy * 5;

            if ((p.kind === 'B' || p.kind === 'D') && coherence > 0.45 && slipElapsedMs < 0) {
              const offset = p.kind === 'B' ? P.ENVELOPE_OUTSET_PX : -P.HALFTONE_INSET_PX;
              targetX = cx + a.nx * winW + a.outX * offset;
              targetY = cy + a.ny * winH + a.outY * offset;
            } else if (p.kind === 'E') {
              const sway = alcoholEmf === 0.08 ? Math.sin(t * 2.4 + p.seed) * 14 : 0;
              targetX = cx + a.nx * (winW + 46) + sway;
              targetY = cy + a.ny * (winH + 46) + Math.cos(t * 1.9 + p.seed) * 6;
            }

            if (slipElapsedMs >= 0 && slipElapsedMs <= P.SLIP_PHASE2_MS) {
              p.x += p.vx * stepFactor;
              p.y += p.vy * stepFactor;
              if (slipElapsedMs > P.SLIP_PHASE1_MS) {
                p.vx *= P.SLIP_FRICTION;
                p.vy *= P.SLIP_FRICTION;
              }
            } else {
              const k = p.kind === 'B' && coherence > 0.45 ? 0.14 : 0.08;
              p.x += (targetX - p.x) * k + p.vx;
              p.y += (targetY - p.y) * k + p.vy;
              p.vx *= 0.84;
              p.vy *= 0.84;
            }
          }
        }

        // LOCK_HOLD 高频 ±1px 颤动
        const jitterX = (p.kind === 'B' || p.kind === 'C') && phase === 'LOCK_HOLD' && !reducedMotion.matches
          ? (Math.random() - 0.5) * 2
          : 0;
        const jitterY = (p.kind === 'B' || p.kind === 'C') && phase === 'LOCK_HOLD' && !reducedMotion.matches
          ? (Math.random() - 0.5) * 2
          : 0;

        const drawX = Math.round(p.x + jitterX) + 0.5;
        const drawY = Math.round(p.y + jitterY) + 0.5;
        const inShard = state.isShardEquipped && isInsideShard(drawX, drawY, cx, cy, shardW, shardH, prismDeg);

        if (p.kind === 'A') {
          const scale = inShard ? 1.2 : 1;
          filmCtx.globalCompositeOperation = 'source-over';
          filmCtx.fillStyle = P.COLORS.SNOW;
          filmCtx.globalAlpha = 0.1 + (p.seed % 12) * 0.01;
          const w = p.isLongSnow ? 1 : p.size * scale;
          const h = p.isLongSnow ? 3 * scale : p.size * scale;
          filmCtx.fillRect(Math.round(drawX), Math.round(drawY), w, h);
        } else if (p.kind === 'D') {
          const radius = (3.2 - coherence * 2.0) * (isPop && p.isWelded ? 1.3 : 1);
          filmCtx.globalCompositeOperation = p.color === P.COLORS.HALFTONE_INK ? 'multiply' : 'screen';
          filmCtx.fillStyle = p.color;
          filmCtx.globalAlpha = 0.2 + coherence * 0.58;
          filmCtx.beginPath();
          filmCtx.arc(drawX, drawY, Math.max(1.1, radius), 0, Math.PI * 2);
          filmCtx.fill();
        } else if (p.kind === 'B') {
          hudCtx.globalAlpha = coherence > 0.45 ? 0.85 : 0.48;
          const sz = isPop && p.isWelded ? 2.2 : 1.5;
          if (inShard && !isPrismAligned) {
            const split = ((prismDeg - ACT1_LOCK_CONFIG.TARGET_PRISM_DEG) / 180) * P.CHROMATIC_SPLIT_PX;
            hudCtx.fillStyle = P.COLORS.POP_MAGENTA;
            hudCtx.fillRect(Math.round(drawX + split), Math.round(drawY), sz, sz);
            hudCtx.fillStyle = P.COLORS.POP_YELLOW;
            hudCtx.fillRect(Math.round(drawX - split), Math.round(drawY), sz, sz);
          }
          hudCtx.fillStyle = p.color;
          if (p.isHollowBox) {
            hudCtx.strokeStyle = p.color;
            hudCtx.lineWidth = 1;
            hudCtx.strokeRect(drawX - 1, drawY - 1, 2.5, 2.5);
          } else {
            hudCtx.fillRect(Math.round(drawX), Math.round(drawY), sz, sz);
          }
        } else if (p.kind === 'C') {
          hudCtx.globalAlpha = isInLockZone ? 0.9 : 0.36;
          hudCtx.fillStyle = isInLockZone ? P.COLORS.TELEMETRY_ALIGNED : P.COLORS.TELEMETRY_GRAY;
          hudCtx.font = '600 8px ui-monospace, SFMono-Regular, Menlo, monospace';
          hudCtx.fillText(p.glyph, drawX, drawY);
        } else if (p.kind === 'E') {
          const showSlipFlash = slipElapsedMs >= 0 && slipElapsedMs < 240;
          if (eDrawn >= eActiveCount && !showSlipFlash) continue;
          eDrawn++;
          hudCtx.globalAlpha = 1;
          hudCtx.fillStyle = p.color;
          const s = p.size * (isPop && p.isWelded ? 1.3 : 1);
          hudCtx.save();
          hudCtx.translate(drawX, drawY);
          hudCtx.rotate(p.angle);
          if (p.isTriangle) {
            hudCtx.beginPath();
            hudCtx.moveTo(0, -s * 0.6);
            hudCtx.lineTo(s * 0.55, s * 0.5);
            hudCtx.lineTo(-s * 0.55, s * 0.5);
            hudCtx.closePath();
            hudCtx.fill();
          } else {
            hudCtx.fillRect(-s * 0.7, -1.5, s * 1.4, 3);
          }
          hudCtx.restore();
        }
      }

      filmCtx.globalAlpha = 1;
      filmCtx.globalCompositeOperation = 'source-over';
      hudCtx.globalAlpha = 1;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      observer.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 2 }} aria-hidden="true">
      <canvas ref={filmCanvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      <canvas ref={hudCanvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
    </div>
  );
};
