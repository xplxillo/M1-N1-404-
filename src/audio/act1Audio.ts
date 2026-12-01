// @ai-module: act1-audio-engine
// @ai-desc: 接入 sfx_vernier_tick.wav 机械步进音 + 紧绷琴弦充能 + 断弦撕裂 + 中画幅快门重锤
import { ACT1_ASSETS } from '../constants/act1Tension.constants';

class Act1AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private tickBuffer: AudioBuffer | null = null;
  private tickLoading = false;
  private hum: { osc: OscillatorNode; overtone: OscillatorNode; gain: GainNode } | null = null;
  private lastTick = -Infinity;

  unlock() {
    if (this.context?.state === 'running') {
      if (!this.tickBuffer && !this.tickLoading) void this.loadTickBuffer();
      return;
    }
    try {
      if (!this.context) {
        const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Audio) return;
        this.context = new Audio();
        this.master = this.context.createGain();
        this.master.gain.value = 0.7;
        this.master.connect(this.context.destination);
      }
      void this.context.resume().then(() => {
        if (!this.tickBuffer && !this.tickLoading) void this.loadTickBuffer();
      }).catch(() => {});
    } catch {
      // Web Audio unavailable
    }
  }

  private async loadTickBuffer() {
    if (!this.context || this.tickLoading) return;
    this.tickLoading = true;
    try {
      const res = await fetch(ACT1_ASSETS.SFX_VERNIER_TICK);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      this.tickBuffer = await this.context.decodeAudioData(arr);
    } catch {
      // Fallback to synthesized square tick
    } finally {
      this.tickLoading = false;
    }
  }

  private tone(type: OscillatorType, frequency: number, end: number, volume: number, duration: number) {
    const ctx = this.context;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, end), now + duration * 0.85);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    oscillator.start(now);
    oscillator.stop(now + duration);
  }

  private noiseBurst(duration: number, filterFreq: number, volume: number) {
    const ctx = this.context;
    if (!ctx || !this.master) return;
    const len = Math.floor(ctx.sampleRate * duration);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter).connect(gain).connect(this.master);
    src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); };
    src.start(now);
  }

  // @ai-asset: sfx-vernier-tick (30ms PCM WAV 机械游标步进音)
  playRulerTick() {
    const ctx = this.context;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    if (now - this.lastTick < 0.038) return;
    this.lastTick = now;

    if (this.tickBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.tickBuffer;
      const gain = ctx.createGain();
      gain.gain.value = 0.35;
      src.connect(gain).connect(this.master);
      src.onended = () => { src.disconnect(); gain.disconnect(); };
      src.start(now);
      return;
    }
    this.tone('square', 1160, 760, 0.026, 0.024);
  }

  playShardSnap() {
    this.noiseBurst(0.045, 2400, 0.16);
    this.tone('triangle', 1420, 480, 0.2, 0.09);
  }

  // 0.6s 充能：紧绷琴弦双泛音拧紧
  updateHoldHum(ratio: number) {
    const ctx = this.context;
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    if (!this.hum) {
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      overtone.type = 'sine';
      osc.frequency.value = 220;
      overtone.frequency.value = 440;
      gain.gain.value = 0.001;
      osc.connect(gain);
      overtone.connect(gain);
      gain.connect(this.master);
      osc.onended = () => { osc.disconnect(); overtone.disconnect(); gain.disconnect(); };
      osc.start();
      overtone.start();
      this.hum = { osc, overtone, gain };
    }
    this.hum.osc.frequency.setTargetAtTime(220 + ratio * 380, now, 0.015);
    this.hum.overtone.frequency.setTargetAtTime(440 + ratio * 760, now, 0.015);
    this.hum.gain.gain.setTargetAtTime(0.03 + ratio * 0.14, now, 0.015);
  }

  stopHoldHum() {
    if (!this.hum || !this.context) return;
    const now = this.context.currentTime;
    this.hum.gain.gain.cancelScheduledValues(now);
    this.hum.gain.gain.setTargetAtTime(0.0001, now, 0.008);
    this.hum.osc.stop(now + 0.045);
    this.hum.overtone.stop(now + 0.045);
    this.hum = null;
  }

  // 滑出：琴弦崩断 + 胶片撕裂闷响
  playSlip() {
    this.noiseBurst(0.14, 900, 0.22);
    this.tone('sawtooth', 420, 75, 0.14, 0.19);
  }

  // 锁死爆发：中画幅机械快门轰鸣 + Sub-bass 低音重锤
  playLockClash() {
    this.noiseBurst(0.06, 1800, 0.34);
    this.tone('sine', 110, 34, 0.42, 0.28);
    this.tone('square', 920, 880, 0.12, 0.36);
  }

  // 棱镜对齐 +32° 夸张咬合重击（玻璃脆响 + 镜头卡口低频闷锤 + 清亮双泛音）
  playPrismSnap() {
    this.noiseBurst(0.055, 3600, 0.26);
    this.tone('sine', 165, 48, 0.32, 0.16);
    this.tone('triangle', 587.33, 594, 0.15, 0.18);
    this.tone('sine', 880, 888, 0.12, 0.22);
  }

  // 单轴达标三阶重锁爆音（棱镜 / 仰角 / 距离，全部带机械闷锤与递增泛音）
  playAxisLock(axisIndex: 0 | 1 | 2) {
    if (axisIndex === 0) {
      this.playPrismSnap();
      return;
    }
    if (axisIndex === 1) {
      // 仰角对齐：水平棘轮锁死脆响 + 中频闷锤 + 双泛音
      this.noiseBurst(0.05, 2900, 0.24);
      this.tone('sine', 142, 44, 0.34, 0.17);
      this.tone('triangle', 739.99, 748, 0.16, 0.2);
      this.tone('sine', 1108.73, 1118, 0.12, 0.24);
      return;
    }
    // 距离对齐：重型测距仪撞针 + 重低音闷锤 + 高能三度泛音
    this.noiseBurst(0.065, 2200, 0.3);
    this.tone('sine', 124, 38, 0.4, 0.2);
    this.tone('triangle', 880, 892, 0.18, 0.24);
    this.tone('sine', 1318.51, 1330, 0.14, 0.28);
  }

  // 松开 Space 屏息呼气低频气浪声
  playBreathRelease() {
    this.noiseBurst(0.18, 420, 0.14);
  }

  playCardFlash(index: number) {
    this.tone('square', 540 + index * 95, 520 + index * 95, 0.06, 0.045);
  }
}

export const act1Audio = new Act1AudioEngine();
