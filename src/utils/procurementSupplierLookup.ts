import {
  searchBuyerSuppliers,
  searchBuyerSuppliersByProduct,
  searchBuyerSuppliersByKeyword,
} from '@/api/buyer'
import type { SupplierByProductResponse, SupplierItem, SupplierKeywordItem } from '@/types/api'
import type { ShortagePO, ShortagePOLine, SupplierCandidate } from '@/types/shortage'

/** 按 ProductId 缓存已拉取的供应商明细，避免列表 enrich 与详情页重复请求 */
const supplierItemsByProductId = new Map<number, SupplierItem[]>()
const supplierFetchInflight = new Map<string, Promise<void>>()
/** 串行化供应商拉取，避免并发同时发起重复请求 */
let supplierFetchChain: Promise<unknown> = Promise.resolve()

function productIdsCacheKey(ids: number[]): string {
  return [...ids].sort((a, b) => a - b).join(',')
}

function normalizeProductId(raw: number | string | undefined | null): number {
  if (raw == null || raw === '') return 0
  const parsed = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

function mergeItemsIntoCache(items: SupplierItem[]) {
  for (const item of items) {
    const productId = normalizeProductId(item.ProductId)
    if (productId <= 0) continue
    const list = supplierItemsByProductId.get(productId) ?? []
    list.push(item)
    supplierItemsByProductId.set(productId, list)
  }
}

function getCachedItemsForProductIds(productIds: number[]): SupplierItem[] | null {
  const ids = [...new Set(productIds.filter((id) => id > 0))]
  if (ids.length === 0) return []
  if (!ids.every((id) => supplierItemsByProductId.has(id))) return null
  return ids.flatMap((id) => supplierItemsByProductId.get(id) ?? [])
}

function findCoveringInflight(requestedIds: number[]): Promise<void> | null {
  for (const [key, promise] of supplierFetchInflight) {
    const inflightIds = key.split(',').map(Number).filter((id) => id > 0)
    if (requestedIds.every((id) => inflightIds.includes(id))) return promise
  }
  return null
}

/** 带 productId 级缓存与 in-flight 去重，全项目统一走此入口 */
export function fetchSupplierItemsByProductIds(productIds: number[]): Promise<SupplierItem[]> {
  const ids = [...new Set(productIds.filter((id) => id > 0))]
  if (ids.length === 0) return Promise.resolve([])

  const run = async (): Promise<SupplierItem[]> => {
    const cached = getCachedItemsForProductIds(ids)
    if (cached != null) return cached

    let missing = ids.filter((id) => !supplierItemsByProductId.has(id))
    while (missing.length > 0) {
      const covering = findCoveringInflight(missing)
      if (covering) {
        await covering
        missing = ids.filter((id) => !supplierItemsByProductId.has(id))
        continue
      }

      const key = productIdsCacheKey(missing)
      let inflight = supplierFetchInflight.get(key)
      if (!inflight) {
        const batchIds = [...missing]
        inflight = searchBuyerSuppliers({ ProductIds: batchIds })
          .then((res) => {
            mergeItemsIntoCache(res.items ?? [])
            for (const id of batchIds) {
              if (!supplierItemsByProductId.has(id)) supplierItemsByProductId.set(id, [])
            }
          })
          .finally(() => {
            supplierFetchInflight.delete(key)
          })
        supplierFetchInflight.set(key, inflight)
      }

      await inflight
      missing = ids.filter((id) => !supplierItemsByProductId.has(id))
    }

    return getCachedItemsForProductIds(ids) ?? []
  }

  const result = supplierFetchChain.then(run, run)
  supplierFetchChain = result.then(
    () => undefined,
    () => undefined
  )
  return result
}

/** 从订单中读取某 SKU 已 enrich 的推荐供应商 */
export function getRecommendedSuppliersForSku(
  orders: ShortagePO[],
  sku: string
): SupplierCandidate[] {
  for (const po of orders) {
    for (const line of po.lines) {
      if (line.sku === sku && line.recommendedSuppliers.length > 0) {
        return line.recommendedSuppliers
      }
    }
  }
  return []
}

function normalizeSupplierId(raw: number | string | undefined | null): number {
  if (raw == null || raw === '') return 0
  const parsed = typeof raw === 'number' ? raw : Number(raw)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

/** 接口 SupplierName 可能为空，按名称 → 编码 → 城市 → ID 兜底（兼容 byKeyword 的 Name/Code/Id） */
function resolveSupplierDisplayName(item: {
  SupplierName?: string
  SupplierCode?: string
  CityName?: string
  SupplierId?: number | string
  Name?: string
  Code?: string
  Id?: number | string
}): string {
  const name = String(item.SupplierName ?? item.Name ?? '').trim()
  if (name) return name
  const code = String(item.SupplierCode ?? item.Code ?? '').trim()
  if (code) return code
  const city = String(item.CityName ?? '').trim()
  if (city) return city
  const id = item.SupplierId ?? item.Id
  if (id != null && String(id).trim() !== '') return `供应商 ${id}`
  return '未知供应商'
}

function mapSupplierItemToCandidate(item: SupplierItem): SupplierCandidate {
  const rawId = String(item.SupplierId ?? '').trim()
  const supplierId = normalizeSupplierId(rawId)
  return {
    id: rawId ? `sup-${rawId}` : `sup-unknown`,
    name: resolveSupplierDisplayName(item),
    supplierId,
    backendSupplierId: rawId || undefined,
  }
}

function dedupeSupplierCandidates(candidates: SupplierCandidate[]): SupplierCandidate[] {
  const byNumericId = new Map<number, SupplierCandidate>()
  const byFallbackKey = new Map<string, SupplierCandidate>()
  for (const candidate of candidates) {
    const id = candidate.supplierId ?? 0
    if (id > 0) {
      if (!byNumericId.has(id)) byNumericId.set(id, candidate)
      continue
    }
    const key = candidate.id || candidate.name
    if (key && !byFallbackKey.has(key)) byFallbackKey.set(key, candidate)
  }
  return [...byNumericId.values(), ...byFallbackKey.values()]
}

/** 解析 byProduct 接口：下拉优先「符合条件的供应商」，否则「所有供应商」；默认推荐 → 符合条件首项 → 全部首项 */
export function resolveSuppliersFromByProductResponse(res: SupplierByProductResponse): {
  options: SupplierCandidate[]
  defaultSupplier: SupplierCandidate | null
} {
  const matched = dedupeSupplierCandidates((res.matched ?? []).map(mapSupplierItemToCandidate))
  const all = dedupeSupplierCandidates((res.all ?? []).map(mapSupplierItemToCandidate))
  const options = matched.length > 0 ? matched : all

  const defaultSource =
    res.recommended ??
    (res.matched?.[0] ?? null) ??
    (res.all?.[0] ?? null)
  const defaultSupplier = defaultSource ? mapSupplierItemToCandidate(defaultSource) : null

  return { options, defaultSupplier }
}

function mapKeywordSupplierToCandidate(item: SupplierKeywordItem): SupplierCandidate {
  const rawId = String(item.SupplierId ?? item.Id ?? '').trim()
  const supplierId = normalizeSupplierId(rawId)
  return {
    id: rawId ? `sup-${rawId}` : `sup-unknown`,
    name: resolveSupplierDisplayName(item),
    supplierId,
    backendSupplierId: rawId || undefined,
  }
}

/** 从候选项解析提交 OA 用的原始 SupplierId */
export function resolveCandidateBackendSupplierId(candidate: SupplierCandidate): string {
  if (candidate.backendSupplierId?.trim()) return candidate.backendSupplierId.trim()
  if (candidate.supplierId != null && candidate.supplierId > 0) return String(candidate.supplierId)
  const fromId = /^sup-(.+)$/.exec(candidate.id)
  if (fromId?.[1]) return fromId[1]
  return candidate.id.replace(/^sup-/, '')
}

/** 提交页：byProduct 无结果时，按关键词搜索供应商（keyword 为空时返回默认列表） */
export function fetchSuppliersByKeyword(keyword: string): Promise<SupplierCandidate[]> {
  return searchBuyerSuppliersByKeyword(keyword.trim()).then((items) =>
    dedupeSupplierCandidates((items ?? []).map(mapKeywordSupplierToCandidate))
  )
}

/** 提交页：按品项+交期+价格+数量查询推荐供应商 */
export function fetchSuppliersByProduct(params: {
  productId: number
  expectedDeliveryDate: string
  purchasePrice: number
  quantity: number
}): Promise<SupplierByProductResponse> {
  return searchBuyerSuppliersByProduct({
    ProductId: params.productId,
    ExpectedDeliveryDate: params.expectedDeliveryDate,
    PurchasePrice: params.purchasePrice,
    Quantity: params.quantity,
  })
}

/** 按 ProductId 索引供应商列表（已按 Priority 排序） */
export function indexSuppliersByProductId(items: SupplierItem[]): Map<number, SupplierCandidate[]> {
  const raw = new Map<number, SupplierItem[]>()
  for (const item of items) {
    const productId = normalizeProductId(item.ProductId)
    if (productId <= 0) continue
    const list = raw.get(productId) ?? []
    list.push(item)
    raw.set(productId, list)
  }

  const map = new Map<number, SupplierCandidate[]>()
  for (const [productId, list] of raw) {
    list.sort((a, b) => (a.Priority ?? 999) - (b.Priority ?? 999))
    map.set(productId, list.map(mapSupplierItemToCandidate))
  }
  return map
}

/** 在产品供应商列表中按名称解析 SupplierId */
export function resolveSupplierIdFromItems(
  items: SupplierItem[],
  productId: number,
  supplierName: string
): number | null {
  const trimmed = supplierName.trim()
  if (!trimmed || productId <= 0) return null
  const matched = items.find((item) => {
    if (normalizeProductId(item.ProductId) !== productId) return false
    const displayName = resolveSupplierDisplayName(item)
    return (
      displayName === trimmed ||
      String(item.SupplierName ?? '').trim() === trimmed ||
      String(item.SupplierCode ?? '').trim() === trimmed
    )
  })
  return matched ? normalizeSupplierId(matched.SupplierId) : null
}

function collectProductIds(orders: ShortagePO[]): number[] {
  const ids = new Set<number>()
  for (const po of orders) {
    for (const line of po.lines) {
      if (line.isShortage && line.productId > 0) ids.add(line.productId)
    }
  }
  return [...ids]
}

function applySuppliersToLine(
  line: ShortagePOLine,
  byProduct: Map<number, SupplierCandidate[]>,
  supplierItems: SupplierItem[]
): ShortagePOLine {
  if (!line.isShortage || line.productId <= 0) return line

  const candidates = byProduct.get(line.productId) ?? []
  if (candidates.length === 0) {
    return {
      ...line,
      recommendedSuppliers: [],
    }
  }

  if (line.procurementLocalDraft && line.selectedSupplierId.trim()) {
    return { ...line, recommendedSuppliers: candidates }
  }

  const matchedId = resolveSupplierIdFromItems(supplierItems, line.productId, line.supplierName ?? '')
  const matched =
    (matchedId != null ? candidates.find((c) => c.supplierId === matchedId) : null) ??
    (line.supplierId > 0 ? candidates.find((c) => c.supplierId === line.supplierId) : null)

  return {
    ...line,
    recommendedSuppliers: candidates,
    supplierId: matched?.supplierId ?? line.supplierId ?? 0,
    supplierName: matched?.name ?? line.supplierName ?? '',
    selectedSupplierId:
      line.selectedSupplierId ||
      (matched ? resolveCandidateBackendSupplierId(matched) : ''),
  }
}

/** 为缺货订单行补全 DMS 供应商 ID 与推荐列表 */
export function applySuppliersToOrders(
  orders: ShortagePO[],
  supplierItems: SupplierItem[]
): ShortagePO[] {
  const byProduct = indexSuppliersByProductId(supplierItems)
  return orders.map((po) => ({
    ...po,
    lines: po.lines.map((line) => applySuppliersToLine(line, byProduct, supplierItems)),
  }))
}

/** 接口供应商去重（按 SupplierId） */
export function dedupeSupplierCandidatesFromItems(items: SupplierItem[]): SupplierCandidate[] {
  const map = new Map<number, SupplierCandidate>()
  const sorted = [...items].sort((a, b) => (a.Priority ?? 999) - (b.Priority ?? 999))
  for (const item of sorted) {
    const supplierId = normalizeSupplierId(item.SupplierId)
    if (supplierId > 0 && !map.has(supplierId)) {
      map.set(supplierId, mapSupplierItemToCandidate(item))
    }
  }
  return [...map.values()]
}

/** 拉取并合并供应商信息（加载待办 / 提交前解析 SupplierId） */
export async function enrichProcurementOrdersWithSuppliers(
  orders: ShortagePO[]
): Promise<ShortagePO[]> {
  const productIds = collectProductIds(orders)
  if (productIds.length === 0) return orders

  try {
    const items = await fetchSupplierItemsByProductIds(productIds)
    if (!items.length) return orders
    return applySuppliersToOrders(orders, items)
  } catch {
    return orders
  }
}