export const ACT1_LOCK_CONFIG = {
  // 距离轴（404窗视距）
  DIST_MIN: 35.0,
  DIST_MAX: 60.0,
  TARGET_DIST: 48.20,
  DIST_TOLERANCE: 0.15,
  MAGNET_RANGE: 1.50,          // 进入 ±1.50m 启动磁吸阻尼
  MAGNET_DAMPING: 0.4,         // 阻尼灵敏度倍率

  // 仰角轴
  PITCH_MIN: -6.0,
  PITCH_MAX: 12.0,
  TARGET_PITCH: 6.4,
  PITCH_TOLERANCE: 0.8,

  // 404 碎片棱镜除雾角
  PRISM_MIN: -180,
  PRISM_MAX: 180,
  TARGET_PRISM_DEG: 32,
  PRISM_TOLERANCE: 8,

  // 0.6s 稳态锁死与爆发节奏
  HOLD_REQUIRED_MS: 600,       // 0.6s 稳态要求
  SLIP_DECAY_MULTIPLIER: 3.5,  // 滑出区间时进度弧 3.5x 弹性回退
  HITSTOP_MS: 33,              // 锁定瞬间 2 帧定格
  MAX_BREATH_MS: 1200,         // Space 屏息最长持续 1.2s
} as const;
