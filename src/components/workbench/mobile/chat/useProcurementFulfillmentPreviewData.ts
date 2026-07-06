import { useEffect, useMemo, useState } from 'react'
import { getBuyerHistory } from '@/api'
import { toHistorySearchParams } from '@/api/historyParams'
import { mapBuyerHistoryToOrders } from '@/api/mappers/mapBuyerHistoryToOrders'
import { MOCK_SALES_HISTORY_ORDERS } from '@/mocks/salesHistoryOrders'
import { isAuthenticated } from '@/utils/authStorage'
import { buildProcurementFulfillmentCardSnapshot } from '../../../../utils/mobileProcurementModuleCards'
import {
  filterHistoryOrders,
  getDefaultHistoryFilter,
  loadHistoryOrdersDeduped,
  setSalesHistoryOrdersSource,
} from '../../../../utils/salesHistory'
import {
  groupProcurementFulfillmentSkus,
  summarizeProcurementFulfillmentDashboard,
} from '../../../../utils/procurementFulfillmentOverview'

/** 采购端履约总览预览卡：加载默认日期范围内的 KPI 数据 */
export function useProcurementFulfillmentPreviewData() {
  const filter = useMemo(() => getDefaultHistoryFilter(), [])
  const [reloadKey, setReloadKey] = useState(0)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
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
          })
          const cacheKey = ['procurement-preview-fulfillment', filter.start, filter.end].join(':')
          orders = await loadHistoryOrdersDeduped(cacheKey, async () =>
            mapBuyerHistoryToOrders(await getBuyerHistory(params)),
          )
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
  }, [filter.start, filter.end])

  const snapshot = useMemo(() => {
    void reloadKey
    const orders = filterHistoryOrders(filter)
    const dashboard = summarizeProcurementFulfillmentDashboard(orders)
    const skuCount = groupProcurementFulfillmentSkus(orders).length
    return buildProcurementFulfillmentCardSnapshot(dashboard, skuCount)
  }, [filter, reloadKey])

  return { snapshot, isLoading }
}
