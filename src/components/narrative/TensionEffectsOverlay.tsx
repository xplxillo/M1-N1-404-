// @ai-module: tension-effects-overlay
// @ai-desc: 三轴差异化几何斩切（32°棱镜斜斩 / 水平仰角闸刀 / 双垂线距离合焦）+ 1-2帧反相 + 非对称砸屏明朝印章
import { useEffect, useRef, useState } from 'react';
import { ACT1_TENSION_CONFIG as T } from '../../constants/act1Tension.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import './TensionEffectsOverlay.css';

interface StampState {
  text: string;
  corner: 'top-right' | 'bottom-left';
  variant: 'warn' | 'prism' | 'dist';
}

export function TensionEffectsOverlay() {
  const isSlipping = useAct1LockStore((s) => s.isSlipping);
  const shardSlamAt = useAct1LockStore((s) => s.shardSlamAt);
  const prismAlignedAt = useAct1LockStore((s) => s.prismAlignedAt);
  const pitchAlignedAt = useAct1LockStore((s) => s.pitchAlignedAt);
  const distAlignedAt = useAct1LockStore((s) => s.distAlignedAt);
  const phase = useAct1LockStore((s) => s.phase);
  const slipCount = useAct1LockStore((s) => s.slipCount);

  const [slashActive, setSlashActive] = useState(false);
  const [prismSlashActive, setPrismSlashActive] = useState(false);
  const [pitchSlashActive, setPitchSlashActive] = useState(false);
  const [distClampActive, setDistClampActive] = useState(false);
  const [invertFlash, setInvertFlash] = useState(false);
  const [stamp, setStamp] = useState<StampState | null>(null);

  const prevSlipping = useRef(false);
  const prevPhase = useRef(phase);

  // 碎片拍入印章（焦散!!）
  useEffect(() => {
    if (!shardSlamAt) return;
    setStamp({ text: '焦散!!', corner: 'top-right', variant: 'warn' });
    const timer = window.setTimeout(() => setStamp(null), 420);
    return () => window.clearTimeout(timer);
  }, [shardSlamAt]);

  // 1. 棱镜对齐 +32°：33ms 反相 + 32° 冰青刀锋斩切 + 巨型明朝印章
  useEffect(() => {
    if (!prismAlignedAt) return;
    setInvertFlash(true);
    setPrismSlashActive(true);
    setStamp({ text: '除霧完了 // +32°', corner: 'top-right', variant: 'prism' });
    const invertTimer = window.setTimeout(() => setInvertFlash(false), 33);
    const slashTimer = window.setTimeout(() => setPrismSlashActive(false), 180);
    const stampTimer = window.setTimeout(() => setStamp(null), 520);
    return () => {
      window.clearTimeout(invertTimer);
      window.clearTimeout(slashTimer);
      window.clearTimeout(stampTimer);
    };
  }, [prismAlignedAt]);

  // 2. 仰角对齐 +6.4°：33ms 反相 + 水平地平线激光闸刀 + 左下明朝印章
  useEffect(() => {
    if (!pitchAlignedAt) return;
    setInvertFlash(true);
    setPitchSlashActive(true);
    setStamp({ text: '仰角合致 // +6.4°', corner: 'bottom-left', variant: 'prism' });
    const invertTimer = window.setTimeout(() => setInvertFlash(false), 33);
    const slashTimer = window.setTimeout(() => setPitchSlashActive(false), 180);
    const stampTimer = window.setTimeout(() => setStamp(null), 520);
    return () => {
      window.clearTimeout(invertTimer);
      window.clearTimeout(slashTimer);
      window.clearTimeout(stampTimer);
    };
  }, [pitchAlignedAt]);

  // 3. 距离对齐 48.20m：33ms 反相 + 双垂线测距铡刀拍合 + 品红高危咬合印章
  useEffect(() => {
    if (!distAlignedAt) return;
    setInvertFlash(true);
    setDistClampActive(true);
    setStamp({ text: '視距咬合 // 48.20M', corner: 'top-right', variant: 'dist' });
    const invertTimer = window.setTimeout(() => setInvertFlash(false), 33);
    const clampTimer = window.setTimeout(() => setDistClampActive(false), 180);
    const stampTimer = window.setTimeout(() => setStamp(null), 540);
    return () => {
      window.clearTimeout(invertTimer);
      window.clearTimeout(clampTimer);
      window.clearTimeout(stampTimer);
    };
  }, [distAlignedAt]);

  // 手抖滑出：140ms 对角线负片斩击 + 33ms 叙事反相 + 砸屏印章
  useEffect(() => {
    if (!prevSlipping.current && isSlipping) {
      setSlashActive(true);
      setInvertFlash(true);
      setStamp({
        text: slipCount % 2 === 0 ? '手抖!!' : '48.20m 逃逸',
        corner: slipCount % 2 === 0 ? 'bottom-left' : 'top-right',
        variant: 'warn',
      });
      const invertTimer = window.setTimeout(() => setInvertFlash(false), 33);
      const slashTimer = window.setTimeout(() => setSlashActive(false), T.SLASH_DURATION_MS);
      const stampTimer = window.setTimeout(() => setStamp(null), 480);
      prevSlipping.current = isSlipping;
      return () => {
        window.clearTimeout(invertTimer);
        window.clearTimeout(slashTimer);
        window.clearTimeout(stampTimer);
      };
    }
    prevSlipping.current = isSlipping;
  }, [isSlipping, slipCount]);

  // 锁死高潮瞬间：140ms 斩击 + 2帧整屏负片反相
  useEffect(() => {
    if (prevPhase.current !== 'HITSTOP_CLASH' && phase === 'HITSTOP_CLASH') {
      setSlashActive(true);
      setInvertFlash(true);
      const invertTimer = window.setTimeout(() => setInvertFlash(false), 33);
      const slashTimer = window.setTimeout(() => setSlashActive(false), T.SLASH_DURATION_MS);
      prevPhase.current = phase;
      return () => {
        window.clearTimeout(invertTimer);
        window.clearTimeout(slashTimer);
      };
    }
    prevPhase.current = phase;
  }, [phase]);

  return (
    <div className="tension-effects-layer" aria-hidden="true">
      {invertFlash && <div className="narrative-invert-flash" />}
      {slashActive && <div className="diagonal-res-slash" />}
      {prismSlashActive && <div className="prism-align-slash" />}
      {pitchSlashActive && <div className="pitch-horizon-slash" />}
      {distClampActive && (
        <>
          <div className="dist-clamp-blade clamp-left" />
          <div className="dist-clamp-blade clamp-right" />
        </>
      )}
      {stamp && (
        <div className={`tension-stamp corner-${stamp.corner} variant-${stamp.variant}`}>
          {stamp.text}
        </div>
      )}
    </div>
  );
}
