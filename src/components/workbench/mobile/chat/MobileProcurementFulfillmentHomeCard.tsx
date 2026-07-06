import { useState } from 'react'
import { useDeferredLoading } from '../../../../hooks/useDeferredLoading'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import { isMobileSecondaryViewAllowed } from '../../../../utils/mobileSecondaryViews'
import { useProcurementFulfillmentPreviewData } from './useProcurementFulfillmentPreviewData'
import { MobileHomeCardSkeleton } from './MobileHomeCardSkeleton'

function SummarySection({
  title,
  tip,
  items,
}: {
  title: string
  tip: string
  items: { value: string; label: string }[]
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="sales-history-summary-block">
      <div className="sales-history-summary__heading-wrap">
        <p className="sales-history-summary__heading">{title}</p>
        <button
          type="button"
          className="sales-history-summary__help"
          aria-label={`${title}说明`}
          aria-expanded={open}
          onClick={(event) => {
            event.stopPropagation()
            setOpen((value) => !value)
          }}
        >
          ?
        </button>
        {open ? (
          <p
            className="sales-history-summary__tip"
            onClick={(event) => event.stopPropagation()}
          >
            {tip}
          </p>
        ) : null}
      </div>
      <section className="sales-history-summary" aria-label={title}>
        {items.map((item) => (
          <div key={item.label} className="sales-history-summary__item">
            <strong>{item.value}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </section>
    </div>
  )
}

/** 采购端对话/快捷入口：履约总览 KPI 预览，点击进入完整履约总览二级页 */
export function MobileProcurementFulfillmentHomeCard() {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const setProcurementModule = useShortageStore((s) => s.setProcurementModule)
  const setToast = useShortageStore((s) => s.setToast)
  const { snapshot, isLoading } = useProcurementFulfillmentPreviewData()
  const showCardLoading = useDeferredLoading(isLoading, 8000)
  const dashboard = snapshot.dashboard

  const handleOpen = () => {
    if (!isMobileSecondaryViewAllowed('fulfillment_overview', role)) {
      setToast('该功能仅可在采购端使用')
      return
    }
    setProcurementModule('fulfillment', { expand: true, openSecondary: true })
  }

  if (showCardLoading) {
    return <MobileHomeCardSkeleton variant="summary-blocks" />
  }

  if (!dashboard) {
    return (
      <p className="mobile-procurement-fulfillment-panel__empty">{snapshot.emptyText}</p>
    )
  }

  return (
    <div
      className="mobile-agent-function-card mobile-procurement-fulfillment-panel"
      role="button"
      tabIndex={0}
      onClick={handleOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          handleOpen()
        }
      }}
    >
      <div className="mobile-procurement-preview-card__fulfillment">
        <SummarySection
          title="履约总览"
          tip="按商品统计：该品关联 PO 全部签收视为及时到货，否则计入迟到或未到货。"
          items={[
            { value: `${dashboard.arrival.onTime}个`, label: '及时到货数' },
            { value: `${dashboard.arrival.late}个`, label: '迟到到货数' },
            { value: `${dashboard.arrival.rate}%`, label: '及时到货率' },
          ]}
        />
        <SummarySection
          title="订单时效"
          tip="按订单行统计：该行已签收视为及时，未签收计入迟到或未履约。"
          items={[
            { value: String(dashboard.orderTimeliness.onTime), label: '及时订单数' },
            { value: String(dashboard.orderTimeliness.late), label: '迟到订单数' },
            { value: `${dashboard.orderTimeliness.rate}%`, label: '订单及时率' },
          ]}
        />
      </div>
    </div>
  )
}
