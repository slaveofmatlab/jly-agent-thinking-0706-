import type { ShortagePO, SubmitProcurementSkuBatchPayload } from '@/types/shortage'
import {
  groupLinesForCreateOrder,
  calcProcurementLineAmount,
  resolveSavedProcurementDraftValues,
  resolveTodoDetailId,
} from './procurementLocalDraft'

function findLineInOrders(
  orders: ShortagePO[],
  lineId: string,
  fallbackOrders?: ShortagePO[]
) {
  for (const po of orders) {
    const line = po.lines.find((l) => l.id === lineId)
    if (line) return { line, po }
  }
  if (fallbackOrders) {
    for (const po of fallbackOrders) {
      const line = po.lines.find((l) => l.id === lineId)
      if (line) return { line, po }
    }
  }
  return null
}

type ProcurementSkuOaSnapshot = ShortagePO['lines'][0] & { po: ShortagePO }

/** 构建 OA 提交所需的行快照，供校验与直接提交复用 */
export function buildProcurementSkuOaSnapshots(
  payload: SubmitProcurementSkuBatchPayload,
  orders: ShortagePO[],
  fallbackOrders?: ShortagePO[]
): { error: string | null; snapshots: ProcurementSkuOaSnapshot[] } {
  const { sku, rows } = payload
  if (rows.length === 0) return { error: '没有可提交的 PO', snapshots: [] }

  const oaRows = rows.filter((r) => r.fulfillmentMode === 'urgent' || r.fulfillmentMode === 'defer')
  const snapshots: ProcurementSkuOaSnapshot[] = []

  let totalGap = 0
  let totalActualFulfillQty = 0

  for (const row of rows) {
    if (!row.fulfillmentMode) return { error: '请选择履约方式', snapshots: [] }
    if (!Number.isFinite(row.actualFulfillQty) || row.actualFulfillQty < 0) {
      return { error: '请填写有效的实际供货数量', snapshots: [] }
    }

    const found = findLineInOrders(orders, row.lineId, fallbackOrders)
    if (!found || found.line.sku !== sku) {
      return { error: '缺货明细已失效，请刷新页面后重试', snapshots: [] }
    }

    totalGap += found.line.gap
    totalActualFulfillQty += row.actualFulfillQty

    if (row.fulfillmentMode !== 'urgent' && row.fulfillmentMode !== 'defer') continue

    const supplierId = row.supplierId ?? 0
    const selectedSupplierId = row.selectedSupplierId?.trim() ?? ''
    const supplierName = row.supplierName?.trim() ?? ''
    if ((!selectedSupplierId && (!supplierId || supplierId <= 0)) || !supplierName) {
      return { error: '请选择供应商', snapshots: [] }
    }

    if (row.price == null || !Number.isFinite(row.price) || row.price <= 0) {
      return { error: '请填写有效的采购价格', snapshots: [] }
    }
    if (!row.eta?.trim()) return { error: '请填写预计交货日期', snapshots: [] }

    if (row.fulfillmentMode === 'urgent') {
      if (row.deliveryMethod !== 'warehouse' && row.deliveryMethod !== 'direct') {
        return { error: '请选择配送方式', snapshots: [] }
      }
    }

    const detailId = resolveTodoDetailId(found.line)
    if (!detailId) return { error: '无法识别缺货明细编号，请刷新后重试', snapshots: [] }

    const procurementOutcome = row.fulfillmentMode === 'defer' ? 'not_satisfied' : 'satisfied'
    const snapshot = {
      ...found.line,
      po: found.po,
      supplierId,
      selectedSupplierId,
      supplierName,
      procurementPrice: row.price,
      eta: row.eta,
      deliveryMethod: row.deliveryMethod ?? 'warehouse',
      salesNote: row.remark?.trim() ?? '',
      procurementOutcome,
      actualFulfillQty: row.actualFulfillQty,
      amount: calcProcurementLineAmount(row.price, row.actualFulfillQty),
      procurementLocalDraft: true,
    } as ProcurementSkuOaSnapshot

    if (!resolveSavedProcurementDraftValues(snapshot)) {
      return { error: '提交数据不完整，请检查供应商、价格、数量与交期', snapshots: [] }
    }

    snapshots.push(snapshot)
  }

  if (totalActualFulfillQty < totalGap) {
    return { error: `实际供货数量需大于等于缺货数量（共缺 ${totalGap}）`, snapshots: [] }
  }

  if (oaRows.length === 0) return { error: null, snapshots: [] }

  const groups = groupLinesForCreateOrder(snapshots)
  const groupedCount = groups.reduce((sum, group) => sum + group.lineIds.length, 0)
  if (groups.length === 0 || groupedCount < oaRows.length) {
    return { error: '提交数据不完整，请检查供应商、价格与交期', snapshots: [] }
  }

  for (const group of groups) {
    const req = group.request
    if (
      !req.BranchId ||
      !req.SupplierId ||
      req.DetailIds.length === 0 ||
      req.Details.length === 0 ||
      req.Price <= 0 ||
      req.TotalQuantity <= 0 ||
      !req.DeliveryDate
    ) {
      return { error: '提交数据不符合 OA 采购订单格式，请检查必填项', snapshots: [] }
    }
  }

  return { error: null, snapshots }
}

/** 校验缺货处理提交是否满足后续 createOrder / OA 结构 */
export function validateProcurementSkuSubmit(
  payload: SubmitProcurementSkuBatchPayload,
  orders: ShortagePO[],
  fallbackOrders?: ShortagePO[]
): string | null {
  return buildProcurementSkuOaSnapshots(payload, orders, fallbackOrders).error
}
