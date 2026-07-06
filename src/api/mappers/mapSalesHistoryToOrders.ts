import type { RoleHistoryPo, SalesHistoryHotel } from '@/types/api'
import type { HistoryFulfillmentKind, HistoryOrder, HistoryOrderLine } from '@/types/shortage'
import { normalizeHistoryDateKey } from '@/utils/salesHistory'

function mapKind(signed: boolean): HistoryFulfillmentKind {
  return signed ? 'urgent' : 'defer'
}

/** 销售/运营历史接口共用的酒店分组结构 */
export type RoleHistoryHotelInput = {
  hotelName: string
  customerId?: string
  deliveryAddress: string
  city?: string
  pos: RoleHistoryPo[]
}

/** 将按酒店汇总的历史接口响应转换为 HistoryOrder 结构 */
export function mapRoleHistoryHotelsToOrders(hotels: RoleHistoryHotelInput[]): HistoryOrder[] {
  const orders: HistoryOrder[] = []

  for (const hotel of hotels) {
    const poMap = new Map<string, HistoryOrderLine[]>()

    for (const po of hotel.pos) {
      const poNo = po.poNo || 'UNKNOWN'
      const signed = po.signed ?? false
      const line: HistoryOrderLine = {
        sku: po.sku || po.prodName,
        productName: po.prodName,
        spec: po.spec || '',
        qty: po.qty,
        unit: po.unit,
        kind: po.kind ?? mapKind(signed),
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
          deliveryAddress: hotel.deliveryAddress,
        deliveryDate,
        lines,
      })
    }
  }

  return orders
}

/** 将 /api/sales/history 响应转换为销售历史页 HistoryOrder 结构 */
export function mapSalesHistoryToOrders(hotels: SalesHistoryHotel[]): HistoryOrder[] {
  return mapRoleHistoryHotelsToOrders(hotels)
}
