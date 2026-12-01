// @ai-module: shard-prism-overlay
// @ai-desc: 404 碎片光学切面刀（零渐变通透放大窗、精确 R/B 通道重影线、32°±8° 12fps 漫符咬合）
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { act1Audio } from '../../audio/act1Audio';
import { ACT1_LOCK_CONFIG as config } from '../../constants/act1Lock.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import { Window404Silhouette } from '../stage/Window404Silhouette';

const outline = '56,22 266,36 295,174 198,242 36,198 24,84';

export function ShardPrismOverlay() {
  const equipped = useAct1LockStore((state) => state.isShardEquipped);
  const prismDeg = useAct1LockStore((state) => state.prismDeg);
  const shardSlamAt = useAct1LockStore((state) => state.shardSlamAt);
  const lens = useRef<HTMLDivElement>(null);
  const rotation = useRef<{ id: number; angle: number; value: number } | null>(null);

  const [slamFlash, setSlamFlash] = useState(false);
  const [mangaBurst, setMangaBurst] = useState(false);
  const wasAligned = useRef(false);

  const error = Math.abs(prismDeg - config.TARGET_PRISM_DEG);
  const fog = Math.min(1, error / 45);
  const aligned = error <= config.PRISM_TOLERANCE;

  // 拍入瞬间 33ms 纯黑白反色闪白
  useEffect(() => {
    if (!equipped || !shardSlamAt) return;
    setSlamFlash(true);
    const timer = window.setTimeout(() => setSlamFlash(false), 33);
    return () => window.clearTimeout(timer);
  }, [equipped, shardSlamAt]);

  // 拧入 +32° ± 8° 对齐瞬间，炸出 12fps 闪烁 3 帧的漫画放射短线
  useEffect(() => {
    if (!equipped) {
      wasAligned.current = false;
      setMangaBurst(false);
      return;
    }
    if (aligned && !wasAligned.current) {
      setMangaBurst(true);
      const timer = window.setTimeout(() => setMangaBurst(false), 250);
      wasAligned.current = true;
      return () => window.clearTimeout(timer);
    }
    if (!aligned) wasAligned.current = false;
  }, [equipped, aligned]);

  function setAngle(value: number) {
    const state = useAct1LockStore.getState();
    const next = Math.round(Math.min(config.PRISM_MAX, Math.max(config.PRISM_MIN, value)));
    if (next === state.prismDeg || state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS') return;
    act1Audio.playRulerTick();
    state.setPrismDeg(next);
  }

  useEffect(() => {
    const element = lens.current;
    if (!element) return;
    function rotateWithWheel(event: WheelEvent) {
      if (!event.deltaY || event.ctrlKey) return;
      event.preventDefault();
      setAngle(useAct1LockStore.getState().prismDeg + Math.sign(event.deltaY) * 4);
    }
    element.addEventListener('wheel', rotateWithWheel, { passive: false });
    return () => {
      element.removeEventListener('wheel', rotateWithWheel);
      rotation.current = null;
    };
  }, [equipped]);

  function pointerAngle(event: PointerEvent<HTMLButtonElement>) {
    const box = lens.current!.getBoundingClientRect();
    return (Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180) / Math.PI;
  }

  if (!equipped) {
    return (
      <div className="shard-mount-target">
        <span>04 // DRAG_SHARD_TO_CENTER</span>
      </div>
    );
  }

  const style = {
    '--angle': `${prismDeg * 0.25}deg`,
    '--counter-angle': `${prismDeg * -0.25}deg`,
    '--fog': fog,
  } as CSSProperties;

  return (
    <>
      {slamFlash && <div className="shard-slam-invert" aria-hidden="true" />}
      <div ref={lens} className={`shard-prism-lens${aligned ? ' aligned' : ''}`} style={style}>
        <div className="prism-glass">
          <div className="prism-optics"><Window404Silhouette /></div>
          {/* 未对齐时仅用 1px 锐利分划刻度线，告别浑浊色块 */}
          {!aligned && <div className="prism-reticle-ticks" aria-hidden="true" />}
        </div>
        <svg viewBox="0 0 320 260" className="shard-frame-svg" aria-hidden="true">
          <polygon className="chromatic-red" points={outline} />
          <polygon className="chromatic-blue" points={outline} />
          <polygon className="prism-outline" points={outline} />
        </svg>
        {mangaBurst && (
          <svg viewBox="0 0 420 360" className="manga-spikes-svg" aria-hidden="true">
            <g stroke="#00E5FF" strokeWidth="2.4">
              <line x1="210" y1="0" x2="210" y2="56" />
              <line x1="286" y1="10" x2="262" y2="58" />
              <line x1="358" y1="42" x2="314" y2="82" />
              <line x1="406" y1="108" x2="352" y2="128" />
              <line x1="420" y1="180" x2="362" y2="180" />
              <line x1="404" y1="252" x2="350" y2="232" />
              <line x1="356" y1="316" x2="312" y2="276" />
              <line x1="286" y1="350" x2="262" y2="300" />
              <line x1="210" y1="360" x2="210" y2="304" />
              <line x1="134" y1="350" x2="158" y2="300" />
              <line x1="64" y1="316" x2="108" y2="276" />
              <line x1="16" y1="252" x2="70" y2="232" />
              <line x1="0" y1="180" x2="58" y2="180" />
              <line x1="16" y1="108" x2="70" y2="128" />
              <line x1="64" y1="42" x2="108" y2="82" />
              <line x1="134" y1="10" x2="158" y2="58" />
            </g>
            <g stroke="#F2F2F2" strokeWidth="1.4">
              <line x1="248" y1="4" x2="236" y2="40" />
              <line x1="384" y1="74" x2="348" y2="102" />
              <line x1="384" y1="286" x2="348" y2="258" />
              <line x1="248" y1="356" x2="236" y2="320" />
              <line x1="172" y1="356" x2="184" y2="320" />
              <line x1="36" y1="286" x2="72" y2="258" />
              <line x1="36" y1="74" x2="72" y2="102" />
              <line x1="172" y1="4" x2="184" y2="40" />
            </g>
          </svg>
        )}
        <button
          type="button"
          className="prism-rotate-handle"
          aria-label={`棱镜角度 ${prismDeg} 度，使用方向键或拖动旋转`}
          onKeyDown={(event) => {
            const direction = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[event.key];
            if (!direction) return;
            event.preventDefault();
            setAngle(prismDeg + direction * 4);
          }}
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0 || rotation.current) return;
            rotation.current = { id: event.pointerId, angle: pointerAngle(event), value: prismDeg };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const active = rotation.current;
            if (active?.id !== event.pointerId) return;
            const angle = pointerAngle(event);
            active.value += (angle - active.angle + 540) % 360 - 180;
            active.value = Math.min(config.PRISM_MAX, Math.max(config.PRISM_MIN, active.value));
            active.angle = angle;
            setAngle(active.value);
          }}
          onLostPointerCapture={(event) => {
            if (rotation.current?.id === event.pointerId) rotation.current = null;
          }}
        >
          PRISM [Q/E] {prismDeg > 0 ? '+' : ''}{prismDeg}°
        </button>
      </div>
    </>
  );
}
