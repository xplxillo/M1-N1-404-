// @ai-module: act1-debug-panel
// @ai-desc: M1-N1 开发调参面板（全中文交互标签 + 张力参数实时微调 + 一键事件触发）
import { useId, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useAct1LockStore } from '../../store/useAct1LockStore';
import type { SilhouettePose, VisualMode } from '../../types/act1Lock.types';
import './Act1DebugPanel.css';

const modeOptions: ReadonlyArray<{ value: VisualMode; label: string }> = [
  { value: 'OBS_COLD', label: '观测冷态' },
  { value: 'POP_CLASH', label: '荧光撞色' },
  { value: 'RES_INVERT', label: '负片反相' },
];

const poseOptions: ReadonlyArray<{ value: SilhouettePose; label: string }> = [
  { value: 'BLUR_IDLE', label: '失焦踱步' },
  { value: 'CLEAR_SWAY', label: '倚窗微动' },
  { value: 'SENSING_GAZE', label: '感知转头' },
  { value: 'TURN_AWAY', label: '滑出背身' },
  { value: 'POP_FROZEN', label: '锁定定格' },
];

export function Act1DebugPanel() {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 1250px)').matches,
  );
  const controlsId = useId();
  const {
    distTolerance,
    holdRequiredMs,
    alcoholEmf,
    visualMode,
    posePreview,
    zoomLockMax,
    shakeMaxPx,
    plateOffsetMaxPx,
    setDistTolerance,
    setHoldRequiredMs,
    setAlcoholEmf,
    setVisualMode,
    setPosePreview,
    setZoomLockMax,
    setShakeMaxPx,
    setPlateOffsetMaxPx,
    setPhase,
    equipShard,
    snapToTarget,
    resetAct1Lock,
  } = useAct1LockStore(useShallow((state) => ({
    distTolerance: state.distTolerance,
    holdRequiredMs: state.holdRequiredMs,
    alcoholEmf: state.alcoholEmf,
    visualMode: state.visualMode,
    posePreview: state.posePreview,
    zoomLockMax: state.zoomLockMax,
    shakeMaxPx: state.shakeMaxPx,
    plateOffsetMaxPx: state.plateOffsetMaxPx,
    setDistTolerance: state.setDistTolerance,
    setHoldRequiredMs: state.setHoldRequiredMs,
    setAlcoholEmf: state.setAlcoholEmf,
    setVisualMode: state.setVisualMode,
    setPosePreview: state.setPosePreview,
    setZoomLockMax: state.setZoomLockMax,
    setShakeMaxPx: state.setShakeMaxPx,
    setPlateOffsetMaxPx: state.setPlateOffsetMaxPx,
    setPhase: state.setPhase,
    equipShard: state.equipShard,
    snapToTarget: state.snapToTarget,
    resetAct1Lock: state.resetAct1Lock,
  })));

  function triggerSlipTest() {
    useAct1LockStore.setState((s) => ({
      isShardEquipped: true,
      phase: 'PRISM_TUNE',
      isInLockZone: false,
      isSlipping: true,
      holdMs: 260,
      slipCount: s.slipCount + 1,
      silhouettePose: 'TURN_AWAY',
    }));
  }

  function triggerClashTest() {
    useAct1LockStore.setState({
      isShardEquipped: true,
      holdMs: holdRequiredMs,
      isInLockZone: true,
      isSlipping: false,
      visualMode: 'POP_CLASH',
      silhouettePose: 'POP_FROZEN',
    });
    setPhase('HITSTOP_CLASH');
  }

  return (
    <aside className={`act1-debug-panel${collapsed ? ' collapsed' : ''}`} aria-label="M1-N1 开发调参面板">
      <button
        type="button"
        className="debug-header"
        aria-expanded={!collapsed}
        aria-controls={controlsId}
        onClick={() => setCollapsed(!collapsed)}
      >
        <span>开发调参 / M1-N1</span>
        <span aria-hidden="true">{collapsed ? '+' : '−'}</span>
      </button>
      <div className="debug-body" id={controlsId} hidden={collapsed}>
        <label className="debug-row">
          <span className="debug-label"><span>距离容差</span><span>±{distTolerance.toFixed(2)} 米</span></span>
          <input aria-label="距离容差" type="range" min={0.08} max={0.45} step={0.01}
            value={distTolerance} onChange={(event) => setDistTolerance(event.currentTarget.valueAsNumber)} />
        </label>
        <label className="debug-row">
          <span className="debug-label"><span>锁定耗时</span><span>{holdRequiredMs} 毫秒</span></span>
          <input aria-label="锁定耗时" type="range" min={300} max={1200} step={50}
            value={holdRequiredMs} onChange={(event) => setHoldRequiredMs(event.currentTarget.valueAsNumber)} />
        </label>
        <label className="debug-row">
          <span className="debug-label"><span>镜头推近上限</span><span>{zoomLockMax.toFixed(2)}×</span></span>
          <input aria-label="镜头推近上限" type="range" min={1.04} max={1.32} step={0.01}
            value={zoomLockMax} onChange={(event) => setZoomLockMax(event.currentTarget.valueAsNumber)} />
        </label>
        <label className="debug-row">
          <span className="debug-label"><span>震动最大幅度</span><span>{shakeMaxPx} px</span></span>
          <input aria-label="震动最大幅度" type="range" min={0} max={24} step={1}
            value={shakeMaxPx} onChange={(event) => setShakeMaxPx(event.currentTarget.valueAsNumber)} />
        </label>
        <label className="debug-row">
          <span className="debug-label"><span>三色套印错位</span><span>±{plateOffsetMaxPx} px</span></span>
          <input aria-label="三色套印错位" type="range" min={0} max={28} step={1}
            value={plateOffsetMaxPx} onChange={(event) => setPlateOffsetMaxPx(event.currentTarget.valueAsNumber)} />
        </label>
        <div className="debug-group">
          <span className="debug-sub">微醺干扰档位（EMF）</span>
          <div className="debug-btn-row">
            {([
              { val: 0, label: '清醒 0V' },
              { val: 0.04, label: '微醺 0.04V' },
              { val: 0.08, label: '过量 0.08V' },
            ] as const).map(({ val, label }) => (
              <button type="button" key={val} aria-pressed={val === alcoholEmf} onClick={() => setAlcoholEmf(val)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="debug-group">
          <span className="debug-sub">视觉模式</span>
          <div className="debug-btn-row">
            {modeOptions.map(({ value, label }) => (
              <button type="button" key={value} aria-pressed={value === visualMode} onClick={() => setVisualMode(value)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="debug-group">
          <span className="debug-sub">剪影姿态预览</span>
          <div className="debug-btn-grid">
            {poseOptions.map(({ value, label }) => (
              <button type="button" key={value} aria-pressed={value === posePreview} onClick={() => setPosePreview(value)}>
                {label}
              </button>
            ))}
            <button type="button" aria-pressed={posePreview === null} onClick={() => setPosePreview(null)}>自动跟随</button>
          </div>
        </div>
        <div className="debug-group">
          <span className="debug-sub">张力事件测试</span>
          <div className="debug-btn-row">
            <button type="button" onClick={equipShard}>拍入碎片</button>
            <button type="button" onClick={triggerSlipTest}>滑出斩击</button>
            <button type="button" onClick={triggerClashTest}>锁死爆发</button>
          </div>
        </div>
        <div className="debug-actions">
          <button type="button" className="btn-snap" onClick={snapToTarget}>一键对齐靶点</button>
          <button type="button" className="btn-reset" onClick={resetAct1Lock}>重置阶段</button>
        </div>
      </div>
    </aside>
  );
}
