import type { TodoDetail, TodoItem, TodoSupplier } from '@/types/api'
import type { ShortagePO, ShortagePOLine, SupplierCandidate } from '@/types/shortage'
import { withLineDefaults } from '@/utils/shortageLineDefaults'

function mapTodoSuppliers(suppliers: TodoSupplier[]): SupplierCandidate[] {
  if (suppliers.length === 0) return []
  return suppliers.map((s) => ({
    id: `sup-${s.SupplierId}`,
    name: s.SupplierName,
    supplierId: s.SupplierId,
  }))
}

function mapDetailState(state: string): ShortagePOLine['status'] {
  if (state === 'processing') return 'await_procurement'
  if (state === 'completed') return 'completed'
  return 'await_procurement'
}

function mapDetailToLine(detail: TodoDetail, item: TodoItem): ShortagePOLine {
  const sku = detail.ProdCode || `PROD-${detail.ProdId}`
  const apiSuppliers = mapTodoSuppliers(item.Suppliers)
  const quantity = Number(detail.Quantity) || 0
  const unitPrice = Number(detail.Price) || 0

  return withLineDefaults({
    id: `L-${detail.DetailID || detail.Id}`,
    todoDetailId: detail.DetailID || detail.Id,
    productId: detail.ProdId || item.ProdId,
    sku,
    productName: detail.ProdName || item.ProdName,
    spec: detail.ProdSpecName || '',
    quantity,
    unitPrice,
    lineAmount: Number(detail.Amount) || quantity * unitPrice,
    unit: detail.UnitName || item.UnitName,
    gap: quantity,
    fulfillmentMethod: 'pending',
    status: mapDetailState(detail.State),
    recommendedSuppliers: apiSuppliers,
    selectedSupplierId: '',
    supplierName: '',
    supplierId: 0,
    sedoId: detail.SedoId,
    sedoBillNo: detail.SedoBillNo,
    sNo: detail.SNo,
    unitId: detail.UnitId,
    customerId: detail.CustId,
    branchId: detail.BranchId,
    arrivalDate: detail.ArrivalDate,
    procurementPrice: Number(detail.PurchasePrice ?? detail.LastPrice) || unitPrice,
    lastPurchasePrice: Number(detail.LastPrice) || unitPrice,
    amount: Number(detail.Amount) || quantity * unitPrice,
    eta: detail.ArrivalDate,
    opsPoNumber: detail.RefBillNo || detail.OrderBillNo,
    procurementCategory: detail.ProdLineName || undefined,
  })
}

/** 将 /api/buyer/todo 响应转换为前端 ShortagePO 结构（仅字段对齐，不做业务过滤） */
export function mapTodoItemsToShortageOrders(items: TodoItem[]): ShortagePO[] {
  const poMap = new Map<string, ShortagePO>()

  for (const item of items) {
    for (const detail of item.Details) {
      const poId = detail.SedoBillNo || detail.OrderBillNo || `PO-${detail.SedoId}`
      let po = poMap.get(poId)

      if (!po) {
        po = {
          id: poId,
          customerName: detail.CustName || '未知客户',
          deliveryAddress: detail.BranchName || detail.CustName || '',
          orderDepartment: detail.SourceSysTypeName || '',
          specialNote: detail.Remark || '',
          requiredDeliveryDate: detail.ArrivalDate || item.FirstArrivalDate,
          lines: [],
        }
        poMap.set(poId, po)
      }

      po.lines.push(mapDetailToLine(detail, item))
    }
  }

  return Array.from(poMap.values()).sort((a, b) =>
    a.requiredDeliveryDate.localeCompare(b.requiredDeliveryDate),
  )
}
