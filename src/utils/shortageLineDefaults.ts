import type { ShortagePOLine } from '../types/shortage'
import { getLastPurchasePrice } from './supplierRecommendations'

export function withLineDefaults(
  partial: Partial<ShortagePOLine> & Pick<ShortagePOLine, 'id' | 'sku' | 'productName'>
): ShortagePOLine {
  const unitPrice = partial.unitPrice ?? 0
  const suppliers = partial.recommendedSuppliers ?? []
  const lastPrice = partial.lastPurchasePrice ?? getLastPurchasePrice(partial.sku, unitPrice)

  const base: ShortagePOLine = {
    spec: '',
    quantity: 0,
    unitPrice: 0,
    lineAmount: 0,
    unit: '件',
    isShortage: true,
    availableStock: 0,
    gap: 0,
    fulfillmentMethod: 'pending',
    salesNote: '',
    salesOutboundType: null,
    salesOutboundNo: '',
    actualFulfillQty: 0,
    signoffStatus: 'pending',
    signoffAt: '',
    recommendedSuppliers: suppliers,
    selectedSupplierId: '',
    supplierName: '',
    procurementPrice: lastPrice,
    lastPurchasePrice: lastPrice,
    amount: 0,
    procurementDraftNo: '',
    procurementConfirmed: false,
    oaApprovalStatus: 'none',
    oaRequestNo: '',
    eta: '',
    deliveryMethod: null,
    procurementOutcome: 'pending',
    isExpedited: false,
    expediteFee: 0,
    procurementMode: 'pending',
    status: 'new',
    opsPoNumber: '',
    logisticsTrackingNo: '',
    salesProcurementNotifiedAt: '',
    todoDetailId: 0,
    productId: 0,
    supplierId: 0,
    procurementLocalDraft: false,
    id: partial.id,
    sku: partial.sku,
    productName: partial.productName,
  }

  return { ...base, ...partial, recommendedSuppliers: suppliers }
}
