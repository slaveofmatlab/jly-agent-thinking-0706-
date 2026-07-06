/** 鉴权引导中的加载占位（仅加载动画，无文案） */
export function AuthLoading() {
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
      role="status"
      aria-busy="true"
    >
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden>
        <circle cx="16" cy="16" r="14" fill="none" stroke="var(--color-cloud-canvas, #eee)" strokeWidth="3" />
        <path
          d="M16 2 A14 14 0 0 1 30 16"
          fill="none"
          stroke="var(--color-brand, #ff4d00)"
          strokeWidth="3"
          strokeLinecap="round"
        >
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 16 16"
            to="360 16 16"
            dur="0.8s"
            repeatCount="indefinite"
          />
        </path>
      </svg>
    </div>
  )
}
