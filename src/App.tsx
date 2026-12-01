// @ai-module: app-root
// @ai-desc: 16:9 先锋剧场布局——左侧动态流程引导、屏息能量槽、三轴咬合指示灯 × 右侧主舞台
import { lazy, Suspense, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { ShinboFlashOverlay } from './components/narrative/ShinboFlashOverlay';
import { TensionEffectsOverlay } from './components/narrative/TensionEffectsOverlay';
import { FilmMediumOverlay } from './components/stage/FilmMediumOverlay';
import { StageCameraRig } from './components/stage/StageCameraRig';
import { Window404Silhouette } from './components/stage/Window404Silhouette';
import { OpticalStageOverlay } from './components/terminal/OpticalStageOverlay';
import { ShardDockItem } from './components/terminal/ShardDockItem';
import { ShardPrismOverlay } from './components/terminal/ShardPrismOverlay';
import './components/terminal/ShardPrism.css';
import { PitchRulerControl, VibeRulerHUD } from './components/terminal/VibeRulerHUD';
import { ACT1_LOCK_CONFIG as C } from './constants/act1Lock.constants';
import { useAct1Audio } from './hooks/useAct1Audio';
import { useLockLoop } from './hooks/useLockLoop';
import { useAct1LockStore } from './store/useAct1LockStore';

const Act1DebugPanel = import.meta.env.DEV
  ? lazy(() => import('./components/debug/Act1DebugPanel').then(({ Act1DebugPanel }) => ({ default: Act1DebugPanel })))
  : null;

export default function App() {
  useLockLoop();
  useAct1Audio();
  const viewportRef = useRef<HTMLDivElement>(null);
  const {
    phase,
    alcoholEmf,
    visualMode,
    distanceM,
    pitchDeg,
    prismDeg,
    distTolerance,
    isShardEquipped,
    isHoldingBreath,
    breathRatio,
    slipCount,
    setAlcoholEmf,
    resetAct1Lock,
  } = useAct1LockStore(
    useShallow((state) => ({
      phase: state.phase,
      alcoholEmf: state.alcoholEmf,
      visualMode: state.visualMode,
      distanceM: state.distanceM,
      pitchDeg: state.pitchDeg,
      prismDeg: state.prismDeg,
      distTolerance: state.distTolerance,
      isShardEquipped: state.isShardEquipped,
      isHoldingBreath: state.isHoldingBreath,
      breathRatio: state.breathRatio,
      slipCount: state.slipCount,
      setAlcoholEmf: state.setAlcoholEmf,
      resetAct1Lock: state.resetAct1Lock,
    }))
  );

  const frozen = phase === 'HITSTOP_CLASH' || phase === 'FLASH_CARDS';
  const prismOk = isShardEquipped && Math.abs(prismDeg - C.TARGET_PRISM_DEG) <= C.PRISM_TOLERANCE;
  const pitchOk = isShardEquipped && Math.abs(pitchDeg - C.TARGET_PITCH) <= C.PITCH_TOLERANCE + 1e-9;
  const distOk = isShardEquipped && Math.abs(distanceM - C.TARGET_DIST) <= distTolerance + 1e-9;

  const stepPrompt = frozen
    ? 'LOCK_CONFIRMED // 观测完成'
    : !isShardEquipped
    ? '01 // 拖入 404 碎片至右侧视窗'
    : phase === 'LOCK_HOLD'
    ? '04 // 稳住别动 · 0.60S 锁死充能'
    : !prismOk
    ? '02 // 滚轮或 Q/E 旋转棱镜至 +32°'
    : '03 // 拖动游标校准仰角与距离';

  const lowBreath = isHoldingBreath && breathRatio < 0.28;

  return (
    <main className="theater-fullscreen">
      <div
        ref={viewportRef}
        className={`terminal-viewport${frozen ? ' viewport-frozen' : ''}${visualMode === 'RES_INVERT' ? ' viewport-invert' : ''}`}
      >
        <StageCameraRig>
          <div className="viewport-scene">
            <Window404Silhouette />
          </div>
          <ShardPrismOverlay />
          <OpticalStageOverlay />
        </StageCameraRig>

        <aside className="shaft-editorial-column" aria-label="观测排版与操控栏">
          <div className="editorial-top-meta">
            <span className="ed-index">ACT.01 // 04</span>
            <div className="ed-actions">
              <button
                type="button"
                className="ed-ghost-btn"
                onPointerUp={(e) => e.currentTarget.blur()}
                onClick={() => setAlcoholEmf(alcoholEmf === 0.08 ? 0.04 : 0.08)}
              >
                EMF +{alcoholEmf.toFixed(2)}V
              </button>
              <button type="button" className="ed-ghost-btn" onClick={resetAct1Lock}>
                RESET
              </button>
            </div>
          </div>

          <div className="editorial-giant-num" aria-hidden="true">404</div>

          <div className="editorial-title-block" aria-hidden="true">
            <div className="editorial-vertical-verse">
              <p>夜行恋慕学</p>
              <p className="verse-sub">第壹公理・48.20M</p>
            </div>
          </div>

          <div className="editorial-control-slot">
            <div className={`editorial-step-prompt${phase === 'LOCK_HOLD' ? ' prompt-hot' : ''}`}>
              {stepPrompt}
            </div>

            <div className="editorial-status-line">
              <span>SPACE 屏息 · {isHoldingBreath ? 'HOLD' : 'READY'}</span>
              {slipCount > 0 && <span className="slip-warn">SLIP × {slipCount}</span>}
            </div>

            {/* 2px 屏息气量槽（低于 28% 酸绿缺氧警示） */}
            <div className={`breath-gauge-track${lowBreath ? ' low-breath' : ''}`} aria-hidden="true">
              <div className="breath-gauge-fill" style={{ width: `${Math.round(breathRatio * 100)}%` }} />
            </div>

            {!isShardEquipped ? (
              <ShardDockItem viewportRef={viewportRef} />
            ) : (
              <PitchRulerControl />
            )}
          </div>

          {/* 三轴实时咬合指示栏（达标硬切 #00E5FF 实心方块） */}
          <div className="editorial-telemetry-strip">
            <div className={prismOk ? 'axis-ok' : undefined}>
              <span className="t-label">{prismOk ? '■ ' : ''}PRISM</span>
              <span className="t-val">{prismDeg > 0 ? `+${prismDeg}` : prismDeg}°</span>
            </div>
            <div className={pitchOk ? 'axis-ok' : undefined}>
              <span className="t-label">{pitchOk ? '■ ' : ''}PITCH</span>
              <span className="t-val">{pitchDeg > 0 ? `+${pitchDeg.toFixed(1)}` : pitchDeg.toFixed(1)}°</span>
            </div>
            <div className={distOk ? 'axis-ok' : undefined}>
              <span className="t-label">{distOk ? '■ ' : ''}DIST</span>
              <span className="t-val">{distanceM.toFixed(2)}</span>
            </div>
          </div>
        </aside>

        <VibeRulerHUD />
        <TensionEffectsOverlay />
        <ShinboFlashOverlay />
        <FilmMediumOverlay />
      </div>
      {Act1DebugPanel && <Suspense fallback={null}><Act1DebugPanel /></Suspense>}
    </main>
  );
}
