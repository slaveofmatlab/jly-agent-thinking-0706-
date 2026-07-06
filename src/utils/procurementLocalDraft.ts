import type { CreateOrderDetailItem, CreateOrderRequest } from '@/types/api'
import type { DeliveryMethod, ShortagePO, ShortagePOLine } from '@/types/shortage'
import { isProcurementLineSubmitted, recomputeLineStatus } from './shortageAggregations'

type LineWithPo = ShortagePOLine & { po: ShortagePO }

/** 缺货处理页保存后、提交 OA 时唯一允许使用的业务字段 */
export interface SavedProcurementDraftValues {
  procurementPrice: number
  actualFulfillQty: number
  amount: number
  eta: string
  deliveryMethod: DeliveryMethod
  supplierName: string
  supplierIdStr: string
  fulfillmentMode: 'urgent' | 'defer'
  salesNote: string
}

export function resolveSavedProcurementDraftValues(
  line: ShortagePOLine
): SavedProcurementDraftValues | null {
  if (!line.procurementLocalDraft || !isProcurementLineSubmitted(line)) return null

  const supplierIdStr = resolveSupplierIdStringForLine(line)
  const supplierName = line.supplierName?.trim()
  if (!supplierIdStr || !supplierName) return null

  const procurementPrice = line.procurementPrice
  if (!Number.isFinite(procurementPrice) || procurementPrice <= 0) return null

  const actualFulfillQty = line.actualFulfillQty
  if (!Number.isFinite(actualFulfillQty) || actualFulfillQty <= 0) return null

  const eta = line.eta?.trim().slice(0, 10)
  if (!eta) return null

  const deliveryMethod = line.deliveryMethod ?? 'warehouse'
  if (deliveryMethod !== 'warehouse' && deliveryMethod !== 'direct') return null

  const amount = line.amount > 0 ? line.amount : roundMoney(actualFulfillQty * procurementPrice)
  if (!Number.isFinite(amount) || amount <= 0) return null

  const fulfillmentMode = line.procurementOutcome === 'not_satisfied' ? 'defer' : 'urgent'

  return {
    procurementPrice,
    actualFulfillQty,
    amount,
    eta,
    deliveryMethod,
    supplierName,
    supplierIdStr,
    fulfillmentMode,
    salesNote: line.salesNote?.trim() ?? '',
  }
}

/** 校验本地草稿是否完整，供提交 OA 前提示 */
export function validateSavedProcurementDraftLine(line: ShortagePOLine): string | null {
  if (!line.procurementLocalDraft) return '请先保存缺货处理信息'
  if (!isProcurementLineSubmitted(line)) return '请先完成缺货处理并保存'
  if (!resolveSupplierIdStringForLine(line)) return '供应商信息不完整，请返回缺货处理页重新选择'
  if (!line.supplierName?.trim()) return '请先选择供应商'
  if (!Number.isFinite(line.procurementPrice) || line.procurementPrice <= 0) {
    return '采购价格未保存，请返回缺货处理页重新填写'
  }
  if (!Number.isFinite(line.actualFulfillQty) || line.actualFulfillQty <= 0) {
    return '实际供货数量未保存，请返回缺货处理页重新填写'
  }
  if (!line.eta?.trim()) return '预计交货日期未保存，请返回缺货处理页重新填写'
  return null
}

/** 缺货明细在本地与接口数据间对齐用的唯一键 */
function resolveLineMergeKey(line: ShortagePOLine): string | null {
  const detailId = resolveTodoDetailId(line)
  if (detailId) return `detail:${detailId}`
  if (line.id) return `id:${line.id}`
  return null
}

/** 提取需保留的本地缺货处理草稿字段 */
function pickProcurementLocalDraft(line: ShortagePOLine): Partial<ShortagePOLine> {
  return {
    procurementOutcome: line.procurementOutcome,
    fulfillmentMethod: line.fulfillmentMethod,
    procurementMode: line.procurementMode,
    actualFulfillQty: line.actualFulfillQty,
    supplierName: line.supplierName,
    selectedSupplierId: line.selectedSupplierId,
    supplierId: line.supplierId,
    salesNote: line.salesNote,
    amount: line.amount,
    procurementPrice: line.procurementPrice,
    eta: line.eta,
    deliveryMethod: line.deliveryMethod,
    logisticsTrackingNo: line.logisticsTrackingNo,
    oaApprovalStatus: line.oaApprovalStatus,
    oaRequestNo: line.oaRequestNo,
    procurementDraftNo: line.procurementDraftNo,
    procurementConfirmed: line.procurementConfirmed,
    procurementLocalDraft: true,
    salesOutboundType: line.salesOutboundType,
    salesOutboundNo: line.salesOutboundNo,
    salesProcurementNotifiedAt: line.salesProcurementNotifiedAt,
  }
}

/**
 * 接口刷新后把未提交的本地缺货处理草稿合并回新数据。
 * 避免「提交其中一个供应商批次 → 刷新待办 → 其余本地草稿丢失」。
 */
export function mergeProcurementLocalDrafts(
  previousOrders: ShortagePO[],
  serverOrders: ShortagePO[]
): ShortagePO[] {
  const draftByKey = new Map<string, Partial<ShortagePOLine>>()

  for (const po of previousOrders) {
    for (const line of po.lines) {
      if (!line.procurementLocalDraft) continue
      const key = resolveLineMergeKey(line)
      if (!key) continue
      draftByKey.set(key, pickProcurementLocalDraft(line))
    }
  }

  if (draftByKey.size === 0) {
    return serverOrders
  }

  return serverOrders.map((po) => ({
    ...po,
    lines: po.lines.map((line) => {
      if (line.oaApprovalStatus !== 'none' || line.procurementConfirmed) return line
      const key = resolveLineMergeKey(line)
      if (!key) return line
      const draft = draftByKey.get(key)
      if (!draft) return line
      return recomputeLineStatus({ ...line, ...draft })
    }),
  }))
}

/** 从行 id 解析后端 DetailID（兼容 L-{id} 格式） */
export function resolveTodoDetailId(line: ShortagePOLine): number | null {
  if (line.todoDetailId > 0) return line.todoDetailId
  const match = /^L-(\d+)$/.exec(line.id)
  if (!match) return null
  const parsed = Number(match[1])
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

/** 提交 OA 用的供应商 ID 字符串（优先用户选择的原始后端 ID，避免被推荐列表误匹配） */
export function resolveSupplierIdStringForLine(line: ShortagePOLine): string | null {
  const raw = line.selectedSupplierId?.trim()
  if (raw) {
    const supMatch = /^sup-(.+)$/.exec(raw)
    if (supMatch?.[1]) return supMatch[1]
    return raw
  }
  if (line.supplierId > 0) return String(line.supplierId)
  return null
}

/** 解析数值型供应商 ID（展示/下拉匹配用） */
export function resolveSupplierIdForLine(line: ShortagePOLine): number | null {
  const idStr = resolveSupplierIdStringForLine(line)
  if (!idStr) return null
  const parsed = Number(idStr)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null
}

interface CreateOrderGroup {
  request: CreateOrderRequest
  lineIds: string[]
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

/** 缺货处理保存时的行金额，与 OA 提交保持一致 */
export function calcProcurementLineAmount(price: number, quantity: number): number {
  return roundMoney(price * quantity)
}

/** 构建 OA 提交所需的单条明细（仅使用缺货处理页已保存的草稿字段） */
export function buildCreateOrderDetailFromLine(
  line: LineWithPo,
  saved: SavedProcurementDraftValues
): CreateOrderDetailItem | null {
  const detailId = resolveTodoDetailId(line)
  if (!detailId) return null

  const sedoId = line.sedoId ?? 0

  return {
    SedoId: sedoId > 0 ? String(sedoId) : line.po.id,
    DetailID: String(detailId),
    SedoBillNo: line.sedoBillNo || line.po.id,
    SNo: line.sNo ?? 1,
    ProdId: String(line.productId),
    ProdName: line.productName,
    ProdCode: line.sku,
    UnitId: line.unitId,
    UnitName: line.unit,
    Quantity: saved.actualFulfillQty,
    Price: saved.procurementPrice,
    Amount: saved.amount,
    CustomerId: line.customerId != null && line.customerId > 0 ? String(line.customerId) : undefined,
    CustomerName: line.po.customerName,
    DeliveryAddress: line.po.deliveryAddress,
    ArrivalDate: (line.arrivalDate || line.po.requiredDeliveryDate)?.slice(0, 10),
    GetGoodsDate: saved.eta,
  }
}

/** 解析户头 ID */
function resolveBranchIdForLine(line: ShortagePOLine): string | null {
  if (line.branchId != null && line.branchId > 0) return String(line.branchId)
  return null
}

/** 将待提交行按接口参数分组，同组可合并 DetailIds / Details（仅读取已保存草稿） */
export function groupLinesForCreateOrder(lines: LineWithPo[]): CreateOrderGroup[] {
  const map = new Map<string, CreateOrderGroup>()

  for (const line of lines) {
    const saved = resolveSavedProcurementDraftValues(line)
    if (!saved) continue

    const detailId = resolveTodoDetailId(line)
    const branchId = resolveBranchIdForLine(line)
    if (!detailId || !branchId) continue

    const detail = buildCreateOrderDetailFromLine(line, saved)
    if (!detail) continue

    const key = [
      branchId,
      saved.supplierIdStr,
      saved.supplierName,
      saved.eta,
      saved.procurementPrice,
      saved.fulfillmentMode,
      saved.deliveryMethod,
      saved.salesNote,
    ].join('|')

    const existing = map.get(key)
    if (existing) {
      existing.request.DetailIds.push(String(detailId))
      existing.request.Details.push(detail)
      existing.request.TotalQuantity += detail.Quantity
      existing.lineIds.push(line.id)
      continue
    }

    map.set(key, {
      lineIds: [line.id],
      request: {
        BranchId: branchId,
        SupplierId: saved.supplierIdStr,
        SupplierName: saved.supplierName,
        DeliveryDate: saved.eta,
        Remark: saved.salesNote,
        Price: saved.procurementPrice,
        TotalQuantity: detail.Quantity,
        DeliveryMethod: saved.deliveryMethod,
        FulfillmentMode: saved.fulfillmentMode,
        DetailIds: [String(detailId)],
        Details: [detail],
      },
    })
  }

  return [...map.values()]
}
