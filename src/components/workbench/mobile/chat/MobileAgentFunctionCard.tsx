import type {
  FulfillmentDataPanelState,
  MobileSecondaryView,
  SalesHotelDataPanelState,
} from '../../../../types/shortage'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import {
  getMobileSecondaryMenuIcon,
  isMobileSecondaryViewAllowed,
} from '../../../../utils/mobileSecondaryViews'

type MobileAgentFunctionCardProps = {
  title: string
  description: string
  view: MobileSecondaryView
  fulfillmentPanel?: FulfillmentDataPanelState
  salesHotelPanel?: SalesHotelDataPanelState
}

export function MobileAgentFunctionCard({
  title,
  description,
  view,
  fulfillmentPanel,
  salesHotelPanel,
}: MobileAgentFunctionCardProps) {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const openMobileSecondaryView = useShortageStore((s) => s.openMobileSecondaryView)
  const setSecondaryFulfillmentPanel = useShortageStore((s) => s.setSecondaryFulfillmentPanel)
  const setSecondarySalesHotelPanel = useShortageStore((s) => s.setSecondarySalesHotelPanel)
  const setToast = useShortageStore((s) => s.setToast)

  const handleClick = () => {
    if (!isMobileSecondaryViewAllowed(view, role)) {
      setToast('该功能仅可在对应角色端使用')
      return
    }

    openMobileSecondaryView(view, { role })

    if (role === 'ops' && view === 'fulfillment_overview' && fulfillmentPanel) {
      setSecondaryFulfillmentPanel(fulfillmentPanel)
    }
    if (role === 'sales' && view === 'sales_hotel' && salesHotelPanel) {
      setSecondarySalesHotelPanel(salesHotelPanel)
    }
  }

  return (
    <button type="button" className="mobile-agent-secondary-panel" onClick={handleClick}>
      <span className="mobile-agent-secondary-panel__icon" aria-hidden>
        {getMobileSecondaryMenuIcon(view)}
      </span>
      <span className="mobile-agent-secondary-panel__body">
        <span className="mobile-agent-secondary-panel__title">{title}</span>
        <span className="mobile-agent-secondary-panel__desc">{description}</span>
      </span>
      <span className="mobile-agent-secondary-panel__chevron" aria-hidden>
        ›
      </span>
    </button>
  )
}
