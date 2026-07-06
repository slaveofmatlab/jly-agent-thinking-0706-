import type { OpsHistoryHotel } from '@/types/api'
import { mapRoleHistoryHotelsToOrders } from './mapSalesHistoryToOrders'

/** 将 /api/ops/history 响应转换为历史页 HistoryOrder 结构 */
export function mapOpsHistoryToOrders(hotels: OpsHistoryHotel[]) {
  return mapRoleHistoryHotelsToOrders(hotels)
}
