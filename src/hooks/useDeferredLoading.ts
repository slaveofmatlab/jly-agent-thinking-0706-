import { useEffect, useRef, useState } from 'react'

/** 保证 loading 态至少展示一段时间，避免闪烁或肉眼不可见 */
export function useDeferredLoading(isLoading: boolean, minVisibleMs = 800): boolean {
  const [visible, setVisible] = useState(isLoading)
  const shownAtRef = useRef<number | null>(isLoading ? Date.now() : null)
  const hideTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (hideTimerRef.current != null) {
      window.clearTimeout(hideTimerRef.current)
      hideTimerRef.current = null
    }

    if (isLoading) {
      shownAtRef.current = Date.now()
      setVisible(true)
      return
    }

    if (shownAtRef.current == null) {
      setVisible(false)
      return
    }

    const elapsed = Date.now() - shownAtRef.current
    const waitMs = Math.max(0, minVisibleMs - elapsed)
    hideTimerRef.current = window.setTimeout(() => {
      setVisible(false)
      shownAtRef.current = null
      hideTimerRef.current = null
    }, waitMs)

    return () => {
      if (hideTimerRef.current != null) {
        window.clearTimeout(hideTimerRef.current)
        hideTimerRef.current = null
      }
    }
  }, [isLoading, minVisibleMs])

  return visible
}
