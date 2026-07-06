import type { ReactNode } from 'react'

type MobileHomeCardValueProps = {
  loading: boolean
  className?: string
  children: ReactNode
}

/** 首页卡片数字位：loading 时显示 --，用底部计时器替代骨架屏 */
export function MobileHomeCardValue({
  loading,
  className = '',
  children,
}: MobileHomeCardValueProps) {
  return (
    <span
      className={`mobile-home-card-value${loading ? ' mobile-home-card-value--loading' : ''}${
        className ? ` ${className}` : ''
      }`}
      aria-busy={loading}
    >
      {loading ? '\u00a0' : children}
    </span>
  )
}
