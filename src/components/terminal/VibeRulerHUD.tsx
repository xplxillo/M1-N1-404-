// @ai-module: vibe-ruler-hud
// @ai-desc: 精密游标卡尺动效（真实滚动刻度带 + 240ms 数值追随拖尾 + 速度剪切倾斜 + 33ms 棘轮步进脉冲 + 靶点磁吸咬合）
import React, { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { act1Audio } from '../../audio/act1Audio';
import { ACT1_LOCK_CONFIG } from '../../constants/act1Lock.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import './VibeRulerHUD.css';

export const PitchRulerControl: React.FC = () => {
  const { pitchDeg, phase, dragVelocity, isSlipping, setPitch, setDragVelocity } = useAct1LockStore(
    useShallow((state) => ({
      pitchDeg: state.pitchDeg,
      phase: state.phase,
      dragVelocity: state.dragVelocity,
      isSlipping: state.isSlipping,
      setPitch: state.setPitch,
      setDragVelocity: state.setDragVelocity,
    }))
  );
  const frozen = phase === 'HITSTOP_CLASH' || phase === 'FLASH_CARDS';
  const pitchDrag = useRef<{ id: number; lastX: number; lastTickVal: number } | null>(null);
  const [tickFlash, setTickFlash] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const pitchSpan = ACT1_LOCK_CONFIG.PITCH_MAX - ACT1_LOCK_CONFIG.PITCH_MIN;
  const pitchProgress = (pitchDeg - ACT1_LOCK_CONFIG.PITCH_MIN) / pitchSpan;
  const targetPct = ((ACT1_LOCK_CONFIG.TARGET_PITCH - ACT1_LOCK_CONFIG.PITCH_MIN) / pitchSpan) * 100;
  const targetWidthPct = ((ACT1_LOCK_CONFIG.PITCH_TOLERANCE * 2) / pitchSpan) * 100;
  const pitchAligned = Math.abs(pitchDeg - ACT1_LOCK_CONFIG.TARGET_PITCH) <= ACT1_LOCK_CONFIG.PITCH_TOLERANCE;

  function pulseTick() {
    act1Audio.playRulerTick();
    setTickFlash(true);
    window.setTimeout(() => setTickFlash(false), 33);
  }

  function onPitchDown(e: PointerEvent<HTMLDivElement>) {
    if (frozen || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    pitchDrag.current = { id: e.pointerId, lastX: e.clientX, lastTickVal: pitchDeg };
  }

  function onPitchMove(e: PointerEvent<HTMLDivElement>) {
    const active = pitchDrag.current;
    if (!active || active.id !== e.pointerId) return;
    const dx = e.clientX - active.lastX;
    active.lastX = e.clientX;
    const fine = e.shiftKey ? 0.25 : 1;
    const step = dx * 0.05 * fine;
    setDragVelocity(Math.max(-28, Math.min(28, dx * 1.2)));
    const next = useAct1LockStore.getState().pitchDeg + step;
    setPitch(next);
    if (Math.abs(next - active.lastTickVal) >= 0.3) {
      active.lastTickVal = next;
      pulseTick();
    }
  }

  const skewDeg = Math.max(-14, Math.min(14, dragVelocity * 0.5));
  const tapeOffsetPx = -(pitchDeg - ACT1_LOCK_CONFIG.PITCH_MIN) * 18;
  const rulerStyle = {
    '--vel-skew': `${skewDeg.toFixed(2)}deg`,
    '--tape-x': `${tapeOffsetPx.toFixed(1)}px`,
  } as CSSProperties;

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="仰角校准标尺"
      aria-valuemin={ACT1_LOCK_CONFIG.PITCH_MIN}
      aria-valuemax={ACT1_LOCK_CONFIG.PITCH_MAX}
      aria-valuenow={pitchDeg}
      className={[
        'skew-ruler pitch-ruler-flow',
        pitchAligned ? 'axis-locked' : '',
        isDragging ? 'is-dragging' : '',
        tickFlash ? 'tick-pulse' : '',
        isSlipping ? 'is-slipping' : '',
      ].filter(Boolean).join(' ')}
      style={rulerStyle}
      onPointerDown={onPitchDown}
      onPointerMove={onPitchMove}
      onPointerUp={(e) => {
        if (pitchDrag.current?.id === e.pointerId) {
          pitchDrag.current = null;
          setIsDragging(false);
        }
      }}
      onPointerCancel={() => {
        pitchDrag.current = null;
        setIsDragging(false);
      }}
      onWheel={(e) => {
        if (frozen) return;
        e.preventDefault();
        const step = Math.sign(e.deltaY) * (e.shiftKey ? 0.1 : 0.4);
        setDragVelocity(Math.sign(e.deltaY) * 10);
        pulseTick();
        setPitch(pitchDeg + step);
      }}
    >
      <div className="skew-ruler-meta">
        <span>PITCH [W/S]</span>
        <span className="skew-target">TGT +{ACT1_LOCK_CONFIG.TARGET_PITCH.toFixed(1)}°</span>
      </div>
      <div className="skew-track">
        <div
          className="target-zone-bracket"
          style={{ left: `${targetPct}%`, width: `${Math.max(4, targetWidthPct)}%` }}
        />
        <div className="skew-ticks-scroll" />
        {/* 240ms 追随拖尾剪影条 */}
        <div className="needle-trail-bar" style={{ width: `${Math.max(0, Math.min(100, pitchProgress * 100))}%` }} />
        <div className="skew-needle" style={{ left: `${Math.max(0, Math.min(100, pitchProgress * 100))}%` }} />
      </div>
      <div className="flow-readout">
        {pitchAligned && <span className="lock-pin">■</span>}
        <strong>{pitchDeg > 0 ? `+${pitchDeg.toFixed(1)}` : pitchDeg.toFixed(1)}</strong>
        <span className="unit">°</span>
      </div>
    </div>
  );
};

export const VibeRulerHUD: React.FC = () => {
  const {
    isShardEquipped,
    distanceM,
    prismDeg,
    holdMs,
    holdRequiredMs,
    isInLockZone,
    isSlipping,
    phase,
    dragVelocity,
    setDistance,
    setDragVelocity,
  } = useAct1LockStore(useShallow((state) => ({
    isShardEquipped: state.isShardEquipped,
    distanceM: state.distanceM,
    prismDeg: state.prismDeg,
    holdMs: state.holdMs,
    holdRequiredMs: state.holdRequiredMs,
    isInLockZone: state.isInLockZone,
    isSlipping: state.isSlipping,
    phase: state.phase,
    dragVelocity: state.dragVelocity,
    setDistance: state.setDistance,
    setDragVelocity: state.setDragVelocity,
  })));

  const frozen = phase === 'HITSTOP_CLASH' || phase === 'FLASH_CARDS';
  const holdTarget = frozen && holdMs > 0 ? holdMs : holdRequiredMs;
  const holdRatio = Math.min(1, holdMs / holdTarget);
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - holdRatio);

  const distSpan = ACT1_LOCK_CONFIG.DIST_MAX - ACT1_LOCK_CONFIG.DIST_MIN;
  const distProgress = (distanceM - ACT1_LOCK_CONFIG.DIST_MIN) / distSpan;
  const targetPct = ((ACT1_LOCK_CONFIG.TARGET_DIST - ACT1_LOCK_CONFIG.DIST_MIN) / distSpan) * 100;
  const magnetWidthPct = ((ACT1_LOCK_CONFIG.MAGNET_RANGE * 2) / distSpan) * 100;
  const inMagnetZone = Math.abs(distanceM - ACT1_LOCK_CONFIG.TARGET_DIST) <= ACT1_LOCK_CONFIG.MAGNET_RANGE;
  const distAligned = Math.abs(distanceM - ACT1_LOCK_CONFIG.TARGET_DIST) <= ACT1_LOCK_CONFIG.DIST_TOLERANCE;

  const distDrag = useRef<{ id: number; lastX: number; lastTickVal: number } | null>(null);
  const [tickFlash, setTickFlash] = useState(false);
  const [magnetSnapFlash, setMagnetSnapFlash] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const prevMagnet = useRef(false);

  // 进入磁吸区瞬间 2 帧氰色咬合闪现
  useEffect(() => {
    if (inMagnetZone && !prevMagnet.current) {
      setMagnetSnapFlash(true);
      const timer = window.setTimeout(() => setMagnetSnapFlash(false), 66);
      prevMagnet.current = true;
      return () => window.clearTimeout(timer);
    }
    if (!inMagnetZone) prevMagnet.current = false;
  }, [inMagnetZone]);

  function pulseTick() {
    act1Audio.playRulerTick();
    setTickFlash(true);
    window.setTimeout(() => setTickFlash(false), 33);
  }

  // @ai-slot: keyboard-precision-controls (A/D 距离, W/S 仰角, Q/E 棱镜, +Shift 精密档)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const s = useAct1LockStore.getState();
      if (!s.isShardEquipped || s.phase === 'HITSTOP_CLASH' || s.phase === 'FLASH_CARDS') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;

      const fine = e.shiftKey ? 0.25 : 1;
      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'd') {
        e.preventDefault();
        const dir = key === 'd' ? 1 : -1;
        act1Audio.playRulerTick();
        s.setDragVelocity(dir * 12 * fine);
        s.setDistance(s.distanceM + dir * 0.25 * fine);
      } else if (key === 'w' || key === 's') {
        e.preventDefault();
        const dir = key === 'w' ? 1 : -1;
        act1Audio.playRulerTick();
        s.setDragVelocity(dir * 9 * fine);
        s.setPitch(s.pitchDeg + dir * 0.4 * fine);
      } else if (key === 'q' || key === 'e') {
        e.preventDefault();
        const dir = key === 'e' ? 1 : -1;
        act1Audio.playRulerTick();
        const nextPrism = Math.max(ACT1_LOCK_CONFIG.PRISM_MIN, Math.min(ACT1_LOCK_CONFIG.PRISM_MAX, s.prismDeg + dir * 4 * fine));
        s.setPrismDeg(Math.round(nextPrism));
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function onDistDown(e: PointerEvent<HTMLDivElement>) {
    if (frozen || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    distDrag.current = { id: e.pointerId, lastX: e.clientX, lastTickVal: distanceM };
  }

  function onDistMove(e: PointerEvent<HTMLDivElement>) {
    const active = distDrag.current;
    if (!active || active.id !== e.pointerId) return;
    const dx = e.clientX - active.lastX;
    active.lastX = e.clientX;
    const fine = e.shiftKey ? 0.25 : 1;
    const step = dx * 0.06 * fine;
    setDragVelocity(Math.max(-28, Math.min(28, dx * 1.4)));
    const next = useAct1LockStore.getState().distanceM + step;
    setDistance(next);
    if (Math.abs(next - active.lastTickVal) >= 0.15) {
      active.lastTickVal = next;
      pulseTick();
    }
  }

  const skewDeg = Math.max(-14, Math.min(14, dragVelocity * 0.55));
  const tapeOffsetPx = -(distanceM - ACT1_LOCK_CONFIG.DIST_MIN) * 28;
  const distStyle = {
    '--vel-skew': `${skewDeg.toFixed(2)}deg`,
    '--tape-x': `${tapeOffsetPx.toFixed(1)}px`,
  } as CSSProperties;

  return (
    <div className="vibe-hud-layer">
      {phase === 'LOCK_HOLD' && holdMs > 0 && (
        <div className="giant-hold-countdown" aria-hidden="true">
          {(holdMs / 1000).toFixed(2)}
        </div>
      )}

      {isShardEquipped && (
        <div className={`center-reticle ${isInLockZone && !frozen ? 'in-zone' : ''} ${isSlipping ? 'slipping' : ''}`}>
          <svg viewBox="0 0 130 130" className="lock-arc-svg" aria-hidden="true">
            <path d="M65 55v5m0 10v5m-10-10h5m10 0h5" stroke="#e6eef5" strokeWidth="1.2" />
            <circle
              cx="65"
              cy="65"
              r={radius}
              fill="none"
              stroke="rgba(230, 238, 245, 0.22)"
              strokeWidth="1.5"
              strokeDasharray="3 5"
            />
            <circle
              cx="65"
              cy="65"
              r={radius}
              fill="none"
              stroke={isSlipping ? '#FF2E88' : '#FFFFFF'}
              strokeWidth="4"
              strokeLinecap="butt"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              transform="rotate(-90 65 65)"
            />
          </svg>

          <div className="reticle-readout">
            {holdRatio > 0 ? (
              <span className="hold-timer">{(holdMs / 1000).toFixed(2)}s</span>
            ) : (
              <span className="coord-mini">{distanceM.toFixed(2)}m · {prismDeg > 0 ? '+' : ''}{prismDeg}°</span>
            )}
          </div>
        </div>
      )}

      {isShardEquipped && (
        <div
          role="slider"
          tabIndex={0}
          aria-label="距离校准标尺"
          aria-valuemin={ACT1_LOCK_CONFIG.DIST_MIN}
          aria-valuemax={ACT1_LOCK_CONFIG.DIST_MAX}
          aria-valuenow={distanceM}
          className={[
            'skew-ruler dist-ruler',
            inMagnetZone ? 'magnet-active' : '',
            distAligned ? 'axis-locked' : '',
            magnetSnapFlash ? 'magnet-snap-flash' : '',
            isDragging ? 'is-dragging' : '',
            tickFlash ? 'tick-pulse' : '',
            isSlipping ? 'is-slipping' : '',
          ].filter(Boolean).join(' ')}
          style={distStyle}
          onPointerDown={onDistDown}
          onPointerMove={onDistMove}
          onPointerUp={(e) => {
            if (distDrag.current?.id === e.pointerId) {
              distDrag.current = null;
              setIsDragging(false);
            }
          }}
          onPointerCancel={() => {
            distDrag.current = null;
            setIsDragging(false);
          }}
          onWheel={(e) => {
            if (frozen) return;
            e.preventDefault();
            const step = Math.sign(e.deltaY) * (e.shiftKey ? 0.05 : 0.2);
            setDragVelocity(Math.sign(e.deltaY) * 12);
            pulseTick();
            setDistance(distanceM + step);
          }}
        >
          <div className="skew-ruler-meta">
            <span>DIST [A/D] {inMagnetZone ? '// 磁吸阻尼' : ''}</span>
            <span className="skew-target">TGT {ACT1_LOCK_CONFIG.TARGET_DIST.toFixed(2)}m</span>
          </div>
          <div className="skew-track">
            <div
              className="target-zone-bracket"
              style={{ left: `${targetPct}%`, width: `${magnetWidthPct}%` }}
            />
            <div className="skew-ticks-scroll" />
            {/* 240ms 追随拖尾剪影条 */}
            <div className="needle-trail-bar" style={{ width: `${Math.max(0, Math.min(100, distProgress * 100))}%` }} />
            <div className="skew-needle" style={{ left: `${Math.max(0, Math.min(100, distProgress * 100))}%` }} />
          </div>
          <div className="skew-bleed-readout">
            {inMagnetZone && <span className="magnet-slash">//</span>}
            <strong>{distanceM.toFixed(2)}</strong>
            <span className="unit">m</span>
            {inMagnetZone && <span className="magnet-slash">//</span>}
          </div>
        </div>
      )}
    </div>
  );
};
