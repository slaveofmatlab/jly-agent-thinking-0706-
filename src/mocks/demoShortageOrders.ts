import type { ShortagePO } from '../types/shortage'
import {
  applyBackendLogisticsRouting,
  getOaProgressProcurementGroups,
  isProcurementLineOaSubmitted,
} from '../utils/shortageAggregations'
import { MOCK_SHORTAGE_ORDERS } from './shortageOrders'
import {
  refreshProcurementDemoDeliveryDates,
  refreshSalesHotelDemoDeliveryDates,
} from './refreshProcurementDemoDates'

function cloneOrders(orders: ShortagePO[]): ShortagePO[] {
  return orders.map((po) => ({
    ...po,
    lines: po.lines.map((l) => ({ ...l, recommendedSuppliers: [...l.recommendedSuppliers] })),
  }))
}

/** 与 shortageStore.loadTodayShortages 使用同一套演示数据流水线 */
export function getDemoShortageOrders(): ShortagePO[] {
  return refreshSalesHotelDemoDeliveryDates(
    refreshProcurementDemoDeliveryDates(
      applyBackendLogisticsRouting(cloneOrders(MOCK_SHORTAGE_ORDERS)),
    ),
  )
}

/** OA 进度查询演示数据：仅保留已提交 OA 的 PO 行 */
export function getDemoOaProgressOrders(): ShortagePO[] {
  return getDemoShortageOrders()
    .map((po) => ({
      ...po,
      lines: po.lines.filter(isProcurementLineOaSubmitted),
    }))
    .filter((po) => po.lines.length > 0)
}

/**
 * 合并接口 OA 数据与演示数据：接口有真实记录时优先展示，缺失品项用演示数据补齐，
 * 避免进度查询页只显示少量接口数据。
 */
export function resolveOaProgressOrders(apiOrders: ShortagePO[]): ShortagePO[] {
  const demoOrders = getDemoOaProgressOrders()
  if (apiOrders.length === 0) return cloneOrders(demoOrders)

  const apiSkus = new Set(getOaProgressProcurementGroups(apiOrders).map((group) => group.sku))
  const missingSkus = new Set(
    getOaProgressProcurementGroups(demoOrders)
      .map((group) => group.sku)
      .filter((sku) => !apiSkus.has(sku)),
  )

  if (missingSkus.size === 0) return cloneOrders(apiOrders)

  const supplemental = demoOrders
    .map((po) => ({
      ...po,
      lines: po.lines.filter((line) => missingSkus.has(line.sku)),
    }))
    .filter((po) => po.lines.length > 0)

  return cloneOrders([...apiOrders, ...supplemental])
}
