import type { MobileKpiKind, ProcurementOaPreviewOutcome, WorkbenchRole } from '../types/shortage'

/** 供 useMatch 使用的路由模式（相对站点根路径） */
export const workbenchRoutePatterns = {
  home: '/:role',
  skuDetails: '/:role/sku/:sku/details',
} as const

export type SkuPageSearchParams = {
  readOnly?: boolean
  headerLabel?: string
  oaPreview?: ProcurementOaPreviewOutcome
  /** OA 审批单号，用于消息详情页定位接口数据 */
  billNo?: string
  /** OA 审批计划 Id，驳回重新提交时作为 SourceId */
  sourceId?: string
}

export type HomePageSearchParams = {
  /** URL 中的访问令牌（优先） */
  token?: string
  /** 兼容旧参数名 */
  tokenPlus?: string
}

function buildSkuSearch(params?: SkuPageSearchParams): string {
  if (!params) return ''
  const search = new URLSearchParams()
  if (params.readOnly) search.set('readOnly', '1')
  if (params.headerLabel) search.set('headerLabel', params.headerLabel)
  if (params.oaPreview) search.set('oaPreview', params.oaPreview)
  if (params.billNo) search.set('billNo', params.billNo)
  if (params.sourceId) search.set('sourceId', params.sourceId)
  const qs = search.toString()
  return qs ? `?${qs}` : ''
}

export const workbenchPaths = {
  root: '/',
  rolePick: '/role-pick',
  home: (role: WorkbenchRole) => `/${role}`,
  tasks: (role: WorkbenchRole) => `/${role}/tasks`,
  kpi: (role: WorkbenchRole, kind: MobileKpiKind) => `/${role}/kpi/${kind}`,
  sku: (role: WorkbenchRole, sku: string, params?: SkuPageSearchParams) =>
    `/${role}/sku/${encodeURIComponent(sku)}${buildSkuSearch(params)}`,
  skuDetails: (role: WorkbenchRole, sku: string, params?: SkuPageSearchParams) =>
    `/${role}/sku/${encodeURIComponent(sku)}/details${buildSkuSearch(params)}`,
}

export function parseHomePageSearch(search: string): HomePageSearchParams {
  const params = new URLSearchParams(search)
  const token = params.get('token')
  const tokenPLUS = params.get('tokenPLUS')
  return {
    token: token ?? tokenPLUS ?? undefined,
    tokenPlus: tokenPLUS ?? undefined,
  }
}

/** 从 URL 查询参数读取访问令牌 */
export function getUrlAccessToken(search: string): string | undefined {
  return parseHomePageSearch(search).token
}

export function parseSkuPageSearch(search: string): SkuPageSearchParams {
  const params = new URLSearchParams(search)
  const oaPreview = params.get('oaPreview')
  const billNo = params.get('billNo')
  const sourceId = params.get('sourceId')
  return {
    readOnly: params.get('readOnly') === '1',
    headerLabel: params.get('headerLabel') ?? undefined,
    oaPreview:
      oaPreview === 'approved' || oaPreview === 'rejected' ? oaPreview : undefined,
    billNo: billNo?.trim() || undefined,
    sourceId: sourceId?.trim() || undefined,
  }
}

export function isWorkbenchRole(value: string | undefined): value is WorkbenchRole {
  return value === 'ops' || value === 'sales' || value === 'procurement'
}

export function isMobileKpiKind(value: string | undefined): value is MobileKpiKind {
  return value === 'shortage' || value === 'submitted' || value === 'logistics'
}
