import { apiClient } from './client'
import { apiEndpoints } from './endpoints'
import { buildHistoryRequestBody } from './historyParams'
import type {
  BuyerHistorySku,
  BuyerOaProgressItem,
  BuyerOaSearchParams,
  CategoryItem,
  CategoryLookupRequest,
  CreateOrderRequest,
  CreateOrderResponse,
  HistorySearchParams,
  SupplierByProductRequest,
  SupplierByProductResponse,
  SupplierKeywordItem,
  SupplierSearchRequest,
  SupplierSearchResponse,
  TodoItem,
} from '@/types/api'

/** GET /api/buyer/todo — 查询今日待处理缺货单任务 */
export function getBuyerTodo(): Promise<TodoItem[]> {
  return apiClient.get<TodoItem[]>(apiEndpoints.buyer.todo)
}

/** 兼容 OA 接口空结果 { result: [] } 与直接数组两种返回 */
function normalizeBuyerOaResponse(data: unknown): BuyerOaProgressItem[] {
  if (Array.isArray(data)) return data as BuyerOaProgressItem[]
  if (data && typeof data === 'object' && 'result' in data) {
    const result = (data as { result: unknown }).result
    if (Array.isArray(result)) return result as BuyerOaProgressItem[]
  }
  return []
}

/** GET /api/buyer/oa — 查询 OA 审批进度（支持 startDate / endDate 筛选） */
export function getBuyerOa(params?: BuyerOaSearchParams): Promise<BuyerOaProgressItem[]> {
  const search = new URLSearchParams()
  if (params?.startDate) search.set('startDate', params.startDate)
  if (params?.endDate) search.set('endDate', params.endDate)
  const qs = search.toString()
  const path = qs ? `${apiEndpoints.buyer.oa}?${qs}` : apiEndpoints.buyer.oa
  return apiClient.get<unknown>(path).then(normalizeBuyerOaResponse)
}

/** POST /api/buyer/oa/createOrder — 创建采购订单并提交 OA 审批 */
export function createBuyerOrder(data: CreateOrderRequest): Promise<CreateOrderResponse> {
  return apiClient.post<CreateOrderResponse>(apiEndpoints.buyer.createOrder, data)
}

/** POST /api/buyer/suppliers — 按产品查询可用供应商 */
export function searchBuyerSuppliers(data: SupplierSearchRequest): Promise<SupplierSearchResponse> {
  return apiClient.post<SupplierSearchResponse>(apiEndpoints.buyer.suppliers, data)
}

/** POST /api/buyer/suppliers/byProduct — 按品项+交期+价格+数量推荐供应商 */
export function searchBuyerSuppliersByProduct(
  data: SupplierByProductRequest
): Promise<SupplierByProductResponse> {
  return apiClient.post<SupplierByProductResponse>(apiEndpoints.buyer.suppliersByProduct, data)
}

/** 兼容 byKeyword 的 { items } / { Items } 与直接数组三种返回 */
function normalizeSupplierKeywordResponse(data: unknown): SupplierKeywordItem[] {
  if (Array.isArray(data)) return data as SupplierKeywordItem[]
  if (data && typeof data === 'object') {
    const record = data as Record<string, unknown>
    const nested = record.items ?? record.Items ?? record.result
    if (Array.isArray(nested)) return nested as SupplierKeywordItem[]
  }
  return []
}

/** GET /api/buyer/suppliers/byKeyword — 按名称或代码模糊查询供应商 */
export function searchBuyerSuppliersByKeyword(keyword: string): Promise<SupplierKeywordItem[]> {
  const search = new URLSearchParams()
  search.set('keyword', keyword)
  return apiClient
    .get<unknown>(`${apiEndpoints.buyer.suppliersByKeyword}?${search.toString()}`)
    .then(normalizeSupplierKeywordResponse)
}

/** POST /api/buyer/categories — 采购品类查询 */
export function lookupBuyerCategories(data?: CategoryLookupRequest): Promise<CategoryItem[]> {
  return apiClient.post<CategoryItem[]>(apiEndpoints.buyer.categories, data ?? {})
}

/** POST /api/buyer/history — 采购履约历史（按 SKU 汇总） */
export function getBuyerHistory(params?: HistorySearchParams): Promise<BuyerHistorySku[]> {
  return apiClient.post<BuyerHistorySku[]>(
    apiEndpoints.buyer.history,
    buildHistoryRequestBody(params),
  )
}
