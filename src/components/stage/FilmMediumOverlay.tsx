// @ai-module: film-medium-overlay
// @ai-desc: 第 5 层介质层（z-index: 90，覆盖包括 UI 在内的一切：实拍胶片颗粒 + 2~4s 门闪 + 事件通道错位）
import { useEffect, useRef, useState } from 'react';
import { ACT1_TENSION_CONFIG as T } from '../../constants/act1Tension.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import './FilmMediumOverlay.css';

export function FilmMediumOverlay() {
  const [gateFlash, setGateFlash] = useState<'up' | 'down' | null>(null);
  const [channelShift, setChannelShift] = useState(false);

  const shardSlamAt = useAct1LockStore((s) => s.shardSlamAt);
  const isSlipping = useAct1LockStore((s) => s.isSlipping);
  const phase = useAct1LockStore((s) => s.phase);
  const prevSlip = useRef(false);
  const prevPhase = useRef(phase);

  // 门闪：每 2-4 秒随机一次，整屏亮度 ±6% 持续 1 帧 (17ms)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let alive = true;
    let flashTimer = 0;
    let nextTimer = 0;

    const schedule = () => {
      const delay = T.GATE_FLASH_MIN_MS + Math.random() * (T.GATE_FLASH_MAX_MS - T.GATE_FLASH_MIN_MS);
      nextTimer = window.setTimeout(() => {
        if (!alive) return;
        setGateFlash(Math.random() > 0.5 ? 'up' : 'down');
        flashTimer = window.setTimeout(() => {
          if (!alive) return;
          setGateFlash(null);
          schedule();
        }, 17);
      }, delay);
    };

    schedule();
    return () => {
      alive = false;
      window.clearTimeout(nextTimer);
      window.clearTimeout(flashTimer);
    };
  }, []);

  // 事件触发 R/B 通道水平错位 (0.5-1.5px, 仅在拍入/滑出/锁定确认时触发)
  useEffect(() => {
    const slipEdge = !prevSlip.current && isSlipping;
    const clashEdge = prevPhase.current !== 'HITSTOP_CLASH' && phase === 'HITSTOP_CLASH';
    prevSlip.current = isSlipping;
    prevPhase.current = phase;

    if (!shardSlamAt && !slipEdge && !clashEdge) return;
    setChannelShift(true);
    const timer = window.setTimeout(() => setChannelShift(false), 50);
    return () => window.clearTimeout(timer);
  }, [shardSlamAt, isSlipping, phase]);

  return (
    <div
      className={`film-medium-layer${gateFlash ? ` gate-${gateFlash}` : ''}${channelShift ? ' channel-shift' : ''}`}
      aria-hidden="true"
    >
      <div className="medium-scratches" />
    </div>
  );
}
