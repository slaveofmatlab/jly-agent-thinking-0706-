import { useMemo } from 'react'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useHomeCardLoading } from '../../../../hooks/useHomeCardLoading'
import { useShortageStore } from '../../../../store/shortageStore'
import { getMobileHomeKpis } from '../../../../utils/mobileAgentSummary'
import { buildProcurementShortageCardSnapshot } from '../../../../utils/mobileProcurementModuleCards'
import { isMobileSecondaryViewAllowed } from '../../../../utils/mobileSecondaryViews'
import { MobileHomeCardValue } from './MobileHomeCardValue'
import { MobileHomeCardLoadingBar } from './MobileHomeCardLoadingBar'

/** 采购端开场/对话：缺货采购处理卡片（与运营/销售端同一套卡片样式） */
export function MobileProcurementShortageHomeCard() {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const orders = useShortageStore((s) => s.orders)
  const showCardLoading = useHomeCardLoading(role)
  const setProcurementModule = useShortageStore((s) => s.setProcurementModule)
  const setToast = useShortageStore((s) => s.setToast)

  const snapshot = useMemo(() => buildProcurementShortageCardSnapshot(orders), [orders])
  const submittedCount = useMemo(
    () => getMobileHomeKpis(orders, 'procurement').procurementSubmittedCount,
    [orders],
  )

  const handleOpen = () => {
    if (showCardLoading) return
    if (!isMobileSecondaryViewAllowed('procurement_shortage', role)) {
      setToast('该功能仅可在采购端使用')
      return
    }
    setProcurementModule('shortage', { expand: true, openSecondary: true })
  }

  return (
    <div
      className={`mobile-agent-function-card mobile-procurement-shortage-panel${
        showCardLoading ? ' mobile-agent-function-card--data-loading' : ''
      }`}
      role="button"
      tabIndex={showCardLoading ? -1 : 0}
      aria-busy={showCardLoading}
      onClick={handleOpen}
      onKeyDown={(event) => {
        if (showCardLoading) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          handleOpen()
        }
      }}
    >
      <div className="mobile-sales-hotel-panel__header">
        <div className="mobile-sales-hotel-panel__hero" aria-label="待处理品项">
          <span className="mobile-sales-hotel-panel__hero-label">待处理品项</span>
          <MobileHomeCardValue
            loading={showCardLoading}
            className="mobile-sales-hotel-panel__hero-value"
          >
            {snapshot.pendingSkuCount}
          </MobileHomeCardValue>
        </div>
      </div>
      <div className="mobile-sales-hotel-panel__filters" aria-label="缺货处理状态">
        <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--pending">
          <MobileHomeCardValue
            loading={showCardLoading}
            className="mobile-sales-hotel-panel__stat-value"
          >
            {snapshot.pendingSkuCount}
          </MobileHomeCardValue>
          <span className="mobile-sales-hotel-panel__stat-label">品待处理</span>
          <span className="mobile-sales-hotel-panel__stat-hint">点击查看详情</span>
        </div>
        <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--processed">
          <MobileHomeCardValue
            loading={showCardLoading}
            className="mobile-sales-hotel-panel__stat-value"
          >
            {submittedCount}
          </MobileHomeCardValue>
          <span className="mobile-sales-hotel-panel__stat-label">已提交</span>
          <span className="mobile-sales-hotel-panel__stat-hint">点击查看详情</span>
        </div>
      </div>
      {showCardLoading ? <MobileHomeCardLoadingBar /> : null}
    </div>
  )
}
