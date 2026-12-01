// @ai-module: optical-stage-overlay
// @ai-desc: 零粒子替代方案——旁轴裂像光学分划线（响应距离/仰角实时合焦）+ 新房式 9px 竖排建筑排版层 + 0.6s 窒息收框
import type { CSSProperties } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ACT1_LOCK_CONFIG as C } from '../../constants/act1Lock.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import './OpticalStageOverlay.css';

export function OpticalStageOverlay() {
  const {
    isShardEquipped,
    distanceM,
    pitchDeg,
    prismDeg,
    coherence,
    holdMs,
    holdRequiredMs,
    isInLockZone,
    isSlipping,
    isHoldingBreath,
    phase,
  } = useAct1LockStore(
    useShallow((s) => ({
      isShardEquipped: s.isShardEquipped,
      distanceM: s.distanceM,
      pitchDeg: s.pitchDeg,
      prismDeg: s.prismDeg,
      coherence: s.coherence,
      holdMs: s.holdMs,
      holdRequiredMs: s.holdRequiredMs,
      isInLockZone: s.isInLockZone,
      isSlipping: s.isSlipping,
      isHoldingBreath: s.isHoldingBreath,
      phase: s.phase,
    }))
  );

  const distErr = distanceM - C.TARGET_DIST;
  const pitchErr = pitchDeg - C.TARGET_PITCH;
  const prismErr = Math.abs(prismDeg - C.TARGET_PRISM_DEG);

  const distAligned = Math.abs(distErr) <= C.DIST_TOLERANCE;
  const pitchAligned = Math.abs(pitchErr) <= C.PITCH_TOLERANCE;
  const prismAligned = prismErr <= C.PRISM_TOLERANCE;
  const inMagnet = Math.abs(distErr) <= C.MAGNET_RANGE;

  // 垂直双游标裂像间距：距离偏离越大越分散，对准 48.20m 时严丝合缝贴紧 404 窗框两侧 (66px)
  const splitGapPx = isShardEquipped
    ? Math.min(260, 66 + Math.abs(distErr) * 26)
    : 220;

  // 水平地平基准线偏移：随仰角偏离 +6.4° 上下错位，对准时归零穿过视窗中心
  const horizonOffsetPx = isShardEquipped
    ? Math.max(-130, Math.min(130, -pitchErr * 14))
    : 0;

  // 0.6s 充能期间的三次方窒息收框进度
  const holdRatio = phase === 'LOCK_HOLD' ? Math.min(1, holdMs / holdRequiredMs) : 0;
  const cropRatio = holdRatio * holdRatio * holdRatio;
  const isCritical = phase === 'LOCK_HOLD' && holdRatio >= 0.75;
  const isFrozen = phase === 'HITSTOP_CLASH' || phase === 'FLASH_CARDS';

  const style = {
    '--split-gap': `${splitGapPx.toFixed(1)}px`,
    '--horizon-y': `${horizonOffsetPx.toFixed(1)}px`,
    '--crop-inset-x': `${(cropRatio * 22).toFixed(2)}%`,
    '--crop-inset-y': `${(cropRatio * 14).toFixed(2)}%`,
  } as CSSProperties;

  return (
    <div
      className={[
        'optical-stage-layer',
        isShardEquipped ? 'is-equipped' : '',
        inMagnet ? 'in-magnet' : '',
        isInLockZone ? 'in-lock-zone' : '',
        isCritical ? 'is-critical' : '',
        isSlipping ? 'is-slipping' : '',
        isHoldingBreath ? 'is-breath' : '',
        isFrozen ? 'is-frozen' : '',
      ].filter(Boolean).join(' ')}
      style={style}
      aria-hidden="true"
    >
      {/* @ai-layer: layer3-shaft-typography (新房式 9px 极细竖排/区块编号，保留 40%+ 留白) */}
      <div className="shaft-meta meta-top-right">
        <span className="meta-code">01 / OPTICS</span>
        <span className="meta-sub">BLOCK-03 · WIN_404</span>
      </div>

      <div className="shaft-meta meta-vertical-left">
        <span>OBSERVATION_LOG // 48.20M</span>
      </div>

      <div className="shaft-meta meta-vertical-right">
        <span>
          {isInLockZone ? 'LOCK_ENGAGED' : isShardEquipped ? `COH ${(coherence * 100).toFixed(0)}%` : 'STANDBY'}
        </span>
      </div>

      {/* @ai-layer: takeuchi-floating-caption (武内宣之式冰青明朝无框浮层字幕) */}
      <div className="takeuchi-caption">
        {phase === 'LOCK_HOLD'
          ? '引力崩壊・〇・六〇秒'
          : isShardEquipped
          ? '第四〇四号室・焦点観測中'
          : '視覚観測：第四〇四号室'}
      </div>

      {/* @ai-layer: rangefinder-split-lines (替代粒子的精密裂像光学分划线) */}
      <div className={`horizon-line${pitchAligned ? ' axis-aligned' : ''}`} />
      <div className={`split-rail rail-left${distAligned ? ' axis-aligned' : ''}`} />
      <div className={`split-rail rail-right${distAligned ? ' axis-aligned' : ''}`} />

      {/* @ai-layer: aperture-crop-frame (磁吸咬合角标 + 0.6s 充能窒息收框) */}
      {isShardEquipped && (
        <div className="aperture-crop-box">
          <i className="corner tl" />
          <i className="corner tr" />
          <i className="corner bl" />
          <i className="corner br" />
          {prismAligned && <span className="prism-lock-tag">+32° OK</span>}
        </div>
      )}

      {/* @ai-layer: slip-shutter-curtain (手抖滑出时 2 帧真纯黑侧幕硬切) */}
      {isSlipping && <div className="slip-black-curtain" />}
    </div>
  );
}
