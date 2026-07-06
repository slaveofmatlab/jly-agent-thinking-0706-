import { useEffect, useMemo, type ReactNode } from 'react'
import { MobileProcurementModuleShell } from '../procurement/MobileProcurementModuleShell'
import { MobileSalesHistoryPage } from '../sales/MobileSalesHistoryPage'
import { MobileSalesHotelDataPanel } from '../sales/MobileSalesHotelDataPanel'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import {
  buildSalesHotelPanelState,
  SALES_HOTEL_CMD_PREFIX,
} from '../../../../utils/mobileSalesHotelData'
import { isMobileSecondaryViewAllowed, getMobileSecondaryViewTitle } from '../../../../utils/mobileSecondaryViews'

function resolveSalesHotelPanel(
  stored: ReturnType<typeof buildSalesHotelPanelState>,
  orders: Parameters<typeof buildSalesHotelPanelState>[1]
) {
  if (stored?.level === 'hotel') {
    const refreshed = buildSalesHotelPanelState(
      `${SALES_HOTEL_CMD_PREFIX}hotel:${encodeURIComponent(stored.hotelKey)}`,
      orders
    )
    return refreshed ?? stored
  }
  if (stored) return stored
  return buildSalesHotelPanelState(`${SALES_HOTEL_CMD_PREFIX}open`, orders)
}

type MobileSecondaryPanelPageProps = {
  onBack: () => void
  children: ReactNode
  /** 数据面板全宽展示，不用对话气泡包裹 */
  flush?: boolean
  /** 二级页标题（销售/运营在智能履约助手顶栏下展示） */
  title?: string
}

/** 与参考包对话卡片一致：顶部返回 + 可选标题 + 原组件 */
function MobileSecondaryPanelPage({ onBack, children, flush, title }: MobileSecondaryPanelPageProps) {
  return (
    <div className={`mobile-secondary-page${flush ? ' mobile-secondary-page--flush' : ''}`}>
      <header
        className={`mobile-secondary-page__header${
          title ? ' mobile-secondary-page__header--titled' : ''
        }`}
      >
        <button
          type="button"
          className="mobile-workbench-header__back"
          onClick={onBack}
          aria-label="返回"
        >
          ‹
        </button>
        {title ? <h1 className="mobile-secondary-page__title">{title}</h1> : null}
      </header>
      <div className="mobile-secondary-page__body">
        {flush ? (
          children
        ) : (
          <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card mobile-secondary-page__card">
            {children}
          </div>
        )}
      </div>
    </div>
  )
}

/** 二级页：参考包原组件样式 + 从右滑入；返回回到对话 */
export function MobileSecondaryPage() {
  const view = useShortageStore((s) => s.mobileSecondaryView)
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const orders = useShortageStore((s) => s.orders)
  const storedSalesHotelPanel = useShortageStore((s) => s.secondarySalesHotelPanel)
  const returnToMobileAgentChat = useShortageStore((s) => s.returnToMobileAgentChat)
  const loadTodayShortages = useShortageStore((s) => s.loadTodayShortages)

  useEffect(() => {
    if (!view) return
    if (orders.length > 0) return
    void loadTodayShortages()
  }, [view, orders.length, loadTodayShortages])

  const salesHotelPanel = useMemo(
    () => resolveSalesHotelPanel(storedSalesHotelPanel, orders),
    [storedSalesHotelPanel, orders]
  )

  if (!view) return null

  if (!isMobileSecondaryViewAllowed(view, role)) {
    return null
  }

  if (view === 'sales_history' && role === 'sales') {
    return (
      <div className="mobile-secondary-page mobile-secondary-page--full">
        <MobileSalesHistoryPage />
      </div>
    )
  }

  if (view === 'fulfillment_overview' && role === 'procurement') {
    return (
      <div className="mobile-secondary-page mobile-secondary-page--full mobile-secondary-page--procurement-module">
        <MobileProcurementModuleShell
          variant="secondary"
          header={
            <header className="mobile-secondary-page__header mobile-secondary-page__header--procurement-module">
              <button
                type="button"
                className="mobile-workbench-header__back"
                onClick={returnToMobileAgentChat}
                aria-label="返回"
              >
                ‹
              </button>
            </header>
          }
        />
      </div>
    )
  }

  if (view === 'sales_hotel' && role === 'sales') {
    return (
      <MobileSecondaryPanelPage
        title={getMobileSecondaryViewTitle('sales_hotel', role)}
        onBack={returnToMobileAgentChat}
      >
        {salesHotelPanel ? <MobileSalesHotelDataPanel panel={salesHotelPanel} /> : null}
      </MobileSecondaryPanelPage>
    )
  }

  if (view === 'fulfillment_overview' && role === 'ops') {
    return (
      <div className="mobile-secondary-page mobile-secondary-page--full">
        <MobileSalesHistoryPage />
      </div>
    )
  }

  if (view === 'procurement_shortage' || view === 'procurement_oa') {
    if (role !== 'procurement') return null
    return (
      <div className="mobile-secondary-page mobile-secondary-page--full mobile-secondary-page--procurement-module">
        <MobileProcurementModuleShell
          variant="secondary"
          header={
            <header className="mobile-secondary-page__header mobile-secondary-page__header--procurement-module">
              <button
                type="button"
                className="mobile-workbench-header__back"
                onClick={returnToMobileAgentChat}
                aria-label="返回"
              >
                ‹
              </button>
            </header>
          }
        />
      </div>
    )
  }

  return null
}
