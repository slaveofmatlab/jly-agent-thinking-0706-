import { useEffect, useRef, useState } from 'react'

type LoadingPhase = 'spinner' | 'text'

/** 卡片底部数据加载计时提示：计时器始终可见，文字 1s 后淡入 */
export function MobileHomeCardLoadingBar() {
  const [seconds, setSeconds] = useState(0)
  const [phase, setPhase] = useState<LoadingPhase>('spinner')
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const phaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    // 1s 后显示文字
    phaseTimer.current = setTimeout(() => setPhase('text'), 1000)

    timerRef.current = setInterval(() => {
      setSeconds((s) => s + 1)
    }, 1000)

    return () => {
      if (timerRef.current != null) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
      if (phaseTimer.current != null) {
        clearTimeout(phaseTimer.current)
        phaseTimer.current = null
      }
    }
  }, [])

  return (
    <div
      className={`mobile-home-card-loading-bar${
        phase === 'text' ? ' mobile-home-card-loading-bar--text-visible' : ''
      }`}
      role="status"
      aria-live="polite"
    >
      <span className="mobile-home-card-loading-bar__spinner" aria-hidden />
      <span className="mobile-home-card-loading-bar__timer">
        已等待 {seconds} 秒
      </span>
      {phase === 'text' ? (
        <span className="mobile-home-card-loading-bar__text">
          数据正在汇总中，请耐心等待
        </span>
      ) : null}
    </div>
  )
}
