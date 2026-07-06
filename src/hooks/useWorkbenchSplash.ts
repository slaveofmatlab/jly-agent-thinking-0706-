import { useEffect, useRef, useState } from 'react'

export type WorkbenchSplashPhase = 'visible' | 'exiting' | 'hidden'

const DEFAULT_MIN_VISIBLE_MS = 1400
const ROLE_SWITCH_MIN_VISIBLE_MS = 700
const EXIT_MS = 480

/** 控制工作台过场动画：最短展示时长 + 淡出 */
export function useWorkbenchSplash(
  shouldBlock: boolean,
  options?: { roleSwitch?: boolean },
): WorkbenchSplashPhase {
  const minVisibleMs = options?.roleSwitch ? ROLE_SWITCH_MIN_VISIBLE_MS : DEFAULT_MIN_VISIBLE_MS
  const [phase, setPhase] = useState<WorkbenchSplashPhase>(shouldBlock ? 'visible' : 'hidden')
  const visibleSinceRef = useRef<number>(Date.now())
  const dismissTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const clearDismissTimer = () => {
      if (dismissTimerRef.current != null) {
        window.clearTimeout(dismissTimerRef.current)
        dismissTimerRef.current = null
      }
    }

    if (shouldBlock) {
      clearDismissTimer()
      visibleSinceRef.current = Date.now()
      setPhase('visible')
      return clearDismissTimer
    }

    if (phase === 'hidden' || phase === 'exiting') return clearDismissTimer

    const elapsed = Date.now() - visibleSinceRef.current
    const waitMs = Math.max(0, minVisibleMs - elapsed)

    dismissTimerRef.current = window.setTimeout(() => {
      setPhase('exiting')
      dismissTimerRef.current = window.setTimeout(() => {
        setPhase('hidden')
        dismissTimerRef.current = null
      }, EXIT_MS)
    }, waitMs)

    return clearDismissTimer
  }, [shouldBlock, phase, minVisibleMs])

  return phase
}
