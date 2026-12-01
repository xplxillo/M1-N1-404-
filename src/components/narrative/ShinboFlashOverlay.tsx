// @ai-module: shinbo-flash-overlay
// @ai-desc: 6帧满屏出血横竖错落新房风字卡（严格零缓动硬切，110ms-160ms）
import { useEffect, useRef, useState } from 'react';
import { act1Audio } from '../../audio/act1Audio';
import { ACT1_LOCK_CONFIG as config } from '../../constants/act1Lock.constants';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import './ShinboFlashOverlay.css';

const cards = [
  { id: '01', text: '距离 48.20 米', sub: 'DIST_LOCKED // 0.60S', theme: 'bw', layout: 'center', durationMs: 130 },
  { id: '02', text: '仰角 +6.4°', sub: 'BLOCK-03 // WINDOW 404', theme: 'pop-magenta', layout: 'vertical', durationMs: 120 },
  { id: '03', text: '偏转 7°', sub: 'OPTICAL_COHERENCE: 100%', theme: 'wb', layout: 'bleed-left', durationMs: 140 },
  { id: '04', text: '引力击穿', sub: 'OVERLOAD', theme: 'pop-yellow', layout: 'center', durationMs: 120 },
  { id: '05', text: '第一公理成立', sub: 'THE NIGHT OBSERVATION', theme: 'bw', layout: 'vertical', durationMs: 150 },
  { id: '06', text: '《夜行恋慕学》', sub: 'ACT 01 // MONOLOGUE READY', theme: 'wb', layout: 'center', durationMs: 160 },
] as const;

function FlashSequence() {
  const [step, setStep] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? cards.length * 2
      : 0,
  );
  const lastCue = useRef(-1);
  const lockDuration = useAct1LockStore((state) => state.holdMs || state.holdRequiredMs);
  const reset = useAct1LockStore((state) => state.resetAct1Lock);
  const card = cards[Math.floor(step / 2)];
  const blackFrame = step % 2 === 1;

  useEffect(() => {
    if (!card) return;
    if (!blackFrame && lastCue.current !== step) {
      lastCue.current = step;
      act1Audio.playCardFlash(Math.floor(step / 2));
    }
    const timer = window.setTimeout(() => setStep(step + 1), blackFrame ? 17 : card.durationMs);
    return () => window.clearTimeout(timer);
  }, [blackFrame, card, step]);

  if (!card) {
    return (
      <section className="monologue-ready-banner" aria-label="夏石独白">
        <div className="monologue-tag">[M1-N1 // LOCK_CONFIRMED]</div>
        <div className="monologue-line">
          “48.20 米外的窗棂在 {(lockDuration / 1000).toFixed(2)} 秒内完成了引力坍缩——这不是偷窥，这是天体力学。”
        </div>
        <button type="button" className="monologue-replay-btn" onClick={reset}>
          REPLAY M1-N1 CALIBRATION
        </button>
      </section>
    );
  }

  if (blackFrame) return <div className="shinbo-black-buffer" aria-hidden="true" />;

  return (
    <div className={`shinbo-card-stage theme-${card.theme} layout-${card.layout}`}>
      <div className="shinbo-card-code">[{card.id}]</div>
      <div className="shinbo-card-main">{card.text}</div>
      <div className="shinbo-card-sub">
        {step === 0 ? `DIST_LOCKED // ${(lockDuration / 1000).toFixed(2)}S` : card.sub}
      </div>
    </div>
  );
}

export function ShinboFlashOverlay() {
  const phase = useAct1LockStore((state) => state.phase);
  const setPhase = useAct1LockStore((state) => state.setPhase);

  useEffect(() => {
    if (phase !== 'HITSTOP_CLASH') return;
    const timer = window.setTimeout(() => {
      if (useAct1LockStore.getState().phase === 'HITSTOP_CLASH') setPhase('FLASH_CARDS');
    }, config.HITSTOP_MS);
    return () => window.clearTimeout(timer);
  }, [phase, setPhase]);

  if (phase === 'HITSTOP_CLASH') return <div className="hitstop-freeze-veil" aria-hidden="true" />;
  if (phase === 'FLASH_CARDS') return <FlashSequence />;
  return null;
}
