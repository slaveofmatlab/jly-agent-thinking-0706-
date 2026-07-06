import type { DmsPlusService } from '../integrations/plus-services'
import type { SedoDetailSearchRequest } from '../integrations/plus-types'
import { normalizeBasedataId } from './normalizeBasedata'

/** 履约历史 BFF 请求体（与需求表字段一致） */
export interface HistorySearchBody {
  DistributorId ?: string
  BranchIds?: string[]
  CatId?: string
  StartCreateDate?: string
  EndCreateDate?: string
}

function parseBranchIds(raw: unknown): string[] | undefined {
  if (Array.isArray(raw)) {
    const ids = raw.map((id) => String(id)).filter(Boolean)
    return ids.length ? ids : undefined
  }
  if (typeof raw === 'string' && raw.trim()) {
    const ids = raw.split(',').map((s) => s.trim()).filter(Boolean)
    return ids.length ? ids : undefined
  }
  return undefined
}

// 解析销售、运营、采购历史查询 POST 请求体
export async function parseHistorySearchBody(request: Request): Promise<HistorySearchBody> {
  const body = await request.json().catch(() => ({})) as Record<string, unknown>

  const distributorRaw = body.DistributorId ?? body.distributorId


  return {
    DistributorId: distributorRaw != null && distributorRaw !== '' ? String(distributorRaw) : undefined,
    BranchIds: parseBranchIds(body.BranchIds ?? body.branchIds),
    CatId: String(body.CatId ?? ''),
    StartCreateDate:
      String(
        body.StartCreateDate
          ?? body.CreateBeginTime
          ?? body.beginTime
          ?? body.createBeginTime
          ?? '',
      ) || undefined,
    EndCreateDate:
      String(
        body.EndCreateDate
          ?? body.CreateEndTime
          ?? body.CreateEndDate
          ?? body.endDate
          ?? body.createEndDate
          ?? body.createEndTime
          ?? '',
      ) || undefined,
  }
}

/**
 * 组装 DMS 出库单明细查询：
 * - 全国：不传 BranchIds
 * - 某经销商且未指定户头：BranchIds 为该经销商下全部户头 Id
 * - 某户头：BranchIds 为 [户头Id]
 */
export async function buildSedoHistorySearchQuery(
  body: HistorySearchBody,
  service: DmsPlusService,
): Promise<SedoDetailSearchRequest> {
  const StartCreateDate = body.StartCreateDate || '2026-01-01'
  const EndCreateDate = body.EndCreateDate || new Date().toISOString().slice(0, 10)

  let branchIds = body.BranchIds

  if (body.BranchIds?.length) {
    branchIds = body.BranchIds
  } else if (body.DistributorId) {
    const branches = await service.searchBranches({
      DistributorId: body.DistributorId,
      PageSize: 99999,
      PageNum: 1,
    })
    branchIds = (Array.isArray(branches) ? branches : [])
      .map((item) =>
        normalizeBasedataId((item as unknown as Record<string, unknown>).Id ?? (item as unknown as Record<string, unknown>).id),
      )
      .filter(Boolean)
  }

  const query: SedoDetailSearchRequest = {
    IsOutOfStock: true,
    BillTypeIds: [7, 28],
    BillStatuss: [2, 3, 7],
    StartCreateDate,
    EndCreateDate,
    PageSize: 99999,
    PageNum: 1,
  }

  if (branchIds?.length) {
    query.BranchIds = branchIds
  }

  if (body.CatId != null && Number.isFinite(body.CatId)) {
    query.CatId = body.CatId
  }

  return query
}
