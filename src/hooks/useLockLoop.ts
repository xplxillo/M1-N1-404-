import { useEffect } from 'react'
import { ACT1_LOCK_CONFIG as config } from '../constants/act1Lock.constants'
import { useAct1LockStore } from '../store/useAct1LockStore'

export function useLockLoop() {
  useEffect(() => {
    let breathUsedMs = 0
    let spaceDown = false
    let previous: number | undefined
    let frame = requestAnimationFrame(tick)

    function releaseBreath() {
      spaceDown = false
      const state = useAct1LockStore.getState()
      if (state.isHoldingBreath) state.setHoldingBreath(false)
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.code !== 'Space' || event.defaultPrevented ||
        (event.target instanceof HTMLElement && event.target.closest('button:not(.prism-rotate-handle), textarea, select, input:not([type="range"]), [contenteditable="true"]'))) return
      const state = useAct1LockStore.getState()
      if (!state.isShardEquipped || state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS') return
      event.preventDefault()
      if (!event.repeat) spaceDown = true
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code !== 'Space' || !spaceDown) return
      event.preventDefault()
      releaseBreath()
    }

    function tick(now: number) {
      const dt = previous === undefined ? 0 : Math.min(50, now - previous)
      previous = now
      frame = requestAnimationFrame(tick)

      const state = useAct1LockStore.getState()
      if (!state.isShardEquipped || state.phase === 'HITSTOP_CLASH' || state.phase === 'FLASH_CARDS') {
        releaseBreath()
        breathUsedMs = 0
        return
      }
      if (!dt) return

      const suppressedMs = spaceDown ? Math.min(dt, config.MAX_BREATH_MS - breathUsedMs) : 0
      breathUsedMs = spaceDown
        ? breathUsedMs + suppressedMs
        : Math.max(0, breathUsedMs - dt * 0.6)
      const holding = spaceDown && breathUsedMs < config.MAX_BREATH_MS
      const breathRatio = Math.max(0, Math.min(1, 1 - breathUsedMs / config.MAX_BREATH_MS))
      const t = now / 1000
      const intensity = state.alcoholEmf === 0.08 ? 0.022 : state.alcoholEmf === 0.04 ? 0.004 : 0
      const scale = intensity * (dt - suppressedMs * 0.7) / (1000 / 60)
      const distanceDrift = (Math.sin(t * 2.3) * 0.6 + Math.cos(t * 4.1) * 0.4) * scale
      const pitchDrift = (Math.cos(t * 1.9) * 0.7 + Math.sin(t * 3.7) * 0.3) * scale * 2.2
      state.tickLockLoop(dt, distanceDrift, pitchDrift, holding, breathRatio)
    }

    function onVisibilityChange() {
      if (document.hidden) releaseBreath()
      previous = undefined
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', releaseBreath)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', releaseBreath)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      releaseBreath()
    }
  }, [])
}
