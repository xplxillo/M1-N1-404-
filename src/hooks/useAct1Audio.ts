// @ai-module: use-act1-audio
// @ai-desc: 监听碎片拍入、三轴各自达标递进音阶、屏息呼气、充能琴弦与锁死爆发音效
import { useEffect } from 'react';
import { act1Audio } from '../audio/act1Audio';
import { ACT1_LOCK_CONFIG as C } from '../constants/act1Lock.constants';
import { useAct1LockStore } from '../store/useAct1LockStore';

export function useAct1Audio() {
  useEffect(() => {
    const unlock = () => act1Audio.unlock();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('pointerup', unlock, true);
    window.addEventListener('keydown', unlock, true);

    const unsubscribe = useAct1LockStore.subscribe((state, previous) => {
      if (state.isShardEquipped && !previous.isShardEquipped) act1Audio.playShardSnap();

      // 三轴各自首次进入容差区时触发递进金属咬合音
      if (state.isShardEquipped && state.phase === 'PRISM_TUNE') {
        const prismNow = Math.abs(state.prismDeg - C.TARGET_PRISM_DEG) <= C.PRISM_TOLERANCE;
        const prismPrev = Math.abs(previous.prismDeg - C.TARGET_PRISM_DEG) <= C.PRISM_TOLERANCE;
        if (prismNow && !prismPrev) act1Audio.playAxisLock(0);

        const pitchNow = Math.abs(state.pitchDeg - C.TARGET_PITCH) <= C.PITCH_TOLERANCE + 1e-9;
        const pitchPrev = Math.abs(previous.pitchDeg - C.TARGET_PITCH) <= C.PITCH_TOLERANCE + 1e-9;
        if (pitchNow && !pitchPrev) act1Audio.playAxisLock(1);

        const distNow = Math.abs(state.distanceM - C.TARGET_DIST) <= state.distTolerance + 1e-9;
        const distPrev = Math.abs(previous.distanceM - C.TARGET_DIST) <= previous.distTolerance + 1e-9;
        if (distNow && !distPrev) act1Audio.playAxisLock(2);
      }

      // 松开 Space 屏息触发呼气气浪声
      if (previous.isHoldingBreath && !state.isHoldingBreath) {
        act1Audio.playBreathRelease();
      }

      if (state.phase === 'LOCK_HOLD') {
        if (state.holdMs !== previous.holdMs || state.holdRequiredMs !== previous.holdRequiredMs) {
          act1Audio.updateHoldHum(Math.min(1, state.holdMs / state.holdRequiredMs));
        }
      } else if (previous.phase === 'LOCK_HOLD') {
        act1Audio.stopHoldHum();
      }

      if (
        (state.isSlipping && !previous.isSlipping) ||
        (previous.phase === 'LOCK_HOLD' && state.phase === 'PRISM_TUNE' && !state.isInLockZone)
      ) {
        act1Audio.playSlip();
      }

      if (state.phase === 'HITSTOP_CLASH' && previous.phase !== 'HITSTOP_CLASH') {
        act1Audio.playLockClash();
      }
    });

    return () => {
      unsubscribe();
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('pointerup', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      act1Audio.stopHoldHum();
    };
  }, []);
}
