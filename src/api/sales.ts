import { apiClient } from './client'
import { apiEndpoints } from './endpoints'
import { buildHistoryRequestBody } from './historyParams'
import type { HistorySearchParams, SalesHistoryHotel, SalesTodayHotel } from '@/types/api'

/** GET /api/sales/today — 销售今日缺货单（按酒店汇总） */
export function getSalesToday(): Promise<SalesTodayHotel[]> {
  return apiClient.get<SalesTodayHotel[]>(apiEndpoints.sales.today)
}

/** POST /api/sales/history — 销售履约历史（按酒店汇总） */
export function getSalesHistory(params?: HistorySearchParams): Promise<SalesHistoryHotel[]> {
  return apiClient.post<SalesHistoryHotel[]>(
    apiEndpoints.sales.history,
    buildHistoryRequestBody(params),
  )
}
