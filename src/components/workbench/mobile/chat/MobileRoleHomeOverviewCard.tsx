import { useMemo } from 'react'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useHomeCardLoading } from '../../../../hooks/useHomeCardLoading'
import { useShortageStore } from '../../../../store/shortageStore'
import {
  buildRoleHomeOverviewPanel,
} from '../../../../utils/mobileSalesHotelData'
import { isMobileSecondaryViewAllowed } from '../../../../utils/mobileSecondaryViews'
import { SalesHotelOverviewPreview } from './MobileAgentFunctionPreview'

type MobileRoleHomeOverviewCardProps = {
  role: 'sales'
}

/** 运营/销售开场与对话内：今日缺货汇总面板，点击进入对应二级页 */
export function MobileRoleHomeOverviewCard({ role }: MobileRoleHomeOverviewCardProps) {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const activeRole = routeRole ?? storeRole
  const orders = useShortageStore((s) => s.orders)
  const showCardLoading = useHomeCardLoading(activeRole)
  const openMobileSecondaryView = useShortageStore((s) => s.openMobileSecondaryView)
  const openSalesHistory = useShortageStore((s) => s.openSalesHistory)
  const setSecondarySalesHotelPanel = useShortageStore((s) => s.setSecondarySalesHotelPanel)
  const setToast = useShortageStore((s) => s.setToast)

  const panel = useMemo(() => buildRoleHomeOverviewPanel(orders, role), [orders, role])

  const targetView = 'sales_hotel' as const

  const handleOpenSecondary = () => {
    if (showCardLoading) return
    if (!isMobileSecondaryViewAllowed(targetView, activeRole)) {
      setToast('该功能仅可在对应角色端使用')
      return
    }

    openMobileSecondaryView(targetView, { role: activeRole })

    if (role === 'sales') {
      setSecondarySalesHotelPanel(panel)
    }
  }

  const handleOpenHistory = () => {
    if (showCardLoading) return
    if (activeRole !== 'sales') {
      setToast('该功能仅可在销售端使用')
      return
    }
    openSalesHistory()
  }

  return (
    <div className="mobile-role-home-overview">
      <div
        className={`mobile-agent-function-card mobile-sales-hotel-panel${
          showCardLoading ? ' mobile-agent-function-card--data-loading' : ''
        }`}
        role="button"
        tabIndex={showCardLoading ? -1 : 0}
        aria-busy={showCardLoading}
        onClick={handleOpenSecondary}
        onKeyDown={(event) => {
          if (showCardLoading) return
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            handleOpenSecondary()
          }
        }}
      >
        <SalesHotelOverviewPreview
          panel={panel}
          showHistoryEntry
          onOpenHistory={handleOpenHistory}
          loading={showCardLoading}
        />
      </div>
    </div>
  )
}
