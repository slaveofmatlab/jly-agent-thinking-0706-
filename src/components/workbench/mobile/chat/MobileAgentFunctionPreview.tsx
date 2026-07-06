import { useEffect, useMemo, useState } from 'react'
import { useDeferredLoading } from '../../../../hooks/useDeferredLoading'
import { getOpsHistory, getSalesHistory } from '@/api'
import { toHistorySearchParams } from '@/api/historyParams'
import { mapOpsHistoryToOrders } from '@/api/mappers/mapOpsHistoryToOrders'
import { mapSalesHistoryToOrders } from '@/api/mappers/mapSalesHistoryToOrders'
import { MOCK_SALES_HISTORY_ORDERS } from '@/mocks/salesHistoryOrders'
import type { HistoryOrderSummary, SalesHotelDataPanelState, WorkbenchRole } from '../../../../types/shortage'
import { isAuthenticated } from '../../../../utils/authStorage'
import {
  filterHistoryOrders,
  getDefaultHistoryFilter,
  loadHistoryOrdersDeduped,
  setSalesHistoryOrdersSource,
  summarizeHistoryOrders,
} from '../../../../utils/salesHistory'
import { MobileHomeCardSkeleton } from './MobileHomeCardSkeleton'
import { MobileHomeCardValue } from './MobileHomeCardValue'
import { MobileHomeCardLoadingBar } from './MobileHomeCardLoadingBar'

type SalesHotelOverviewPreviewProps = {
  panel: Extract<SalesHotelDataPanelState, { level: 'overview' }>
  showHistoryEntry?: boolean
  onOpenHistory?: () => void
  loading?: boolean
}

/** 酒店数据总览：仅展示二级页顶部摘要（今日缺货品 + 待/已处理酒店） */
export function SalesHotelOverviewPreview({
  panel,
  showHistoryEntry = false,
  onOpenHistory,
  loading = false,
}: SalesHotelOverviewPreviewProps) {
  return (
    <>
      <div className="mobile-sales-hotel-panel__header">
        <div className="mobile-sales-hotel-panel__hero" aria-label="今日缺货品">
          <span className="mobile-sales-hotel-panel__hero-label">今日缺货品</span>
          <MobileHomeCardValue
            loading={loading}
            className="mobile-sales-hotel-panel__hero-value"
          >
            {panel.skuCount}
          </MobileHomeCardValue>
        </div>
        {showHistoryEntry && onOpenHistory ? (
          <button
            type="button"
            className={`mobile-sales-hotel-panel__history-entry${
              loading ? ' mobile-sales-hotel-panel__history-entry--disabled' : ''
            }`}
            disabled={loading}
            onClick={(event) => {
              event.stopPropagation()
              onOpenHistory()
            }}
          >
            <span>历史订单查询</span>
            <span aria-hidden>›</span>
          </button>
        ) : null}
      </div>
      <div className="mobile-sales-hotel-panel__filters" aria-label="酒店处理状态">
        <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--pending">
          <MobileHomeCardValue
            loading={loading}
            className="mobile-sales-hotel-panel__stat-value"
          >
            {panel.pendingHotelCount}
          </MobileHomeCardValue>
          <span className="mobile-sales-hotel-panel__stat-label">待处理酒店</span>
          <span className="mobile-sales-hotel-panel__stat-hint">点击查看详情</span>
        </div>
        <div className="mobile-sales-hotel-panel__stat mobile-sales-hotel-panel__stat--processed">
          <MobileHomeCardValue
            loading={loading}
            className="mobile-sales-hotel-panel__stat-value"
          >
            {panel.processedHotelCount}
          </MobileHomeCardValue>
          <span className="mobile-sales-hotel-panel__stat-label">已处理酒店</span>
          <span className="mobile-sales-hotel-panel__stat-hint">点击查看详情</span>
        </div>
      </div>
      {loading ? <MobileHomeCardLoadingBar /> : null}
    </>
  )
}

function SummaryDimensionHeading({ title, tip }: { title: string; tip: string }) {
  const [open, setOpen] = useState(false)

  return (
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
      {open ? <p className="sales-history-summary__tip">{tip}</p> : null}
    </div>
  )
}

function HistorySummaryBlocks({ summary }: { summary: HistoryOrderSummary }) {
  return (
    <>
      <div className="sales-history-summary-block">
        <SummaryDimensionHeading
          title="商品维度"
          tip="所有酒店的所有 PO 的同一个品计 1 个商品；该品下全部 PO 订单行均已签收才算已履约。履约完成率 = 已履约商品数 ÷ 缺货商品数"
        />
        <section className="sales-history-summary" aria-label="商品维度统计">
          <div className="sales-history-summary__item">
            <strong>
              {summary.skuCount}
              <span className="sales-history-summary__unit">个</span>
            </strong>
            <span>缺货商品数</span>
          </div>
          <div className="sales-history-summary__item">
            <strong>
              {summary.skuFulfilledCount}
              <span className="sales-history-summary__unit">个</span>
            </strong>
            <span>已履约商品数</span>
          </div>
          <div className="sales-history-summary__item">
            <strong>{summary.skuFulfillRate}%</strong>
            <span>履约完成率</span>
          </div>
        </section>
      </div>

      <div className="sales-history-summary-block">
        <SummaryDimensionHeading
          title="订单行维度"
          tip="每个酒店、每个 PO 里的每个品计 1 行；该行已签收即为已履约。履约完成率 = 已履约订单行数 ÷ 缺货订单行数"
        />
        <section className="sales-history-summary" aria-label="订单行维度统计">
          <div className="sales-history-summary__item">
            <strong>{summary.lineCount}</strong>
            <span>缺货订单行</span>
          </div>
          <div className="sales-history-summary__item">
            <strong>{summary.lineFulfilledCount}</strong>
            <span>已履约订单行</span>
          </div>
          <div className="sales-history-summary__item">
            <strong>{summary.lineFulfillRate}%</strong>
            <span>履约完成率</span>
          </div>
        </section>
      </div>
    </>
  )
}

function useDefaultHistorySummary(role: WorkbenchRole) {
  const filter = useMemo(() => getDefaultHistoryFilter(), [])
  const [reloadKey, setReloadKey] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    if (role !== 'sales' && role !== 'ops') return

    let cancelled = false
    setIsLoading(true)
    void (async () => {
      try {
        let orders
        if (!isAuthenticated()) {
          orders = MOCK_SALES_HISTORY_ORDERS
        } else {
          const params = toHistorySearchParams({
            beginTime: filter.start,
            endDate: filter.end,
            distributorId: filter.distributorId,
            branchId: filter.branchId,
          })
          const cacheKey = [role, filter.start, filter.end, filter.distributorId ?? '', filter.branchId ?? ''].join(':')
          orders = await loadHistoryOrdersDeduped(cacheKey, async () => {
            if (role === 'ops') {
              return mapOpsHistoryToOrders(await getOpsHistory(params))
            }
            return mapSalesHistoryToOrders(await getSalesHistory(params))
          })
        }
        if (cancelled) return
        setSalesHistoryOrdersSource(orders)
        setReloadKey((key) => key + 1)
      } catch {
        if (cancelled) return
        setSalesHistoryOrdersSource(MOCK_SALES_HISTORY_ORDERS)
        setReloadKey((key) => key + 1)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [role, filter.start, filter.end, filter.distributorId, filter.branchId])

  const summary = useMemo(() => {
    void reloadKey
    const orders = filterHistoryOrders(filter)
    return summarizeHistoryOrders(orders)
  }, [filter, reloadKey])

  return { summary, isLoading }
}

type HistorySummaryPreviewProps = {
  role: WorkbenchRole
}

/** 履约/历史：仅展示二级页顶部 KPI 摘要 */
export function HistorySummaryPreview({ role }: HistorySummaryPreviewProps) {
  const { summary, isLoading } = useDefaultHistorySummary(role)
  const showCardLoading = useDeferredLoading(isLoading, 8000)
  if (showCardLoading) {
    return <MobileHomeCardSkeleton variant="summary-blocks" />
  }
  return <HistorySummaryBlocks summary={summary} />
}
