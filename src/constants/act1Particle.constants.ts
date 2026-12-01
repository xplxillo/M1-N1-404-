// @ai-module: act1-particle-constants
// @ai-desc: 280 混合粒子配比矩阵、12/24/60fps 步长、硬边色板与 4 种物理散开动力学参数

export const ACT1_PARTICLE_CONFIG = {
  // @ai-tuning: particle-matrix
  TOTAL_COUNT: 280,
  COUNTS: {
    SNOW_A: 98,       // 35% 雾夜雪尘
    SAMPLE_B: 70,     // 25% 电子采样点
    TELEMETRY_C: 42,  // 15% 遥测刻度符
    HALFTONE_D: 42,   // 15% 丝网版画网点
    COLLAGE_E: 28,    // 10% 荧光拼贴碎屑
  },

  // @ai-tuning: mixed-framerate-steps (ms)
  STEP_12FPS_MS: 1000 / 12,
  STEP_24FPS_MS: 1000 / 24,
  STEP_60FPS_MS: 1000 / 60,

  // @ai-tuning: hard-edge-colors (严禁发光模糊)
  COLORS: {
    SNOW: '#C8D0D8',
    SAMPLE_WHITE: '#E6EEF5',
    SAMPLE_ICE: '#5CE1E6',
    TELEMETRY_GRAY: '#7A8A99',
    TELEMETRY_ALIGNED: '#FFFFFF',
    HALFTONE_INK: '#07080B',
    HALFTONE_PAPER: '#EFE9DC',
    POP_MAGENTA: '#FF2A85',
    POP_YELLOW: '#FFE600',
    POP_VIOLET: '#9D6BFF',
  },

  TELEMETRY_GLYPHS: ['+', '×', '—', '┌', '┘', '4', '0'] as const,

  // @ai-tuning: prism-and-contour
  SHARD_POLY_NORM: [
    [0.175, 0.0846],
    [0.83125, 0.1385],
    [0.9219, 0.6692],
    [0.61875, 0.9308],
    [0.1125, 0.7615],
    [0.075, 0.3231],
  ] as const,
  CHROMATIC_SPLIT_PX: 5,
  ENVELOPE_OUTSET_PX: 4,
  HALFTONE_INSET_PX: 1.5,

  // @ai-tuning: scatter-dynamics
  SLIP_PHASE1_MS: 80,
  SLIP_PHASE2_MS: 280,
  SLIP_SHEAR_BAND_PX: 64,
  SLIP_FRICTION: 0.86,

  BREATH_WAVE_RADIUS_PX: 180,
  BREATH_WAVE_DURATION_MS: 220,
  BREATH_WAVE_BAND_PX: 30,

  HITSTOP_FREEZE_MS: 33,
  POP_WELD_RATIO: 0.4,
  POP_FRAME_MARGIN_PX: 20,
} as const;
