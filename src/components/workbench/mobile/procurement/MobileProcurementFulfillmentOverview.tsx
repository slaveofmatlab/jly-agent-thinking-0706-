import { useEffect, useMemo, useState } from 'react'
import { getBuyerHistory } from '@/api'
import { toHistorySearchParams } from '@/api/historyParams'
import { mapBuyerHistoryToOrders } from '@/api/mappers/mapBuyerHistoryToOrders'
import { MOCK_SALES_HISTORY_ORDERS } from '@/mocks/salesHistoryOrders'
import { isAuthenticated } from '@/utils/authStorage'
import type {
  HistoryOrderFilter,
  HistorySkuGroup,
  ProcurementFulfillmentDetail,
  ProductCategoryKey,
} from '../../../../types/shortage'
import { formatSkuProductTitle } from '../../../../utils/productDisplay'
import { PRODUCT_CATEGORY_LABEL, PRODUCT_CATEGORY_ORDER } from '../../../../utils/productCategory'
import {
  clampHistoryDateRange,
  filterHistoryOrders,
  getDefaultHistoryFilter,
  HISTORY_MAX_DATE_RANGE_DAYS,
  loadHistoryOrdersDeduped,
  setSalesHistoryOrdersSource,
} from '../../../../utils/salesHistory'
import {
  getProcurementFulfillmentListRate,
  getProcurementFulfillmentListStatus,
  groupProcurementFulfillmentSkus,
  summarizeProcurementFulfillmentDashboard,
} from '../../../../utils/procurementFulfillmentOverview'
import { MobileDateRangePicker } from '../shared/MobileDateRangePicker'
import { MobileProcurementFulfillmentPoDetail } from './MobileProcurementFulfillmentPoDetail'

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
          onClick={() => setOpen((v) => !v)}
        >
          ?
        </button>
        {open ? <p className="sales-history-summary__tip">{tip}</p> : null}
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

function FulfillmentSkuRow({
  group,
  onOpen,
}: {
  group: HistorySkuGroup
  onOpen: (detail: ProcurementFulfillmentDetail) => void
}) {
  const rate = getProcurementFulfillmentListRate(group)
  const status = getProcurementFulfillmentListStatus(group)

  return (
    <li className="procurement-fulfillment-item">
      <button
        type="button"
        className="procurement-fulfillment-item__btn"
        onClick={() =>
          onOpen({
            productName: group.productName,
            spec: group.spec,
            unit: group.unit,
            totalQty: group.totalQty,
            signedQty: group.signedQty,
            poCount: group.poCount,
            pos: group.pos,
            subtitle: `${group.hotelCount} 家酒店`,
            showHotel: true,
          })
        }
      >
        <span className="procurement-fulfillment-item__main">
          <span className="procurement-fulfillment-item__name">
            {formatSkuProductTitle(group.productName, group.spec)}
          </span>
          <span className="procurement-fulfillment-item__meta">
            {group.sku} · 共缺 {group.totalQty}
            {group.unit} · {group.poCount} 单 · {group.hotelCount} 仓
          </span>
        </span>
        <span className="procurement-fulfillment-item__right">
          <span className="procurement-fulfillment-item__rate">{rate}%</span>
          <span
            className={`procurement-fulfillment-item__badge procurement-fulfillment-item__badge--${status.tone}`}
          >
            {status.label}
          </span>
          <span className="procurement-fulfillment-item__chevron" aria-hidden>
            ›
          </span>
        </span>
      </button>
    </li>
  )
}

type MobileProcurementFulfillmentOverviewProps = {
  embedded?: boolean
  fulfillmentDetail?: ProcurementFulfillmentDetail | null
  onFulfillmentDetailChange?: (detail: ProcurementFulfillmentDetail | null) => void
  onFulfillmentItemClick?: (detail: ProcurementFulfillmentDetail) => void
}

export function MobileProcurementFulfillmentOverview({
  embedded = false,
  fulfillmentDetail = null,
  onFulfillmentDetailChange,
  onFulfillmentItemClick,
}: MobileProcurementFulfillmentOverviewProps) {
  const [filter, setFilter] = useState<HistoryOrderFilter>(getDefaultHistoryFilter)
  const [dateOpen, setDateOpen] = useState(false)
  const [activeDetailLocal, setActiveDetailLocal] = useState<ProcurementFulfillmentDetail | null>(null)
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyReloadKey, setHistoryReloadKey] = useState(0)

  const activeDetail = onFulfillmentDetailChange ? fulfillmentDetail : activeDetailLocal
  const setActiveDetail = onFulfillmentDetailChange ?? setActiveDetailLocal

  useEffect(() => {
    if (!onFulfillmentDetailChange) {
      setActiveDetailLocal(null)
    }
    setFilter(getDefaultHistoryFilter())
    setDateOpen(false)
  }, [onFulfillmentDetailChange])

  useEffect(() => {
    let cancelled = false
    setHistoryLoading(true)
    setHistoryError(null)

    const cacheKey = ['procurement-fulfillment', filter.start, filter.end].join(':')

    void (async () => {
      try {
        let orders
        if (!isAuthenticated()) {
          orders = MOCK_SALES_HISTORY_ORDERS
        } else {
          orders = await loadHistoryOrdersDeduped(cacheKey, async () => {
            const params = toHistorySearchParams({
              beginTime: filter.start,
              endDate: filter.end,
            })
            return mapBuyerHistoryToOrders(await getBuyerHistory(params))
          })
        }
        if (cancelled) return
        setSalesHistoryOrdersSource(orders)
        setHistoryReloadKey((key) => key + 1)
      } catch {
        if (cancelled) return
        setSalesHistoryOrdersSource(MOCK_SALES_HISTORY_ORDERS)
        setHistoryReloadKey((key) => key + 1)
        setHistoryError(null)
      } finally {
        if (!cancelled) setHistoryLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [filter.start, filter.end])

  const orders = useMemo(
    () => filterHistoryOrders(filter),
    [filter, historyReloadKey],
  )
  const dashboard = useMemo(() => summarizeProcurementFulfillmentDashboard(orders), [orders])
  const skuGroups = useMemo(() => groupProcurementFulfillmentSkus(orders), [orders])

  const patch = (next: Partial<HistoryOrderFilter>) => setFilter((prev) => ({ ...prev, ...next }))

  const hasDateFilter = Boolean(filter.start || filter.end)
  const dateChipLabel = hasDateFilter
    ? `${filter.start ? filter.start.slice(5) : '起始'} ~ ${filter.end ? filter.end.slice(5) : '至今'}`
    : '收货日期'

  const handleOpenSkuDetail = (detail: ProcurementFulfillmentDetail) => {
    if (embedded) {
      onFulfillmentItemClick?.(detail)
      return
    }
    setActiveDetail(detail)
  }

  if (activeDetail) {
    return (
      <MobileProcurementFulfillmentPoDetail
        detail={activeDetail}
        onBack={() => setActiveDetail(null)}
        fullPage={!embedded}
      />
    )
  }

  return (
    <div
      className={`procurement-fulfillment-overview${
        embedded ? ' procurement-fulfillment-overview--embedded' : ''
      }`}
    >
      {historyError ? (
        <p className="sales-history-summary__tip" role="status">
          {historyError}
        </p>
      ) : null}

      <section className="sales-history-filters procurement-fulfillment-overview__filters" aria-label="筛选条件">
        <div className="sales-history-filters__row sales-history-filters__row--procurement">
          <select
            className="sales-history-city-select"
            value={filter.category ?? ''}
            onChange={(e) =>
              patch({ category: (e.target.value || null) as ProductCategoryKey | null })
            }
            aria-label="品类"
          >
            <option value="">全部</option>
            {PRODUCT_CATEGORY_ORDER.map((key) => (
              <option key={key} value={key}>
                {PRODUCT_CATEGORY_LABEL[key]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`sales-history-chip sales-history-chip--date${
              hasDateFilter || dateOpen ? ' sales-history-chip--active' : ''
            }`}
            onClick={() => setDateOpen((v) => !v)}
            aria-expanded={dateOpen}
          >
            <span aria-hidden>📅</span>
            {dateChipLabel}
          </button>
        </div>
      </section>

      <SummarySection
        title="履约总览"
        tip="按商品统计：该品关联 PO 全部签收视为及时到货，否则计入迟到或未到货。"
        items={[
          {
            value: `${dashboard.arrival.onTime}个`,
            label: '及时到货数',
          },
          {
            value: `${dashboard.arrival.late}个`,
            label: '迟到到货数',
          },
          {
            value: `${dashboard.arrival.rate}%`,
            label: '及时到货率',
          },
        ]}
      />

      <SummarySection
        title="订单时效"
        tip="按订单行统计：该行已签收视为及时，未签收计入迟到或未履约。"
        items={[
          {
            value: String(dashboard.orderTimeliness.onTime),
            label: '及时订单数',
          },
          {
            value: String(dashboard.orderTimeliness.late),
            label: '迟到订单数',
          },
          {
            value: `${dashboard.orderTimeliness.rate}%`,
            label: '订单及时率',
          },
        ]}
      />

      {historyLoading ? (
        <p className="sales-history-empty" role="status">
          履约数据加载中…
        </p>
      ) : skuGroups.length === 0 ? (
        <p className="sales-history-empty">该筛选条件下暂无缺货品。</p>
      ) : (
        <ul className="procurement-fulfillment-list">
          {skuGroups.map((group) => (
            <FulfillmentSkuRow key={group.sku} group={group} onOpen={handleOpenSkuDetail} />
          ))}
        </ul>
      )}

      {dateOpen ? (
        <MobileDateRangePicker
          start={filter.start}
          end={filter.end}
          maxRangeDays={HISTORY_MAX_DATE_RANGE_DAYS}
          title="选择收货日期"
          onClose={() => setDateOpen(false)}
          onConfirm={(start, end) => {
            const { start: nextStart, end: nextEnd } = clampHistoryDateRange(start, end)
            patch({ start: nextStart, end: nextEnd })
            setDateOpen(false)
          }}
        />
      ) : null}
    </div>
  )
}
