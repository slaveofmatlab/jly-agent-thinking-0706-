import type { HistoryOrder, HistorySkuGroup } from '../types/shortage'
import {
  getPoLineFulfillRate,
  getPoLineSignedState,
  groupHistoryBySku,
  summarizeHistoryOrders,
} from './salesHistory'

export type ProcurementFulfillmentDashboard = {
  arrival: {
    onTime: number
    late: number
    rate: number
  }
  orderTimeliness: {
    onTime: number
    late: number
    rate: number
  }
}

export function summarizeProcurementFulfillmentDashboard(
  orders: HistoryOrder[],
): ProcurementFulfillmentDashboard {
  const summary = summarizeHistoryOrders(orders)
  const lateSku = Math.max(0, summary.skuCount - summary.skuFulfilledCount)
  const lateLines = Math.max(0, summary.lineCount - summary.lineFulfilledCount)

  return {
    arrival: {
      onTime: summary.skuFulfilledCount,
      late: lateSku,
      rate: summary.skuFulfillRate,
    },
    orderTimeliness: {
      onTime: summary.lineFulfilledCount,
      late: lateLines,
      rate: summary.lineFulfillRate,
    },
  }
}

export type ProcurementFulfillmentListStatus = {
  label: string
  tone: 'none' | 'partial' | 'done'
}

export function getProcurementFulfillmentListStatus(
  group: HistorySkuGroup,
): ProcurementFulfillmentListStatus {
  const signedLines = group.pos.filter((po) => po.signed).length
  const rate = getPoLineFulfillRate(signedLines, group.poCount)
  const state = getPoLineSignedState(group.pos)

  if (rate >= 100 || state === 'all') {
    return { label: '已收货', tone: 'done' }
  }
  if (state === 'partial' || rate > 0) {
    return { label: '部分到货', tone: 'partial' }
  }
  return { label: '未到货', tone: 'none' }
}

export function getProcurementFulfillmentListRate(group: HistorySkuGroup): number {
  const signedLines = group.pos.filter((po) => po.signed).length
  return getPoLineFulfillRate(signedLines, group.poCount)
}

export function groupProcurementFulfillmentSkus(orders: HistoryOrder[]): HistorySkuGroup[] {
  return groupHistoryBySku(orders)
}
