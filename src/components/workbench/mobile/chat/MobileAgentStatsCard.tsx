import type { MobileSecondaryView, SalesHotelDataPanelState } from '../../../../types/shortage'
import { useMemo } from 'react'
import { useDeferredLoading } from '../../../../hooks/useDeferredLoading'
import { useHomeCardLoading } from '../../../../hooks/useHomeCardLoading'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import {
  buildSalesHotelPanelState,
  buildRoleHomeOverviewPanel,
  SALES_HOTEL_CMD_PREFIX,
} from '../../../../utils/mobileSalesHotelData'
import { isMobileSecondaryViewAllowed } from '../../../../utils/mobileSecondaryViews'
import {
  HistorySummaryPreview,
  SalesHotelOverviewPreview,
} from './MobileAgentFunctionPreview'
import { MobileRoleHomeOverviewCard } from './MobileRoleHomeOverviewCard'
import { MobileProcurementShortageHomeCard } from './MobileProcurementShortageHomeCard'
import { MobileProcurementFulfillmentHomeCard } from './MobileProcurementFulfillmentHomeCard'
import { MobileProcurementModulePreviewCard } from './MobileProcurementModulePreviewCards'

type MobileAgentStatsCardProps = {
  view: MobileSecondaryView
  salesHotelPanel?: SalesHotelDataPanelState
}

/** 对话内功能卡片：仅展示二级页顶部摘要，点击进入完整二级页 */
export function MobileAgentStatsCard({ view, salesHotelPanel }: MobileAgentStatsCardProps) {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const orders = useShortageStore((s) => s.orders)
  const showCardLoading = useHomeCardLoading(role)
  const openMobileSecondaryView = useShortageStore((s) => s.openMobileSecondaryView)
  const openSalesHistory = useShortageStore((s) => s.openSalesHistory)
  const setSecondarySalesHotelPanel = useShortageStore((s) => s.setSecondarySalesHotelPanel)
  const setToast = useShortageStore((s) => s.setToast)

  const liveSalesHotelPanel = useMemo(() => {
    if (view !== 'sales_hotel') return null
    if (salesHotelPanel?.level === 'overview') return salesHotelPanel
    const built = salesHotelPanel ?? buildSalesHotelPanelState(`${SALES_HOTEL_CMD_PREFIX}open`, orders)
    return built?.level === 'overview' ? built : null
  }, [view, salesHotelPanel, orders])

  const handleOpenSecondary = () => {
    if (!isMobileSecondaryViewAllowed(view, role)) {
      setToast('该功能仅可在对应角色端使用')
      return
    }

    openMobileSecondaryView(view, { role })

    if (role === 'sales' && view === 'sales_hotel' && liveSalesHotelPanel) {
      setSecondarySalesHotelPanel(liveSalesHotelPanel)
    }
  }

  const handleOpenHistory = () => {
    if (role !== 'sales') {
      setToast('该功能仅可在销售端使用')
      return
    }
    openSalesHistory()
  }

  if (view === 'procurement_shortage' && role === 'procurement') {
    return <MobileProcurementShortageHomeCard />
  }

  if (view === 'procurement_oa' && role === 'procurement') {
    return <MobileProcurementModulePreviewCard view="procurement_oa" />
  }

  if (view === 'fulfillment_overview' && role === 'procurement') {
    return <MobileProcurementFulfillmentHomeCard />
  }

  if (view === 'sales_hotel' && role === 'sales') {
    if (!liveSalesHotelPanel && !showCardLoading) {
      return null
    }
    const panel =
      liveSalesHotelPanel ?? buildRoleHomeOverviewPanel(useShortageStore.getState().orders, 'sales')
    return (
      <div
        className={`mobile-agent-function-card mobile-sales-hotel-panel${
          showCardLoading ? ' mobile-agent-function-card--data-loading' : ''
        }`}
        role="button"
        tabIndex={showCardLoading ? -1 : 0}
        aria-busy={showCardLoading}
        onClick={(event) => {
          if (showCardLoading) return
          handleOpenSecondary()
        }}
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
    )
  }

  if (view === 'sales_history' && role === 'sales') {
    return (
      <div
        className="mobile-agent-function-card mobile-agent-function-card--history"
        role="button"
        tabIndex={0}
        onClick={handleOpenSecondary}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            handleOpenSecondary()
          }
        }}
      >
        <HistorySummaryPreview role={role} />
      </div>
    )
  }

  if (view === 'fulfillment_overview' && role === 'ops') {
    return (
      <div
        className="mobile-agent-function-card mobile-agent-function-card--history"
        role="button"
        tabIndex={0}
        onClick={handleOpenSecondary}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            handleOpenSecondary()
          }
        }}
      >
        <HistorySummaryPreview role={role} />
      </div>
    )
  }

  return null
}

export function MobileOpeningHomePanel({
  role,
  variant = 'opening',
}: {
  role: 'ops' | 'sales' | 'procurement'
  variant?: 'opening' | 'default'
}) {
  if (role === 'ops') {
    return <MobileAgentStatsCard view="fulfillment_overview" />
  }
  if (role === 'procurement') {
    return <MobileProcurementShortageHomeCard />
  }
  return <MobileRoleHomeOverviewCard role="sales" />
}
