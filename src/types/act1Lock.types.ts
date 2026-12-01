// @ai-module: act1-lock-types
export type VisualMode = 'OBS_COLD' | 'POP_CLASH' | 'RES_INVERT';

export type LockPhase =
  | 'WAIT_SHARD'     // 待嵌碎片
  | 'PRISM_TUNE'     // 棱镜除雾 + 双轴校准
  | 'LOCK_HOLD'      // 0.6s 稳态锁死充能中
  | 'HITSTOP_CLASH'  // 2帧定格撞击
  | 'FLASH_CARDS';   // 新房字卡连闪

export type SilhouettePose =
  | 'BLUR_IDLE'      // 失焦踱步（coherence < 0.45）
  | 'CLEAR_SWAY'     // 清晰倚窗微动（0.45 <= coherence < 0.85）
  | 'SENSING_GAZE'   // 进入锁定区充能中：停顿并微转头 5°~8°
  | 'TURN_AWAY'      // 手抖滑出：背身退入阴影
  | 'POP_FROZEN';    // 锁定定格：高饱和荧光剪影

export interface Act1LockState {
  visualMode: VisualMode;
  phase: LockPhase;
  alcoholEmf: 0 | 0.04 | 0.08;
  isShardEquipped: boolean;

  // 三轴核心调节参数
  distanceM: number;         // 35.00m ~ 60.00m
  pitchDeg: number;          // -6.0° ~ +12.0°
  prismDeg: number;          // -180° ~ +180°

  // 手感与动态状态
  isHoldingBreath: boolean;  // Space 屏息
  holdMs: number;            // 0 ~ 600ms
  isSlipping: boolean;       // 是否正处于“断弦回退”中
  coherence: number;         // 0 ~ 1 综合凝聚度
  isInLockZone: boolean;     // 三轴是否同时达标
  silhouettePose: SilhouettePose;
  slipCount: number;         // 手抖滑出次数

  // @ai-tuning: tension-runtime-fields
  dragVelocity: number;      // 标尺拖动瞬时速度（驱动橡胶 skewX 形变）
  shardSlamAt: number;       // 碎片拍入时间戳（驱动 33ms 反色闪白）
  prismAlignedAt: number;    // 棱镜首次对齐 +32°±8° 时间戳（驱动 32° 除雾斩切爆发）
  pitchAlignedAt: number;    // 仰角首次对齐 +6.4°±0.8° 时间戳（驱动水平地平线斩切爆发）
  distAlignedAt: number;     // 距离首次对齐 48.20m 时间戳（驱动双垂线测距合焦斩切爆发）
  breathRatio: number;       // 0 ~ 1 剩余屏息气量（1 为满气）
}
