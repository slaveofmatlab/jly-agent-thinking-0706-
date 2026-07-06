import type { BuyerOaProgressItem } from '@/types/api'
import type {
  DeliveryMethod,
  OaApprovalStatus,
  ProcurementMode,
  ShortagePO,
  ShortagePOLine,
} from '@/types/shortage'
import { withLineDefaults } from '@/utils/shortageLineDefaults'

/** OA 审批计划中的明细（与 TodoDetail 字段部分对齐） */
interface OaProgressDetail {
  DetailID?: number
  Id?: number
  SNo?: number
  SedoId?: number
  SedoBillNo?: string
  ProdId?: number
  ProdCode?: string
  ProdName?: string
  ProdSpecName?: string
  UnitId?: number
  UnitName?: string
  Quantity?: number
  Price?: number
  Amount?: number
  CustomerId?: number
  CustomerName?: string
  ArrivalDate?: string
  Address?: string
  State?: string
  GetGoodsDate?: string
  Remark?: string
}

function mapPlanOaStatus(status: string): OaApprovalStatus {
  const normalized = status.trim().toLowerCase()
  if (normalized === 'rejected') return 'rejected'
  if (normalized === 'approved' || normalized === 'submitted') return 'approved'
  return 'pending'
}

function mapFulfillmentFromPlan(plan: BuyerOaProgressItem): {
  procurementOutcome: ShortagePOLine['procurementOutcome']
  fulfillmentMethod: ShortagePOLine['fulfillmentMethod']
  procurementMode: ProcurementMode
} {
  if (plan.FulfillmentMode === 'defer') {
    return {
      procurementOutcome: 'not_satisfied',
      fulfillmentMethod: 'defer',
      procurementMode: 'normal',
    }
  }
  return {
    procurementOutcome: 'satisfied',
    fulfillmentMethod: 'satisfied',
    procurementMode: 'urgent',
  }
}

function mapOaDetailToLine(
  detail: OaProgressDetail,
  plan: BuyerOaProgressItem
): ShortagePOLine {
  const sku = detail.ProdCode || `PROD-${detail.ProdId ?? 0}`
  const quantity = Number(detail.Quantity) || 0
  const unitPrice = Number(detail.Price) || Number(plan.Price) || 0
  const procurementPrice = Number(plan.Price) || unitPrice
  const amount = Number(detail.Amount) || Math.round(procurementPrice * quantity)
  const oaStatus = mapPlanOaStatus(plan.Status)
  const fulfillment = mapFulfillmentFromPlan(plan)
  const deliveryMethod = (plan.DeliveryMethod === 'direct' ? 'direct' : 'warehouse') as DeliveryMethod
  const supplierIdStr = String(plan.SupplierId ?? '').trim()
  const parsedSupplierId = Number(supplierIdStr)
  const supplierId =
    Number.isFinite(parsedSupplierId) && parsedSupplierId > 0 ? parsedSupplierId : 0
  const branchId = plan.BranchId || 0

  return withLineDefaults({
    id: `L-${detail.DetailID || detail.Id || `${plan.Id}-${detail.SNo ?? 0}`}`,
    todoDetailId: detail.DetailID || detail.Id || 0,
    productId: detail.ProdId || 0,
    sku,
    productName: detail.ProdName || '未知品项',
    spec: detail.ProdSpecName || '',
    quantity,
    unitPrice,
    lineAmount: amount,
    unit: detail.UnitName || '件',
    unitId: detail.UnitId,
    gap: quantity,
    actualFulfillQty: quantity,
    fulfillmentMethod: fulfillment.fulfillmentMethod,
    procurementOutcome: fulfillment.procurementOutcome,
    procurementMode: fulfillment.procurementMode,
    status: oaStatus === 'approved' ? 'ready_for_po' : 'await_procurement',
    supplierName: plan.SupplierName || '',
    supplierId,
    // 保留后端原始 SupplierId 字符串，供重新提交 OA 时使用
    selectedSupplierId: supplierIdStr,
    branchId: branchId > 0 ? branchId : undefined,
    customerId: detail.CustomerId,
    sedoId: detail.SedoId,
    sedoBillNo: detail.SedoBillNo,
    sNo: detail.SNo,
    arrivalDate: detail.ArrivalDate,
    procurementPrice,
    lastPurchasePrice: procurementPrice,
    amount,
    eta: detail.GetGoodsDate || detail.ArrivalDate || plan.DeliveryDate || plan.FirstArrivalDate,
    deliveryMethod,
    oaApprovalStatus: oaStatus,
    oaRequestNo: plan.BillNo || `OA-${plan.Id}`,
    oaApprovalPlanId: plan.Id,
    procurementDraftNo: plan.BillNo || '',
    procurementConfirmed: oaStatus === 'approved',
    procurementLocalDraft: false,
    salesNote: plan.Remark || detail.Remark || '',
    opsPoNumber: detail.SedoBillNo || '',
  })
}

/** 将 /api/buyer/oa 响应转换为前端 ShortagePO 结构 */
export function mapBuyerOaToShortageOrders(items: BuyerOaProgressItem[]): ShortagePO[] {
  const poMap = new Map<string, ShortagePO>()

  for (const plan of items) {
    const details = (plan.details ?? []) as OaProgressDetail[]
    for (const detail of details) {
      const poId =
        detail.SedoBillNo ||
        (detail.SedoId ? `PO-${detail.SedoId}` : '') ||
        `OA-${plan.Id}-${detail.CustomerId ?? detail.DetailID ?? detail.Id ?? 0}`

      let po = poMap.get(poId)
      if (!po) {
        po = {
          id: poId,
          customerName: detail.CustomerName || '未知客户',
          deliveryAddress: detail.Address || detail.CustomerName || '',
          orderDepartment: '',
          specialNote: plan.Remark || detail.Remark || '',
          requiredDeliveryDate:
            detail.ArrivalDate || detail.GetGoodsDate || plan.DeliveryDate || plan.FirstArrivalDate || '',
          lines: [],
        }
        poMap.set(poId, po)
      }

      po.lines.push(mapOaDetailToLine(detail, plan))
    }
  }

  return Array.from(poMap.values()).sort((a, b) =>
    a.requiredDeliveryDate.localeCompare(b.requiredDeliveryDate),
  )
}
