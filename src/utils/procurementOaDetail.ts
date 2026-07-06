import type { BuyerOaProgressItem } from '@/types/api'
import type { ProcurementOaPreviewOutcome, ProcurementSkuGroup, ShortagePO } from '@/types/shortage'
import { OA_NOTIFY_PREVIEW_REJECT_REASON } from '../constants/oaNotifyPreview'

/** 将审批计划 Status 映射为 OA 消息详情页预览态 */
export function mapPlanStatusToOaPreviewOutcome(
  status: string
): ProcurementOaPreviewOutcome | null {
  const normalized = status.trim().toLowerCase()
  if (normalized === 'rejected') return 'rejected'
  if (normalized === 'approved' || normalized === 'submitted') return 'approved'
  return null
}

/** 按 SKU / 审批单号定位 OA 审批计划 */
export function findBuyerOaPlan(
  items: BuyerOaProgressItem[],
  sku: string,
  billNo?: string
): BuyerOaProgressItem | undefined {
  return items.find((plan) => {
    if (billNo && plan.BillNo !== billNo) return false
    const details = plan.details ?? []
    return details.some((detail) => (detail.ProdCode || '') === sku)
  })
}

/** 解析 OA 驳回原因（优先接口 Remark） */
export function resolveOaRejectReason(plan: BuyerOaProgressItem): string {
  const remark = plan.Remark?.trim()
  return remark || OA_NOTIFY_PREVIEW_REJECT_REASON
}

/** 从 OA 进度列表中取指定 SKU 的审批单号 */
export function resolveOaBillNoForSkuGroup(
  group: ProcurementSkuGroup,
  orders: ShortagePO[]
): string | undefined {
  for (const row of group.hotelRows) {
    for (const po of orders) {
      const line = po.lines.find((l) => l.id === row.lineId)
      if (line?.oaRequestNo) return line.oaRequestNo
    }
  }
  return undefined
}

/** 从 OA 进度列表中取指定 SKU 的审批计划 Id（驳回重新提交 SourceId） */
export function resolveOaSourceIdForSkuGroup(
  group: ProcurementSkuGroup,
  orders: ShortagePO[]
): string | undefined {
  for (const row of group.hotelRows) {
    for (const po of orders) {
      const line = po.lines.find((l) => l.id === row.lineId)
      if (line?.oaApprovalPlanId != null && line.oaApprovalPlanId > 0) {
        return String(line.oaApprovalPlanId)
      }
    }
  }
  return undefined
}
