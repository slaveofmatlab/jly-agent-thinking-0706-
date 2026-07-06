import { apiClient } from './client'
import { apiEndpoints } from './endpoints'
import { buildHistoryRequestBody } from './historyParams'
import type { HistorySearchParams, OpsHistoryHotel } from '@/types/api'

/** POST /api/ops/history — 运营履约历史（按酒店汇总） */
export function getOpsHistory(params?: HistorySearchParams): Promise<OpsHistoryHotel[]> {
  return apiClient.post<OpsHistoryHotel[]>(
    apiEndpoints.ops.history,
    buildHistoryRequestBody(params),
  )
}
