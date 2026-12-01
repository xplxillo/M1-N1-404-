// @ai-module: act1-tension-constants
// @ai-desc: 五层视觉数值常量、精确色板与张力动力学参数

// @ai-assets: verified-public-assets
export const ACT1_ASSETS = {
  BG_FOG_COLD: '/assets/photo/act1_bg_fog_cold.jpg',
  BG_BRUTALIST_POP: '/assets/photo/act1_bg_brutalist_pop.jpg',
  WIN_LIT_NIGHT: '/assets/photo/act1_win_lit_night.jpg',
  TEX_FILM_DUST: '/assets/ui/tex_film_dust_353.jpg',
  TEX_NEGATIVE_CHEM: '/assets/ui/tex_negative_chem_176.jpg',
  SFX_VERNIER_TICK: '/assets/audio/sfx_vernier_tick.wav',
} as const;

// @ai-tuning: palette (同屏荧光色最多两种)
export const ACT1_PALETTE = {
  TRUE_BLACK: '#000000',
  FOG_DARK: '#1A2026',
  FOG_LIGHT: '#2E383F',
  TEXT_WHITE: '#F2F2F2',
  POP_MAGENTA: '#FF2E88',
  POP_CYAN: '#00E5FF',
  WARN_ACID: '#C6FF00',
} as const;

// @ai-tuning: tension-feel-params
export const ACT1_TENSION_CONFIG = {
  // @ai-tuning: camera-spring & idle-drift
  ZOOM_IDLE: 1.0,
  ZOOM_LOCK_MAX: 1.28,
  ZOOM_SLIP_RECOIL: 0.94,
  ZOOM_SPRING_STIFFNESS: 0.22,
  ZOOM_SPRING_DAMPING: 0.7,
  IDLE_DRIFT_PX_PER_FRAME: 0.02,

  // @ai-tuning: layer5-medium (覆盖 UI 的介质层)
  GRAIN_OPACITY: 0.1,
  GATE_FLASH_MIN_MS: 2000,
  GATE_FLASH_MAX_MS: 4000,
  CHANNEL_SHIFT_PX: 1.2,

  // @ai-tuning: shake-trauma
  TRAUMA_SHARD_SLAM: 0.4,
  TRAUMA_SLIP: 0.85,
  TRAUMA_LOCK_BURST: 0.92,
  TRAUMA_HOLD_TICK: 0.14,
  TRAUMA_DECAY_PER_SEC: 2.2,
  SHAKE_MAX_PX: 14,
  SHAKE_MAX_DEG: 2.4,

  // @ai-tuning: parallax-and-breath
  PARALLAX_MAX_PX: 6,
  LETTERBOX_HEIGHT_PCT: 11,
  LETTERBOX_IN_MS: 0,
  BREATH_WARN_RATIO: 0.72,

  // @ai-tuning: silhouette-misregistration
  PRINT_OFFSET_MAX_PX: 18,
  PRINT_POP_OFFSET_PX: 8,
  SILHOUETTE_GAZE_DEG: 7,
  LOCK_CRITICAL_MS: 450,

  // @ai-tuning: slash-stamp-ruler
  SLASH_DURATION_MS: 140,
  STAMP_SCALE_FROM: 1.6,
  RULER_SKEW_DEG: -8,
  RULER_MAGNET_SCALE: 1.35,
} as const;
