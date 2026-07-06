import { apiClient } from './client'
import { apiEndpoints } from './endpoints'
import type {
  BranchItem,
  BranchSearchRequest,
  CustomerItem,
  CustomerSearchRequest,
  DistributorItem,
  DistributorSearchRequest,
} from '@/types/api'

/** 合并并发基础数据请求，避免 Strict Mode 二次挂载重复调用 */
const basedataInflight = new Map<string, Promise<unknown>>()

function basedataCacheKey(prefix: string, data?: object): string {
  if (!data || Object.keys(data).length === 0) return prefix
  return `${prefix}:${JSON.stringify(data)}`
}

function loadBasedataDeduped<T>(cacheKey: string, fetcher: () => Promise<T>): Promise<T> {
  const existing = basedataInflight.get(cacheKey)
  if (existing) return existing as Promise<T>

  const promise = fetcher().catch((err) => {
    basedataInflight.delete(cacheKey)
    throw err
  })
  basedataInflight.set(cacheKey, promise)
  return promise
}

/** POST /api/distributors — 经销商（公司）查询 */
export function searchDistributors(data?: DistributorSearchRequest): Promise<DistributorItem[]> {
  const cacheKey = basedataCacheKey('distributors', data)
  return loadBasedataDeduped(cacheKey, () =>
    apiClient.post<DistributorItem[]>(apiEndpoints.basedata.distributors, data ?? {}),
  )
}

/** POST /api/branches — 经销商户头查询 */
export function searchBranches(data?: BranchSearchRequest): Promise<BranchItem[]> {
  const cacheKey = basedataCacheKey('branches', data)
  return loadBasedataDeduped(cacheKey, () =>
    apiClient.post<BranchItem[]>(apiEndpoints.basedata.branches, data ?? {}),
  )
}

/** POST /api/customers — 酒店（客户）查询 */
export function searchCustomers(data?: CustomerSearchRequest): Promise<CustomerItem[]> {
  const cacheKey = basedataCacheKey('customers', data)
  return loadBasedataDeduped(cacheKey, () =>
    apiClient.post<CustomerItem[]>(apiEndpoints.basedata.customers, data ?? {}),
  )
}
