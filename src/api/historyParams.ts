import type { HistorySearchParams } from '@/types/api'

/** 将页面筛选条件转为履约历史 POST 请求体 */
export function toHistorySearchParams(params: {
  beginTime?: string
  endDate?: string
  distributorId?: string | null
  branchId?: string | null
  catId?: number
}): HistorySearchParams {
  return {
    StartCreateDate: params.beginTime,
    EndCreateDate: params.endDate,
    DistributorId: params.distributorId ?? undefined,
    BranchIds: params.branchId ? [params.branchId] : undefined,
    CatId: params.catId,
  }
}

/** 序列化为 POST JSON body（仅含有效字段） */
export function buildHistoryRequestBody(params?: HistorySearchParams): HistorySearchParams {
  if (!params) return {}

  const body: HistorySearchParams = {}

  if (params.StartCreateDate) body.StartCreateDate = params.StartCreateDate
  if (params.EndCreateDate) body.EndCreateDate = params.EndCreateDate
  if (params.DistributorId) body.DistributorId = params.DistributorId
  if (params.BranchIds?.length) body.BranchIds = params.BranchIds
  if (params.CatId != null && Number.isFinite(params.CatId)) body.CatId = params.CatId

  return body
}
