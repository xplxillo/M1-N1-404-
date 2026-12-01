// @ai-module: stage-camera-rig
// @ai-desc: 导演摄影机容器（镜头推拉/震颤、2.5D 实拍视差底盘、Space 宽银幕遮罩、12fps 胶片纹理）
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ACT1_ASSETS, ACT1_TENSION_CONFIG as T } from '../../constants/act1Tension.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import './StageCameraRig.css';

interface StageCameraRigProps {
  children: ReactNode;
}

export function StageCameraRig({ children }: StageCameraRigProps) {
  const rigRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const [coldImgReady, setColdImgReady] = useState(true);
  const [popImgReady, setPopImgReady] = useState(true);

  const isHoldingBreath = useAct1LockStore((s) => s.isHoldingBreath);
  const phase = useAct1LockStore((s) => s.phase);
  const holdMs = useAct1LockStore((s) => s.holdMs);
  const holdRequiredMs = useAct1LockStore((s) => s.holdRequiredMs);
  const visualMode = useAct1LockStore((s) => s.visualMode);

  const isCriticalHold = phase === 'LOCK_HOLD' && holdMs >= Math.min(T.LOCK_CRITICAL_MS, holdRequiredMs * 0.75);
  const isPop = phase === 'HITSTOP_CLASH' || phase === 'FLASH_CARDS' || visualMode === 'POP_CLASH';

  // @ai-slot: camera-raf-driver
  useEffect(() => {
    const rigEl = rigRef.current;
    if (!rigEl) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let zoom = T.ZOOM_IDLE;
    let zoomVel = 0;
    let trauma = 0;
    let prevEquipped = useAct1LockStore.getState().isShardEquipped;
    let prevSlipping = useAct1LockStore.getState().isSlipping;
    let prevPhase = useAct1LockStore.getState().phase;
    let prevPrismAlignedAt = useAct1LockStore.getState().prismAlignedAt;
    let prevPitchAlignedAt = useAct1LockStore.getState().pitchAlignedAt;
    let prevDistAlignedAt = useAct1LockStore.getState().distAlignedAt;
    let mouseX = 0;
    let mouseY = 0;
    let smoothX = 0;
    let smoothY = 0;
    let lastTime = performance.now();
    let rafId = 0;

    function onPointerMove(e: PointerEvent) {
      const rect = rigEl!.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    }

    function onPointerLeave() {
      mouseX = 0;
      mouseY = 0;
    }

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = useAct1LockStore.getState();

      if (!prevEquipped && s.isShardEquipped) {
        trauma = Math.min(1, trauma + T.TRAUMA_SHARD_SLAM);
      }
      if (s.prismAlignedAt && s.prismAlignedAt !== prevPrismAlignedAt) {
        trauma = Math.min(1, trauma + 0.62);
        zoomVel += 0.055;
      }
      if (s.pitchAlignedAt && s.pitchAlignedAt !== prevPitchAlignedAt) {
        trauma = Math.min(1, trauma + 0.56);
        zoomVel += 0.048;
      }
      if (s.distAlignedAt && s.distAlignedAt !== prevDistAlignedAt) {
        trauma = Math.min(1, trauma + 0.68);
        zoomVel += 0.072;
      }
      if (!prevSlipping && s.isSlipping) {
        trauma = Math.min(1, trauma + T.TRAUMA_SLIP);
        zoomVel -= 0.045;
      }
      if (prevPhase !== 'HITSTOP_CLASH' && s.phase === 'HITSTOP_CLASH') {
        trauma = Math.min(1, trauma + T.TRAUMA_LOCK_BURST);
      }
      prevEquipped = s.isShardEquipped;
      prevSlipping = s.isSlipping;
      prevPhase = s.phase;
      prevPrismAlignedAt = s.prismAlignedAt;
      prevPitchAlignedAt = s.pitchAlignedAt;
      prevDistAlignedAt = s.distAlignedAt;

      if (s.phase === 'LOCK_HOLD' && s.holdMs >= Math.min(T.LOCK_CRITICAL_MS, s.holdRequiredMs * 0.75)) {
        trauma = Math.max(trauma, T.TRAUMA_HOLD_TICK);
      }

      trauma = Math.max(0, trauma - T.TRAUMA_DECAY_PER_SEC * dtSec);

      let targetZoom: number = T.ZOOM_IDLE;
      if (s.phase === 'LOCK_HOLD') {
        const p = Math.min(1, s.holdMs / s.holdRequiredMs);
        targetZoom = T.ZOOM_IDLE + (s.zoomLockMax - T.ZOOM_IDLE) * (p * p * p);
      } else if (s.isSlipping) {
        targetZoom = T.ZOOM_SLIP_RECOIL;
      } else if (s.phase === 'HITSTOP_CLASH') {
        targetZoom = s.zoomLockMax;
      } else if (s.phase === 'FLASH_CARDS') {
        targetZoom = 1.04;
      }

      if (reducedMotion.matches) {
        rigEl.style.transform = '';
        if (bgRef.current) bgRef.current.style.transform = '';
      } else {
        const force = (targetZoom - zoom) * T.ZOOM_SPRING_STIFFNESS;
        zoomVel = (zoomVel + force) * T.ZOOM_SPRING_DAMPING;
        zoom += zoomVel;

        const shakeAmp = trauma * trauma;
        const sx = (Math.random() * 2 - 1) * s.shakeMaxPx * shakeAmp;
        const sy = (Math.random() * 2 - 1) * s.shakeMaxPx * shakeAmp;
        const sr = (Math.random() * 2 - 1) * T.SHAKE_MAX_DEG * shakeAmp;

        rigEl.style.transform = `translate3d(${sx.toFixed(2)}px, ${sy.toFixed(2)}px, 0) scale(${zoom.toFixed(4)}) rotate(${sr.toFixed(2)}deg)`;

        smoothX += (mouseX - smoothX) * 0.12;
        smoothY += (mouseY - smoothY) * 0.12;
        if (bgRef.current) {
          const px = (-smoothX * T.PARALLAX_MAX_PX).toFixed(2);
          const py = (-smoothY * T.PARALLAX_MAX_PX).toFixed(2);
          bgRef.current.style.transform = `translate3d(${px}px, ${py}px, 0) scale(1.03)`;
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rigEl.addEventListener('pointermove', onPointerMove);
    rigEl.addEventListener('pointerleave', onPointerLeave);
    rafId = requestAnimationFrame(tick);
    return () => {
      rigEl.removeEventListener('pointermove', onPointerMove);
      rigEl.removeEventListener('pointerleave', onPointerLeave);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className={`camera-rig-shell${isHoldingBreath ? ' breath-active' : ''}${isCriticalHold ? ' critical-hold' : ''}${isPop ? ' mode-pop' : ''}`}
    >
      <div ref={rigRef} className="stage-camera-rig">
        {/* @ai-layer: parallax-bg */}
        <div ref={bgRef} className="camera-parallax-bg" aria-hidden="true">
          <div className="brutalist-silhouette-layer" />
          <div className="retro-halftone-layer" />
          {!isPop && coldImgReady && (
            <img
              src={ACT1_ASSETS.BG_FOG_COLD}
              alt=""
              className="parallax-photo-layer"
              onError={() => setColdImgReady(false)}
            />
          )}
          {isPop && popImgReady && (
            <img
              src={ACT1_ASSETS.BG_BRUTALIST_POP}
              alt=""
              className="parallax-photo-layer pop-photo"
              onError={() => setPopImgReady(false)}
            />
          )}
        </div>
        {children}
      </div>

      {/* @ai-layer: breath-letterbox */}
      <div className="breath-vignette" aria-hidden="true" />
      <div className="letterbox-bar letterbox-top" aria-hidden="true" />
      <div className="letterbox-bar letterbox-bottom" aria-hidden="true" />

      {/* @ai-layer: negative-chem */}
      <div className="negative-chem-overlay" aria-hidden="true" />
    </div>
  );
}
