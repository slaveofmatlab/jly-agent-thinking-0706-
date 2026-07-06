import type { SalesTodayHotel, SalesTodayLine } from '@/types/api'
import type { ShortagePO, ShortagePOLine } from '@/types/shortage'
import { withLineDefaults } from '@/utils/shortageLineDefaults'
import { getRecommendedSuppliers } from '@/utils/supplierRecommendations'

function mapLineState(item: SalesTodayLine): Pick<
  ShortagePOLine,
  'fulfillmentMethod' | 'status' | 'procurementOutcome' | 'procurementMode'
> {
  if (item.status === 'completed' || item.fulfillmentMethod === 'satisfied') {
    return {
      fulfillmentMethod: 'satisfied',
      status: 'completed',
      procurementOutcome: 'satisfied',
      procurementMode: 'urgent',
    }
  }
  if (item.fulfillmentMethod === 'direct_ship') {
    return {
      fulfillmentMethod: 'direct_ship',
      status: 'await_logistics',
      procurementOutcome: 'pending',
      procurementMode: 'pending',
    }
  }
  return {
    fulfillmentMethod: 'pending',
    status: 'await_procurement',
    procurementOutcome: 'pending',
    procurementMode: 'pending',
  }
}

/** 将 /api/sales/today 响应转换为前端 ShortagePO 结构 */
export function mapSalesTodayToShortageOrders(hotels: SalesTodayHotel[]): ShortagePO[] {
  const poMap = new Map<string, ShortagePO>()

  for (const hotel of hotels) {
    for (const item of hotel.items) {
      const poId = item.poNo || `${hotel.hotelName}-${item.requiredDeliveryDate}`
      let po = poMap.get(poId)

      if (!po) {
        po = {
          id: poId,
          customerName: hotel.hotelName,
          deliveryAddress: hotel.deliveryAddress || '',
          orderDepartment: '',
          specialNote: '',
          requiredDeliveryDate: item.requiredDeliveryDate || new Date().toISOString().slice(0, 10),
          lines: [],
        }
        poMap.set(poId, po)
      }

      const suppliers = getRecommendedSuppliers(item.sku)
      const quantity = Number(item.quantity) || 0
      po.lines.push(
        withLineDefaults({
          id: item.lineId,
          sku: item.sku,
          productName: item.productName,
          spec: item.spec,
          quantity,
          unit: item.unit,
          gap: Number(item.gap) || quantity,
          eta: item.eta || item.requiredDeliveryDate,
          ...mapLineState(item),
          recommendedSuppliers: suppliers,
          selectedSupplierId: suppliers[0]?.id ?? '',
          supplierName: suppliers[0]?.name ?? '',
        }),
      )
    }
  }

  return Array.from(poMap.values()).sort((a, b) =>
    a.requiredDeliveryDate.localeCompare(b.requiredDeliveryDate),
  )
}
