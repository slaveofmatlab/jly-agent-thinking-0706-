import { useEffect, useState } from 'react'
import { MobileHomeCardLoadingBar } from './MobileHomeCardLoadingBar'

type MobileHomeCardSkeletonProps = {
  variant?: 'kpi-hero' | 'summary-blocks' | 'procurement-shortage' | 'sales-hotel'
}

/**
 * 渐进展示阶段：
 *   0 — 仅框可见（2s）
 *   1 — 标签/标题淡入（2s+）
 *   2 — 占位数据淡入（3s+）
 * 计时器始终渲染，从第 0 秒开始计时
 */
function useProgressiveReveal() {
  const [phase, setPhase] = useState(0)

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 2000)
    const t2 = setTimeout(() => setPhase(2), 3000)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [])

  return phase
}

function labelClass(base: string, visible: boolean) {
  return `${base}${visible ? ' mod-fade-in--visible' : ' mod-fade-in'}`
}

/** 首页功能卡片：数据加载时 框→文字→数据→计时器 渐进 */
export function MobileHomeCardSkeleton({ variant = 'kpi-hero' }: MobileHomeCardSkeletonProps) {
  const reveal = useProgressiveReveal()
  const labelsVisible = reveal >= 1
  const dataVisible = reveal >= 2

  if (variant === 'summary-blocks') {
    return (
      <div
        className="mobile-agent-function-card mobile-home-card-skeleton mobile-home-card-skeleton--summary"
        aria-busy="true"
        aria-label="数据加载中"
      >
        <div className="mobile-home-card-skeleton__block">
          <p className={labelClass('mobile-home-card-skeleton__heading', labelsVisible)}>履约总览</p>
          <MobileHomeCardLoadingBar />
        </div>
      </div>
    )
  }

  if (variant === 'procurement-shortage') {
    return (
      <div
        className="mobile-agent-function-card mobile-procurement-shortage-panel mobile-home-card-skeleton mobile-home-card-skeleton--embedded"
        aria-busy="true"
        aria-label="数据加载中"
      >
        <div className="mobile-sales-hotel-panel__header">
          <div className="mobile-sales-hotel-panel__hero">
            <span className={labelClass('mobile-sales-hotel-panel__hero-label', labelsVisible)}>待处理品项</span>
            <span className={labelClass('mobile-sales-hotel-panel__hero-value mobile-home-card-skeleton__dash', dataVisible)}>--</span>
          </div>
        </div>
        <div className="mobile-sales-hotel-panel__filters">
          <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--pending">
            <span className={labelClass('mobile-sales-hotel-panel__stat-value mobile-home-card-skeleton__dash', dataVisible)}>--</span>
            <span className={labelClass('mobile-sales-hotel-panel__stat-label', labelsVisible)}>品待处理</span>
          </div>
          <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--processed">
            <span className={labelClass('mobile-sales-hotel-panel__stat-value mobile-home-card-skeleton__dash', dataVisible)}>--</span>
            <span className={labelClass('mobile-sales-hotel-panel__stat-label', labelsVisible)}>已提交</span>
          </div>
        </div>
        <MobileHomeCardLoadingBar />
      </div>
    )
  }

  if (variant === 'sales-hotel') {
    return (
      <div
        className="mobile-agent-function-card mobile-sales-hotel-panel mobile-home-card-skeleton mobile-home-card-skeleton--embedded mobile-home-card-skeleton--sales"
        aria-busy="true"
        aria-label="数据加载中"
      >
        <div className="mobile-sales-hotel-panel__header">
          <div className="mobile-sales-hotel-panel__hero">
            <span className={labelClass('mobile-sales-hotel-panel__hero-label', labelsVisible)}>今日缺货品</span>
            <span className={labelClass('mobile-sales-hotel-panel__hero-value mobile-home-card-skeleton__dash', dataVisible)}>--</span>
          </div>
        </div>
        <div className="mobile-sales-hotel-panel__filters">
          <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--pending">
            <span className={labelClass('mobile-sales-hotel-panel__stat-value mobile-home-card-skeleton__dash', dataVisible)}>--</span>
            <span className={labelClass('mobile-sales-hotel-panel__stat-label', labelsVisible)}>待处理酒店</span>
          </div>
          <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--processed">
            <span className={labelClass('mobile-sales-hotel-panel__stat-value mobile-home-card-skeleton__dash', dataVisible)}>--</span>
            <span className={labelClass('mobile-sales-hotel-panel__stat-label', labelsVisible)}>已处理酒店</span>
          </div>
        </div>
        <MobileHomeCardLoadingBar />
      </div>
    )
  }

  return (
    <div
      className="mobile-agent-function-card mobile-home-card-skeleton"
      aria-busy="true"
      aria-label="数据加载中"
    >
      <div className="mobile-home-card-skeleton__hero">
        <p className={labelClass('mobile-home-card-skeleton__heading', labelsVisible)}>数据汇总</p>
      </div>
      <MobileHomeCardLoadingBar />
    </div>
  )
}
