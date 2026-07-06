/** 基础数据 ID 统一转字符串，避免大整数在 JSON/Number 中丢精度 */
export function normalizeBasedataId(raw: unknown): string {
  if (raw == null || raw === '') return ''
  return String(raw)
}

/** 规范化经销商（公司）项，供前端下拉使用 */
export function normalizeDistributorItem(item: Record<string, unknown>) {
  return {
    Id: normalizeBasedataId(item.Id ?? item.id),
    Name: String(item.Name ?? item.name ?? ''),
    ShortName: String(item.ShortName ?? item.shortName ?? ''),
    Code: String(item.Code ?? item.code ?? ''),
    CompanyId: normalizeBasedataId(item.CompanyId ?? item.companyId),
  }
}

/** 规范化经销商户头项 */
export function normalizeBranchItem(item: Record<string, unknown>) {
  return {
    Id: normalizeBasedataId(item.Id ?? item.id),
    Name: String(item.Name ?? item.name ?? ''),
    ShortName: String(item.ShortName ?? item.shortName ?? ''),
  }
}

/** 规范化酒店（客户）项 */
export function normalizeCustomerItem(item: Record<string, unknown>) {
  return {
    Id: normalizeBasedataId(item.Id ?? item.id),
    Name: String(item.Name ?? item.name ?? ''),
    ShortName: String(item.ShortName ?? item.shortName ?? ''),
  }
}
