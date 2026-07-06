import type { BuyerHistorySku } from '@/types/api'
import type { HistoryFulfillmentKind, HistoryOrder, HistoryOrderLine } from '@/types/shortage'
import { normalizeHistoryDateKey } from '@/utils/salesHistory'

function mapKind(signed: boolean, kind?: string): HistoryFulfillmentKind {
  if (kind === 'direct' || kind === 'replenish' || kind === 'urgent' || kind === 'defer') {
    return kind
  }
  return signed ? 'urgent' : 'defer'
}

/** 将 /api/buyer/history 响应转换为历史页 HistoryOrder 结构 */
export function mapBuyerHistoryToOrders(skus: BuyerHistorySku[]): HistoryOrder[] {
  const orders: HistoryOrder[] = []

  for (const skuGroup of skus) {
    for (const hotel of skuGroup.hotels) {
      const poMap = new Map<string, HistoryOrderLine[]>()

      for (const po of hotel.pos) {
        const poNo = po.poNo || 'UNKNOWN'
        const signed = po.signed ?? false
        const line: HistoryOrderLine = {
          sku: skuGroup.sku,
          productName: skuGroup.productName,
          spec: skuGroup.spec || '',
          qty: po.qty,
          unit: skuGroup.unit,
          kind: mapKind(signed, po.kind),
          signed,
          deliveryDate: normalizeHistoryDateKey(po.deliveryDate),
          supplierName: po.supplierName || '',
        }

        if (!poMap.has(poNo)) poMap.set(poNo, [])
        poMap.get(poNo)!.push(line)
      }

      for (const [poNo, lines] of poMap) {
        const deliveryDate = lines.reduce(
          (min, line) => (line.deliveryDate < min ? line.deliveryDate : min),
          lines[0]?.deliveryDate || '',
        )
        orders.push({
          id: poNo,
          city: hotel.city || '',
          hotelName: hotel.hotelName,
          customerId: hotel.customerId,
          deliveryAddress: '',
          deliveryDate,
          lines,
        })
      }
    }
  }

  return orders
}
