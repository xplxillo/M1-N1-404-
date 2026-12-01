// @ai-module: act1-lock-store
import { create } from 'zustand';
import { ACT1_LOCK_CONFIG } from '../constants/act1Lock.constants';
import { ACT1_TENSION_CONFIG } from '../constants/act1Tension.constants';
import type { Act1LockState, LockPhase, SilhouettePose, VisualMode } from '../types/act1Lock.types';

interface Act1Tuning {
  distTolerance: number;
  holdRequiredMs: number;
  posePreview: SilhouettePose | null;
  zoomLockMax: number;
  shakeMaxPx: number;
  plateOffsetMaxPx: number;
}

const DEFAULT_TUNING: Act1Tuning = {
  distTolerance: ACT1_LOCK_CONFIG.DIST_TOLERANCE,
  holdRequiredMs: ACT1_LOCK_CONFIG.HOLD_REQUIRED_MS,
  posePreview: null,
  zoomLockMax: ACT1_TENSION_CONFIG.ZOOM_LOCK_MAX,
  shakeMaxPx: ACT1_TENSION_CONFIG.SHAKE_MAX_PX,
  plateOffsetMaxPx: ACT1_TENSION_CONFIG.PRINT_OFFSET_MAX_PX,
};

interface Act1LockActions {
  setDistTolerance: (value: number) => void;
  setHoldRequiredMs: (value: number) => void;
  setPosePreview: (pose: SilhouettePose | null) => void;
  setZoomLockMax: (value: number) => void;
  setShakeMaxPx: (value: number) => void;
  setPlateOffsetMaxPx: (value: number) => void;
  snapToTarget: () => void;
  setAlcoholEmf: (emf: 0 | 0.04 | 0.08) => void;
  equipShard: () => void;
  setDistance: (val: number) => void;
  setPitch: (val: number) => void;
  setPrismDeg: (val: number) => void;
  setDragVelocity: (vel: number) => void;
  setHoldingBreath: (holding: boolean) => void;
  tickLockLoop: (dtMs: number, distanceDrift?: number, pitchDrift?: number, holding?: boolean, breathRatio?: number) => void;
  setPhase: (phase: LockPhase) => void;
  setVisualMode: (mode: VisualMode) => void;
  resetAct1Lock: () => void;
}

function evaluateMetrics(
  isShardEquipped: boolean,
  distanceM: number,
  pitchDeg: number,
  prismDeg: number,
  distTolerance: number,
) {
  if (!isShardEquipped) {
    return { coherence: 0, isInLockZone: false };
  }

  const distErr = Math.abs(distanceM - ACT1_LOCK_CONFIG.TARGET_DIST);
  const pitchErr = Math.abs(pitchDeg - ACT1_LOCK_CONFIG.TARGET_PITCH);
  const prismErr = Math.abs(prismDeg - ACT1_LOCK_CONFIG.TARGET_PRISM_DEG);

  const distScore = Math.max(0, 1 - distErr / 5.0);
  const pitchScore = Math.max(0, 1 - pitchErr / 6.0);
  const prismScore = Math.max(0, 1 - prismErr / 45.0);

  const coherence = Number(
    (distScore * 0.45 + pitchScore * 0.25 + prismScore * 0.3).toFixed(3)
  );

  const isInLockZone =
    distErr <= distTolerance + 1e-9 &&
    pitchErr <= ACT1_LOCK_CONFIG.PITCH_TOLERANCE + 1e-9 &&
    prismErr <= ACT1_LOCK_CONFIG.PRISM_TOLERANCE;

  return { coherence, isInLockZone };
}

function deriveSilhouettePose(
  locked: boolean,
  isInLockZone: boolean,
  isSlipping: boolean,
  coherence: number
): SilhouettePose {
  if (locked) return 'POP_FROZEN';
  if (isInLockZone) return 'SENSING_GAZE';
  if (isSlipping) return 'TURN_AWAY';
  if (coherence >= 0.45) return 'CLEAR_SWAY';
  return 'BLUR_IDLE';
}

const INITIAL_STATE: Act1LockState = {
  visualMode: 'OBS_COLD',
  phase: 'WAIT_SHARD',
  alcoholEmf: 0.04,
  isShardEquipped: false,
  distanceM: 43.2,
  pitchDeg: 2.0,
  prismDeg: -14,
  isHoldingBreath: false,
  holdMs: 0,
  isSlipping: false,
  coherence: 0,
  isInLockZone: false,
  silhouettePose: 'BLUR_IDLE',
  slipCount: 0,
  dragVelocity: 0,
  shardSlamAt: 0,
  prismAlignedAt: 0,
  pitchAlignedAt: 0,
  distAlignedAt: 0,
  breathRatio: 1,
};

export const useAct1LockStore = create<Act1LockState & Act1Tuning & Act1LockActions>((set, get) => ({
  ...INITIAL_STATE,
  ...DEFAULT_TUNING,

  setDistTolerance: (value) => {
    if (!Number.isFinite(value)) return;
    const distTolerance = Math.min(0.45, Math.max(0.08, value));
    const state = get();
    const { coherence, isInLockZone } = evaluateMetrics(
      state.isShardEquipped, state.distanceM, state.pitchDeg, state.prismDeg, distTolerance,
    );
    const locked = state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS';
    set({
      distTolerance, coherence, isInLockZone,
      silhouettePose: deriveSilhouettePose(locked, isInLockZone, state.isSlipping, coherence),
    });
  },

  setHoldRequiredMs: (value) => {
    if (Number.isFinite(value)) set({ holdRequiredMs: Math.min(1200, Math.max(300, Math.round(value))) });
  },

  setPosePreview: (posePreview) => set({ posePreview }),

  setZoomLockMax: (value) => {
    if (Number.isFinite(value)) set({ zoomLockMax: Math.min(1.32, Math.max(1.04, value)) });
  },

  setShakeMaxPx: (value) => {
    if (Number.isFinite(value)) set({ shakeMaxPx: Math.min(24, Math.max(0, value)) });
  },

  setPlateOffsetMaxPx: (value) => {
    if (Number.isFinite(value)) set({ plateOffsetMaxPx: Math.min(28, Math.max(0, value)) });
  },

  snapToTarget: () => set({
    isShardEquipped: true,
    phase: 'PRISM_TUNE',
    visualMode: 'OBS_COLD',
    distanceM: ACT1_LOCK_CONFIG.TARGET_DIST,
    pitchDeg: ACT1_LOCK_CONFIG.TARGET_PITCH,
    prismDeg: ACT1_LOCK_CONFIG.TARGET_PRISM_DEG,
    holdMs: 0,
    isHoldingBreath: false,
    isSlipping: false,
    coherence: 1,
    isInLockZone: true,
    silhouettePose: 'SENSING_GAZE',
    posePreview: null,
    slipCount: 0,
    dragVelocity: 0,
    breathRatio: 1,
  }),

  setAlcoholEmf: (alcoholEmf) => set({ alcoholEmf }),

  equipShard: () => {
    const { distanceM, pitchDeg, prismDeg, distTolerance } = get();
    const { coherence, isInLockZone } = evaluateMetrics(true, distanceM, pitchDeg, prismDeg, distTolerance);
    set({
      isShardEquipped: true,
      phase: 'PRISM_TUNE',
      shardSlamAt: performance.now(),
      coherence,
      isInLockZone,
      silhouettePose: deriveSilhouettePose(false, isInLockZone, false, coherence),
    });
  },

  setDistance: (rawVal) => {
    const state = get();
    if (!state.isShardEquipped || state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS') return;
    const clamped = Math.max(ACT1_LOCK_CONFIG.DIST_MIN, Math.min(ACT1_LOCK_CONFIG.DIST_MAX, rawVal));
    const distToTarget = Math.abs(clamped - ACT1_LOCK_CONFIG.TARGET_DIST);
    const delta = clamped - state.distanceM;
    const dampedDelta =
      distToTarget <= ACT1_LOCK_CONFIG.MAGNET_RANGE
        ? delta * ACT1_LOCK_CONFIG.MAGNET_DAMPING
        : delta;
    const nextDist = Number((state.distanceM + dampedDelta).toFixed(2));

    const wasAligned = Math.abs(state.distanceM - ACT1_LOCK_CONFIG.TARGET_DIST) <= state.distTolerance + 1e-9;
    const nowAligned = Math.abs(nextDist - ACT1_LOCK_CONFIG.TARGET_DIST) <= state.distTolerance + 1e-9;
    const now = performance.now();
    const triggerDist = !wasAligned && nowAligned && now - state.distAlignedAt > 900;

    const { coherence, isInLockZone } = evaluateMetrics(true, nextDist, state.pitchDeg, state.prismDeg, state.distTolerance);
    set({
      distanceM: nextDist,
      distAlignedAt: triggerDist ? now : state.distAlignedAt,
      coherence,
      isInLockZone,
      silhouettePose: deriveSilhouettePose(false, isInLockZone, state.isSlipping, coherence),
    });
  },

  setPitch: (rawPitch) => {
    const state = get();
    if (!state.isShardEquipped || state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS') return;
    const pitchDeg = Number(Math.max(ACT1_LOCK_CONFIG.PITCH_MIN, Math.min(ACT1_LOCK_CONFIG.PITCH_MAX, rawPitch)).toFixed(1));
    const wasAligned = Math.abs(state.pitchDeg - ACT1_LOCK_CONFIG.TARGET_PITCH) <= ACT1_LOCK_CONFIG.PITCH_TOLERANCE + 1e-9;
    const nowAligned = Math.abs(pitchDeg - ACT1_LOCK_CONFIG.TARGET_PITCH) <= ACT1_LOCK_CONFIG.PITCH_TOLERANCE + 1e-9;
    const now = performance.now();
    const triggerPitch = !wasAligned && nowAligned && now - state.pitchAlignedAt > 900;

    const { coherence, isInLockZone } = evaluateMetrics(true, state.distanceM, pitchDeg, state.prismDeg, state.distTolerance);
    set({
      pitchDeg,
      pitchAlignedAt: triggerPitch ? now : state.pitchAlignedAt,
      coherence,
      isInLockZone,
      silhouettePose: deriveSilhouettePose(false, isInLockZone, state.isSlipping, coherence),
    });
  },

  setPrismDeg: (prismDeg) => {
    const state = get();
    if (!state.isShardEquipped || state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS') return;
    const wasAligned = Math.abs(state.prismDeg - ACT1_LOCK_CONFIG.TARGET_PRISM_DEG) <= ACT1_LOCK_CONFIG.PRISM_TOLERANCE;
    const nowAligned = Math.abs(prismDeg - ACT1_LOCK_CONFIG.TARGET_PRISM_DEG) <= ACT1_LOCK_CONFIG.PRISM_TOLERANCE;
    const { coherence, isInLockZone } = evaluateMetrics(true, state.distanceM, state.pitchDeg, prismDeg, state.distTolerance);
    set({
      prismDeg,
      prismAlignedAt: !wasAligned && nowAligned ? performance.now() : state.prismAlignedAt,
      coherence,
      isInLockZone,
      silhouettePose: deriveSilhouettePose(false, isInLockZone, state.isSlipping, coherence),
    });
  },

  setDragVelocity: (dragVelocity) => set({ dragVelocity }),

  setHoldingBreath: (isHoldingBreath) => set({ isHoldingBreath }),

  tickLockLoop: (dtMs, distanceDrift = 0, pitchDrift = 0, holding, nextBreathRatio) => {
    const state = get();
    if (!Number.isFinite(dtMs) || dtMs <= 0 || !state.isShardEquipped ||
      state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS') return;

    const config = ACT1_LOCK_CONFIG;
    const inMagnet = Math.abs(state.distanceM - config.TARGET_DIST) <= config.MAGNET_RANGE;
    const distanceM = Math.max(config.DIST_MIN, Math.min(
      config.DIST_MAX, state.distanceM + distanceDrift * (inMagnet ? config.MAGNET_DAMPING : 1),
    ));
    const pitchDeg = Math.max(config.PITCH_MIN, Math.min(config.PITCH_MAX, state.pitchDeg + pitchDrift));
    const { coherence, isInLockZone } = evaluateMetrics(true, distanceM, pitchDeg, state.prismDeg, state.distTolerance);
    const holdMs = isInLockZone
      ? Math.min(state.holdRequiredMs, state.holdMs + dtMs)
      : Math.max(0, state.holdMs - dtMs * config.SLIP_DECAY_MULTIPLIER);
    const locked = isInLockZone && holdMs >= state.holdRequiredMs;
    const isSlipping = !isInLockZone && holdMs > 0;
    const isHoldingBreath = !locked && (holding ?? state.isHoldingBreath);
    const nextVel = Math.abs(state.dragVelocity) < 0.05 ? 0 : state.dragVelocity * 0.82;
    const breathRatio = nextBreathRatio === undefined ? state.breathRatio : Number(nextBreathRatio.toFixed(3));

    if (distanceM === state.distanceM && pitchDeg === state.pitchDeg && holdMs === state.holdMs &&
      isHoldingBreath === state.isHoldingBreath && nextVel === state.dragVelocity &&
      breathRatio === state.breathRatio && !locked) return;

    set({
      distanceM,
      pitchDeg,
      coherence,
      isInLockZone,
      holdMs,
      isHoldingBreath,
      isSlipping,
      dragVelocity: nextVel,
      breathRatio,
      phase: locked ? 'HITSTOP_CLASH' : isInLockZone ? 'LOCK_HOLD' : 'PRISM_TUNE',
      visualMode: locked ? 'POP_CLASH' : state.visualMode,
      silhouettePose: deriveSilhouettePose(locked, isInLockZone, isSlipping, coherence),
      slipCount: state.slipCount + Number(!isInLockZone && !state.isSlipping && state.holdMs > 120),
    });
  },

  setPhase: (phase) => set({ phase }),

  setVisualMode: (visualMode) => set({ visualMode }),

  resetAct1Lock: () => set({ ...INITIAL_STATE, ...DEFAULT_TUNING }),
}));
