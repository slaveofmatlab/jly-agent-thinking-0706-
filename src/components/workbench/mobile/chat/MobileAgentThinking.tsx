import { useEffect, useState, useRef } from 'react'

/** 正计时器：从 0 开始往上数，格式 MM:SS */
function useStopwatch() {
  const [elapsed, setElapsed] = useState(0)
  const startRef = useRef(Date.now())
  const rafRef = useRef<number>(0)

  useEffect(() => {
    startRef.current = Date.now()
    let lastTick = startRef.current

    function tick() {
      const now = Date.now()
      // 每秒更新一次
      if (now - lastTick >= 1000) {
        setElapsed(Math.floor((now - startRef.current) / 1000))
        lastTick = now - ((now - startRef.current) % 1000)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)

    return () => cancelAnimationFrame(rafRef.current)
  }, [])

  const mins = Math.floor(elapsed / 60)
  const secs = elapsed % 60
  const display = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  return { elapsed, display }
}

export function MobileAgentThinking() {
  const { display } = useStopwatch()

  return (
    <div className="mobile-agent-thinking">
      <div className="mobile-agent-thinking__bubble">
        <div className="mobile-agent-thinking__dots">
          <span className="mobile-agent-thinking__dot" />
          <span className="mobile-agent-thinking__dot" />
          <span className="mobile-agent-thinking__dot" />
        </div>
        <p className="mobile-agent-thinking__text">
          AI 正在努力处理中，预计需要 30-50s，请耐心等待
        </p>
        <div className="mobile-agent-thinking__timer">
          <svg
            className="mobile-agent-thinking__timer-icon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 6v6l4 2" />
          </svg>
          <span className="mobile-agent-thinking__timer-text">{display}</span>
        </div>
      </div>
    </div>
  )
}
