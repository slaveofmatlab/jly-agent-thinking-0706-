import type { ShortagePO } from '../types/shortage'
import {
  getOaProgressProcurementGroups,
  getPendingProcurementGroups,
  getProcurementSkuOaBucket,
  getSupplierProcurementBatches,
  isProcurementSkuAwaitingForm,
  sortProcurementSkuGroups,
} from './shortageAggregations'
import type { ProcurementFulfillmentDashboard } from './procurementFulfillmentOverview'

export type ProcurementShortageCardSnapshot = {
  kind: 'shortage'
  hasData: boolean
  pendingSkuCount: number
  pendingBatchCount: number
  emptyText: string
}

export type ProcurementOaCardSnapshot = {
  kind: 'progress'
  hasData: boolean
  total: number
  completed: number
  inProgress: number
  emptyText: string
}

export type ProcurementFulfillmentCardSnapshot = {
  kind: 'fulfillment'
  hasData: boolean
  dashboard: ProcurementFulfillmentDashboard | null
  emptyText: string
}

export function buildProcurementShortageCardSnapshot(
  orders: ShortagePO[],
): ProcurementShortageCardSnapshot {
  const groups = sortProcurementSkuGroups(getPendingProcurementGroups(orders), orders, 'delivery')
  const pendingSkuCount = groups.filter((group) => isProcurementSkuAwaitingForm(group, orders)).length
  const pendingBatchCount = getSupplierProcurementBatches(orders).length
  const hasData = pendingSkuCount > 0

  return {
    kind: 'shortage',
    hasData,
    pendingSkuCount,
    pendingBatchCount,
    emptyText: '当前没有待处理的缺货信息',
  }
}

export function buildProcurementOaCardSnapshot(
  oaOrders: ShortagePO[],
): ProcurementOaCardSnapshot {
  const groups = getOaProgressProcurementGroups(oaOrders).filter(
    (group) => getProcurementSkuOaBucket(group, oaOrders) !== 'none',
  )

  let completed = 0
  let inProgress = 0
  for (const group of groups) {
    const bucket = getProcurementSkuOaBucket(group, oaOrders)
    if (bucket === 'approved') completed += 1
    else if (bucket === 'pending' || bucket === 'rejected') inProgress += 1
  }

  return {
    kind: 'progress',
    hasData: groups.length > 0,
    total: groups.length,
    completed,
    inProgress,
    emptyText: '当前没有 OA 审批记录',
  }
}

export function buildProcurementFulfillmentCardSnapshot(
  dashboard: ProcurementFulfillmentDashboard,
  skuCount: number,
): ProcurementFulfillmentCardSnapshot {
  return {
    kind: 'fulfillment',
    hasData: skuCount > 0,
    dashboard,
    emptyText: '当前没有履约数据',
  }
}
