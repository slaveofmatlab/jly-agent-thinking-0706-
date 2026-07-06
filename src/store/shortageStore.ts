import { create } from 'zustand'
import {
  getBuyerTodo,
  getBuyerOa,
  getSalesToday,
  createBuyerOrder,
  mapTodoItemsToShortageOrders,
  mapBuyerOaToShortageOrders,
} from '@/api'
import { mapSalesTodayToShortageOrders } from '@/api/mappers/mapSalesTodayToShortage'
import {
  findBuyerOaPlan,
  mapPlanStatusToOaPreviewOutcome,
  resolveOaRejectReason,
} from '../utils/procurementOaDetail'
import { getDefaultBuyerOaDateRange } from '../utils/buyerOa'
import type {
  ActivityEvent,
  MobileAgentPhase,
  MobileChatMessage,
  MobileOnboardingPhase,
  ProcurementOaPreviewOutcome,
  ProcurementFulfillmentDetail,
  FulfillmentDataPanelState,
  SalesHotelDataPanelState,
  ShortagePO,
  SubmitProcurementPayload,
  SubmitProcurementSkuBatchPayload,
  WorkbenchRole,
  MobileKpiKind,
  MobileSecondaryView,
  MobileFavoriteQuickPhrase,
} from '../types/shortage'
import { appendAgentReply } from '../utils/mobileChatReplies'
import { MOBILE_SUGGESTED_QUESTIONS, ROLE_LABEL, getRoleOpeningLines } from '../utils/mobileAgentSummary'
import type {
  MobileProcurementQuickView,
  MobileSalesQuickView,
} from '../utils/mobileQuickActions'
import { SALES_HOTEL_CMD_PREFIX, salesHotelReplyForCommand } from '../utils/mobileSalesHotelData'
import {
  procurementListSortForModule,
  procurementModuleToQuickView,
  procurementModuleToSecondaryView,
} from '../utils/mobileProcurementModules'
import { isMobileSecondaryViewAllowed } from '../utils/mobileSecondaryViews'
import {
  applyBackendLogisticsRouting,
  ensureLineSuppliers,
  getLinesAwaitingSupplierPoSubmit,
  recomputeLineStatus,
  type ProcurementListSort,
} from '../utils/shortageAggregations'
import { isAuthenticated } from '../utils/authStorage'
import {
  OA_NOTIFY_PREVIEW_REJECT_REASON,
  OA_NOTIFY_PREVIEW_SKU,
} from '../constants/oaNotifyPreview'
import { getDemoOaProgressOrders, getDemoShortageOrders, resolveOaProgressOrders } from '../mocks/demoShortageOrders'
import { buildOaNotifyPreviewOrders } from '../mocks/oaNotifyPreviewOrders'
import {
  calcProcurementLineAmount,
  groupLinesForCreateOrder,
  mergeProcurementLocalDrafts,
  resolveSupplierIdForLine,
  validateSavedProcurementDraftLine,
} from '../utils/procurementLocalDraft'
import { validateProcurementSkuSubmit, buildProcurementSkuOaSnapshots } from '../utils/validateProcurementSkuSubmit'
import type { SkuPageSearchParams } from '../routes/paths'
import {
  readFavoriteQuickPhrases,
  summarizeQuickPhrase,
  writeFavoriteQuickPhrases,
} from '../utils/mobileFavoriteQuickPhrases'

const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

const nowTime = () =>
  new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
  })

function cloneOrders(orders: ShortagePO[]): ShortagePO[] {
  return orders.map((po) => ({
    ...po,
    lines: po.lines.map((l) => ({ ...l, recommendedSuppliers: [...l.recommendedSuppliers] })),
  }))
}

export interface ShortageState {
  workbenchOpen: boolean
  role: WorkbenchRole
  orders: ShortagePO[]
  /** 接口同步的缺货基线，用于退出页面时丢弃本地草稿 */
  serverOrders: ShortagePO[]
  /** 今日缺货接口加载中（采购/销售） */
  todayShortageLoading: boolean
  /** 首页 KPI 卡片数据加载中（切换视图后保持至数据就绪） */
  homeCardLoading: boolean
  /** 今日缺货接口错误信息 */
  todayShortageError: string | null
  /** OA 进度查询数据（来自 /api/buyer/oa） */
  oaProgressOrders: ShortagePO[]
  oaProgressLoading: boolean
  /** OA 列表日期筛选 */
  buyerOaStartDate: string
  buyerOaEndDate: string
  /** OA 消息详情页：当前审批单号与驳回原因 */
  procurementOaBillNo: string | null
  /** OA 消息详情页：原审批计划 Id（驳回重新提交 SourceId） */
  procurementOaSourceId: string | null
  procurementOaRejectReason: string | null
  oaDetailLoading: boolean
  selectedTaskLineId: string | null
  activityEvents: ActivityEvent[]
  generatePoLineId: string | null
  toast: string | null
  signoffTimerId: ReturnType<typeof setInterval> | null
  mobileChatMessages: MobileChatMessage[]
  activeTaskLineId: string | null
  mobileAgentPhase: MobileAgentPhase
  mobileOnboardingPhase: MobileOnboardingPhase
  /** 首页会话是否已完成首次初始化（用于过场动画） */
  workbenchEntranceReady: boolean
  /** 正在执行 activateWorkbenchHome 的初始化阶段 */
  workbenchHomeInitializing: boolean
  /** 切换视图等场景手动触发过场动画 */
  workbenchSplashActive: boolean
  mobileDashboardOpen: boolean
  mobileKpiDetailKind: MobileKpiKind | null
  mobileTaskListOpen: boolean
  mobileSalesHotelOverviewOpen: boolean
  mobileTaskDisplayIndex: number
  expandedSku: string | null
  procurementActiveSku: string | null
  procurementSkuReadOnly: boolean
  procurementSkuHeaderLabel: string | null
  /** 采购 SKU 页内是否展示酒店 PO 明细子视图 */
  procurementSkuDetailOpen: boolean
  mobileChatScrollTop: number
  mobileChatRestoreScrollOnNextMount: boolean
  procurementOaPreview: ProcurementOaPreviewOutcome | null
  procurementListSort: ProcurementListSort | null
  mobileSalesQuickView: MobileSalesQuickView | null
  mobileProcurementQuickView: MobileProcurementQuickView | null
  mobileChatScrollToTopNonce: number
  salesHistoryOpen: boolean
  /** 从历史订单返回时应恢复的二级页（如从酒店总览进入历史订单） */
  salesHistoryReturnView: MobileSecondaryView | null
  procurementOverviewOpen: boolean
  /** 二级功能页（对话外滑入） */
  mobileSecondaryView: MobileSecondaryView | null
  /** 二级页内：运营履约面板状态（品类/品项 drill-down） */
  secondaryFulfillmentPanel: FulfillmentDataPanelState | null
  /** 二级页内：销售按酒店面板状态（酒店 drill-down） */
  secondarySalesHotelPanel: SalesHotelDataPanelState | null
  /** 用户收藏的快捷用语（按角色） */
  mobileFavoriteQuickPhrases: Record<WorkbenchRole, MobileFavoriteQuickPhrase[]>
  /** 采购工作流轮播当前页（处理缺货 / 提交订单），跨页面返回时保持 */
  procurementWorkflowSlide: 'shortage' | 'submit'
  /** 采购对话顶栏：缺货处理面板是否折叠 */
  procurementDockCollapsed: boolean
  /** 采购履约总览 · 当前打开的品项 PO 明细 */
  procurementFulfillmentDetail: ProcurementFulfillmentDetail | null

  openWorkbench: () => void
  closeWorkbench: () => void
  setRole: (role: WorkbenchRole) => void
  selectTaskLine: (lineId: string | null) => void
  setExpandedSku: (sku: string | null) => void
  openProcurementSkuPage: (sku: string, options?: SkuPageSearchParams & { openDetails?: boolean }) => void
  openProcurementSkuDetails: () => void
  closeProcurementSkuDetails: () => void
  setMobileChatScrollTop: (top: number) => void
  closeProcurementSkuPage: (options?: { returnToOaList?: boolean }) => void
  /** 关闭 SKU 页并回到 OA 进度列表 */
  returnToProcurementOaList: () => void
  /** 加载 OA 审批消息详情（对接 /api/buyer/oa） */
  loadProcurementOaDetail: (params: {
    sku: string
    billNo?: string
    outcome?: ProcurementOaPreviewOutcome
  }) => Promise<boolean>
  enterProcurementOaNotifyPreview: (outcome: ProcurementOaPreviewOutcome) => Promise<boolean>
  loadTodayShortages: () => Promise<void>
  setBuyerOaDateRange: (startDate: string, endDate: string) => void
  loadBuyerOaProgress: () => Promise<void>
  submitProcurementLine: (lineId: string, payload: SubmitProcurementPayload) => void
  submitProcurementSkuBatch: (payload: SubmitProcurementSkuBatchPayload) => boolean
  submitProcurementSkuOaBatch: (payload: SubmitProcurementSkuBatchPayload) => Promise<boolean>
  submitSupplierProcurementBatch: (supplierName: string) => Promise<boolean>
  clearProcurementLocalDrafts: () => void
  submitOaApproval: (lineId: string) => void
  submitOaApprovalBatch: (lineIds: string[], productName: string, options?: { silent?: boolean }) => void
  receiveOaApproval: (lineId: string, status: 'approved' | 'rejected') => void
  confirmProcurementToErp: (lineId: string) => void
  applySignoff: (lineId: string, qty?: number) => void
  startSignoffMock: () => void
  stopSignoffMock: () => void
  pushActivity: (event: Omit<ActivityEvent, 'id' | 'timestamp'>) => void
  setToast: (msg: string | null, options?: { persist?: boolean }) => void
  resetMobileAgentSession: () => void
  appendMobileChat: (msg: Omit<MobileChatMessage, 'id' | 'timestamp'>) => void
  replaceLastThinkingMessage: () => void
  patchSalesHotelPanelMessage: (
    messageId: string,
    content: string,
    panel: SalesHotelDataPanelState
  ) => void
  setActiveTask: (lineId: string | null) => void
  setMobileAgentPhase: (phase: MobileAgentPhase) => void
  setMobileTaskDisplayIndex: (index: number) => void
  setMobileOnboardingPhase: (phase: MobileOnboardingPhase) => void
  finishMobileActivation: () => void
  /** 切换视图时触发过场动画 */
  requestWorkbenchSplash: () => void
  /** 初始化首页会话并异步拉取缺货数据 */
  activateWorkbenchHome: () => Promise<void>
  returnToRolePick: () => void
  openMobileDashboardSheet: () => void
  closeMobileDashboardSheet: () => void
  openMobileKpiDetailSheet: (kind: MobileKpiKind) => void
  closeMobileKpiDetailSheet: () => void
  openMobileTaskListSheet: () => void
  closeMobileTaskListSheet: () => void
  openMobileSalesHotelOverview: () => void
  closeMobileSalesHotelOverview: () => void
  setProcurementListSort: (sort: ProcurementListSort | null) => void
  setProcurementWorkflowSlide: (slide: 'shortage' | 'submit') => void
  setMobileSalesQuickView: (view: MobileSalesQuickView | null) => void
  setMobileProcurementQuickView: (view: MobileProcurementQuickView) => void
  bumpMobileChatScrollToTop: () => void
  openSalesHistory: () => void
  closeSalesHistory: () => void
  returnFromSalesHistory: () => void
  openProcurementOverview: () => void
  closeProcurementOverview: () => void
  openMobileSecondaryView: (
    view: MobileSecondaryView,
    options?: {
      fulfillmentDetail?: ProcurementFulfillmentDetail | null
      role?: WorkbenchRole
    }
  ) => void
  closeMobileSecondaryView: () => void
  returnToMobileAgentChat: () => void
  setSecondaryFulfillmentPanel: (panel: FulfillmentDataPanelState | null) => void
  setSecondarySalesHotelPanel: (panel: SalesHotelDataPanelState | null) => void
  toggleProcurementDockCollapsed: () => void
  setProcurementDockCollapsed: (collapsed: boolean) => void
  setProcurementModule: (
    module: import('../utils/mobileProcurementModules').ProcurementModuleId,
    options?: {
      expand?: boolean
      openSecondary?: boolean
      fulfillmentDetail?: ProcurementFulfillmentDetail | null
    }
  ) => void
  setProcurementFulfillmentDetail: (detail: ProcurementFulfillmentDetail | null) => void
  openProcurementFulfillmentDetail: (detail: ProcurementFulfillmentDetail) => void
  closeProcurementFulfillmentDetail: () => void
  addMobileFavoriteQuickPhrase: (message: string) => boolean
  removeMobileFavoriteQuickPhrase: (id: string) => void
}

function patchLine(
  orders: ShortagePO[],
  lineId: string,
  patch: Partial<ShortagePO['lines'][0]>
): ShortagePO[] {
  return orders.map((po) => ({
    ...po,
    lines: po.lines.map((line) => {
      if (line.id !== lineId) return line
      const merged = ensureLineSuppliers({ ...line, ...patch })
      return recomputeLineStatus(merged)
    }),
  }))
}

function findLine(orders: ShortagePO[], lineId: string) {
  for (const po of orders) {
    const line = po.lines.find((l) => l.id === lineId)
    if (line) return { line, po }
  }
  return null
}

/** OA 进度页保存时，在待办 orders 中按 lineId / todoDetailId 定位需更新的行 */
function resolveTodoLineIdForPatch(
  orders: ShortagePO[],
  lineId: string,
  todoDetailId?: number
): string {
  if (findLine(orders, lineId)) return lineId
  if (todoDetailId != null && todoDetailId > 0) {
    for (const po of orders) {
      const line = po.lines.find((l) => l.todoDetailId === todoDetailId)
      if (line) return line.id
    }
  }
  return lineId
}

function getProcurementSubmitFallbackOrders(state: ShortageState): ShortagePO[] | undefined {
  return state.procurementListSort === 'oa' || state.procurementOaPreview != null
    ? state.oaProgressOrders
    : undefined
}

/** 将缺货处理表单写入待办 orders，并同步 OA 来源行的关键字段 */
function applyProcurementSkuBatchToOrders(
  payload: SubmitProcurementSkuBatchPayload,
  orders: ShortagePO[],
  fallbackOrders?: ShortagePO[]
): { orders: ShortagePO[]; productName: string; patchedCount: number } {
  const { sku, rows } = payload
  let nextOrders = orders
  let productName = ''
  let patchedCount = 0
  const notifiedAt = new Date().toISOString()

  for (const row of rows) {
    const found =
      findLine(nextOrders, row.lineId) ??
      (fallbackOrders ? findLine(fallbackOrders, row.lineId) : null)
    if (!found || found.line.sku !== sku) continue

    const { line } = found
    productName = line.productName
    const patchLineId = resolveTodoLineIdForPatch(nextOrders, row.lineId, line.todoDetailId)
    const sourceMeta = {
      ...(line.branchId != null && line.branchId > 0 ? { branchId: line.branchId } : {}),
      ...(line.todoDetailId > 0 ? { todoDetailId: line.todoDetailId } : {}),
      ...(line.productId > 0 ? { productId: line.productId } : {}),
      ...(line.unitId != null ? { unitId: line.unitId } : {}),
      ...(line.customerId != null ? { customerId: line.customerId } : {}),
      ...(line.sedoId != null ? { sedoId: line.sedoId } : {}),
      ...(line.sedoBillNo ? { sedoBillNo: line.sedoBillNo } : {}),
      ...(line.sNo != null ? { sNo: line.sNo } : {}),
      ...(line.oaApprovalPlanId != null && line.oaApprovalPlanId > 0
        ? { oaApprovalPlanId: line.oaApprovalPlanId }
        : {}),
    }

    if (row.fulfillmentMode === 'defer') {
      const price = row.price!
      const supplierName = row.supplierName!.trim()
      const selectedSupplierId =
        row.selectedSupplierId?.trim() ||
        (row.supplierId != null && row.supplierId > 0 ? String(row.supplierId) : '')
      const supplierId = row.supplierId ?? 0
      nextOrders = patchLine(nextOrders, patchLineId, {
        ...sourceMeta,
        procurementOutcome: 'not_satisfied',
        fulfillmentMethod: 'defer',
        procurementMode: 'normal',
        actualFulfillQty: row.actualFulfillQty,
        supplierName,
        selectedSupplierId,
        supplierId,
        salesNote: row.remark?.trim() ?? '',
        amount: calcProcurementLineAmount(price, row.actualFulfillQty),
        procurementPrice: price,
        eta: row.eta!,
        deliveryMethod: row.deliveryMethod ?? 'warehouse',
        logisticsTrackingNo:
          row.deliveryMethod === 'direct' ? (row.logisticsTrackingNo?.trim() ?? '') : '',
        oaApprovalStatus: 'none',
        oaRequestNo: '',
        procurementDraftNo: '',
        procurementConfirmed: false,
        procurementLocalDraft: true,
        salesOutboundType: 'backorder',
        salesOutboundNo: line.salesOutboundNo || `SO-B-${Date.now().toString().slice(-8)}`,
        salesProcurementNotifiedAt: notifiedAt,
      })
      patchedCount += 1
      continue
    }

    const supplierName = row.supplierName!.trim()
    const selectedSupplierId =
      row.selectedSupplierId?.trim() ||
      (row.supplierId != null && row.supplierId > 0 ? String(row.supplierId) : '')
    const supplierId = row.supplierId ?? 0
    nextOrders = patchLine(nextOrders, patchLineId, {
      ...sourceMeta,
      procurementOutcome: 'satisfied',
      fulfillmentMethod: 'satisfied',
      procurementMode: 'urgent',
      actualFulfillQty: row.actualFulfillQty,
      supplierName,
      selectedSupplierId,
      supplierId,
      salesNote: row.remark?.trim() ?? '',
      procurementPrice: row.price!,
      amount: calcProcurementLineAmount(row.price!, row.actualFulfillQty),
      eta: row.eta!,
      deliveryMethod: row.deliveryMethod ?? 'warehouse',
      logisticsTrackingNo:
        row.deliveryMethod === 'direct' ? (row.logisticsTrackingNo?.trim() ?? '') : '',
      oaApprovalStatus: 'none',
      oaRequestNo: '',
      procurementDraftNo: '',
      procurementConfirmed: false,
      procurementLocalDraft: true,
      salesProcurementNotifiedAt: notifiedAt,
    })
    patchedCount += 1
  }

  return { orders: nextOrders, productName, patchedCount }
}

/** 根据表单填写的供应商名称解析后端 SupplierId */
function resolveSupplierIdFromName(line: ShortagePO['lines'][0], supplierName: string): number {
  return resolveSupplierIdForLine({ ...line, supplierName: supplierName.trim() }) ?? 0
}

/** 销售今日数据加载后刷新按酒店面板（保留当前 drill-down 层级） */
function refreshSalesHotelPanelAfterLoad(get: () => ShortageState) {
  const { role, mobileSecondaryView, secondarySalesHotelPanel } = get()
  if (role !== 'sales' || mobileSecondaryView !== 'sales_hotel') return

  const command =
    secondarySalesHotelPanel?.level === 'hotel'
      ? `${SALES_HOTEL_CMD_PREFIX}hotel:${encodeURIComponent(secondarySalesHotelPanel.hotelKey)}`
      : `${SALES_HOTEL_CMD_PREFIX}open`
  const reply = salesHotelReplyForCommand(command, get().orders)
  if (!reply) return

  get().setSecondarySalesHotelPanel(reply.panel)
}

/** 合并并发的 OA 进度请求，按日期区间去重 */
const oaProgressInflight = new Map<string, Promise<void>>()
/** 合并并发的 OA 详情请求 */
let oaDetailInflight: Promise<boolean> | null = null

function getTodayShortageCacheKey(role: WorkbenchRole): string {
  if (role === 'sales') return 'sales-today'
  if (role === 'procurement') return 'buyer-todo'
  if (role === 'ops') return 'ops-today'
  return 'ops-skip'
}

/** 是否需要拉取今日缺货待办（销售/采购/运营首页均依赖 orders 驱动卡片与二级页） */
function shouldLoadTodayShortages(role: WorkbenchRole): boolean {
  return role === 'sales' || role === 'procurement' || role === 'ops'
}

type TodayShortageSyncSource = 'api' | 'demo' | 'demo-fallback'

function buildTodayShortageSyncMessage(
  role: WorkbenchRole,
  orders: ShortagePO[],
  source: TodayShortageSyncSource,
): string {
  const prefix =
    source === 'api'
      ? '今日缺货已同步'
      : source === 'demo'
        ? '已加载演示缺货数据'
        : '接口暂不可用，已加载演示缺货数据'

  if (role === 'sales') {
    const hotelCount = new Set(orders.map((po) => po.customerName)).size
    const lineCount = orders.reduce((sum, po) => sum + po.lines.length, 0)
    return `${prefix}：${hotelCount} 家酒店，${lineCount} 条明细`
  }

  const skuCount = new Set(orders.flatMap((po) => po.lines.map((line) => line.sku))).size
  const poCount = orders.reduce((sum, po) => sum + po.lines.length, 0)
  return `${prefix}：${skuCount} 个 SKU、${poCount} 条 PO 待处理`
}

/** 合并并发的今日缺货请求（采购/运营共用 buyer-todo） */
let todayShortageInflight = new Map<string, Promise<void>>()

/** 自动隐藏 toast 的定时器 */
let toastHideTimer: ReturnType<typeof setTimeout> | null = null

export const useShortageStore = create<ShortageState>((set, get) => ({
  workbenchOpen: false,
  role: 'ops',
  orders: [],
  serverOrders: [],
  todayShortageLoading: false,
  homeCardLoading: false,
  todayShortageError: null,
  oaProgressOrders: [],
  oaProgressLoading: false,
  buyerOaStartDate: getDefaultBuyerOaDateRange().startDate,
  buyerOaEndDate: getDefaultBuyerOaDateRange().endDate,
  procurementOaBillNo: null,
  procurementOaSourceId: null,
  procurementOaRejectReason: null,
  oaDetailLoading: false,
  selectedTaskLineId: null,
  activityEvents: [],
  generatePoLineId: null,
  toast: null,
  signoffTimerId: null,
  mobileChatMessages: [],
  activeTaskLineId: null,
  mobileAgentPhase: 'idle',
  mobileOnboardingPhase: 'role_pick',
  workbenchEntranceReady: false,
  workbenchHomeInitializing: false,
  workbenchSplashActive: false,
  mobileDashboardOpen: false,
  mobileKpiDetailKind: null,
  mobileTaskListOpen: false,
  mobileSalesHotelOverviewOpen: false,
  mobileTaskDisplayIndex: 0,
  expandedSku: null,
  procurementActiveSku: null,
  procurementSkuReadOnly: false,
  procurementSkuHeaderLabel: null,
  procurementSkuDetailOpen: false,
  procurementOaPreview: null,
  procurementListSort: null,
  mobileSalesQuickView: null,
  mobileProcurementQuickView: null,
  mobileChatScrollTop: 0,
  mobileChatRestoreScrollOnNextMount: false,
  mobileChatScrollToTopNonce: 0,
  salesHistoryOpen: false,
  salesHistoryReturnView: null,
  procurementOverviewOpen: false,
  mobileSecondaryView: null,
  secondaryFulfillmentPanel: null,
  secondarySalesHotelPanel: null,
  mobileFavoriteQuickPhrases: readFavoriteQuickPhrases(),
  procurementWorkflowSlide: 'shortage',
  procurementDockCollapsed: false,
  procurementFulfillmentDetail: null,

  openWorkbench: () => {
    const { signoffTimerId } = get()
    if (!signoffTimerId) get().startSignoffMock()
    set({ workbenchOpen: true })
  },

  closeWorkbench: () => {
    get().stopSignoffMock()
    set({
      workbenchOpen: false,
      generatePoLineId: null,
      selectedTaskLineId: null,
      mobileOnboardingPhase: 'role_pick',
      mobileDashboardOpen: false,
      mobileKpiDetailKind: null,
      mobileTaskListOpen: false,
      mobileSalesHotelOverviewOpen: false,
      mobileChatMessages: [],
      activeTaskLineId: null,
      mobileAgentPhase: 'idle',
      mobileTaskDisplayIndex: 0,
      expandedSku: null,
      procurementActiveSku: null,
      procurementSkuReadOnly: false,
      procurementSkuHeaderLabel: null,
      procurementSkuDetailOpen: false,
      procurementOaPreview: null,
      procurementOaBillNo: null,
      procurementOaSourceId: null,
      procurementOaRejectReason: null,
      procurementListSort: null,
      mobileSalesQuickView: null,
      mobileProcurementQuickView: null,
      mobileChatScrollTop: 0,
      mobileChatRestoreScrollOnNextMount: false,
      salesHistoryOpen: false,
      procurementOverviewOpen: false,
      mobileSecondaryView: null,
      secondaryFulfillmentPanel: null,
      secondarySalesHotelPanel: null,
      procurementDockCollapsed: false,
      procurementFulfillmentDetail: null,
    })
  },

  setRole: (role) => {
    // 角色未变化时：仅在无数据时补拉，避免重复重置会话
    if (get().role === role) {
      if (get().orders.length === 0 && shouldLoadTodayShortages(role)) {
        get().loadTodayShortages()
      }
      return
    }
    set({
      role,
      selectedTaskLineId: null,
      mobileChatMessages: [],
      activeTaskLineId: null,
      mobileAgentPhase: 'idle',
      mobileTaskDisplayIndex: 0,
      expandedSku: null,
      procurementActiveSku: null,
      procurementSkuReadOnly: false,
      procurementSkuHeaderLabel: null,
      procurementSkuDetailOpen: false,
      procurementOaPreview: null,
      procurementOaBillNo: null,
      procurementOaSourceId: null,
      procurementOaRejectReason: null,
      procurementListSort: null,
      mobileSalesQuickView: null,
      mobileProcurementQuickView: null,
      mobileChatScrollTop: 0,
      mobileChatRestoreScrollOnNextMount: false,
      salesHistoryOpen: false,
      procurementOverviewOpen: false,
      mobileSecondaryView: null,
      secondaryFulfillmentPanel: null,
      secondarySalesHotelPanel: null,
      procurementDockCollapsed: false,
      procurementFulfillmentDetail: null,
      orders: [],
      todayShortageLoading: shouldLoadTodayShortages(role),
      homeCardLoading: shouldLoadTodayShortages(role),
      todayShortageError: null,
    })
  },

  selectTaskLine: (lineId) => set({ selectedTaskLineId: lineId }),
  setExpandedSku: (sku) => set({ expandedSku: sku }),

  openProcurementSkuPage: (sku, options) => {
    const threadEl = document.querySelector('.platform-mobile .mobile-chat-thread')
    const scrollTop =
      threadEl instanceof HTMLElement ? threadEl.scrollTop : get().mobileChatScrollTop
    set({
      procurementActiveSku: sku,
      procurementSkuReadOnly: options?.readOnly ?? false,
      procurementSkuHeaderLabel: options?.headerLabel ?? null,
      procurementSkuDetailOpen: options?.openDetails ?? false,
      procurementOaPreview: options?.oaPreview ?? null,
      procurementOaBillNo: options?.billNo ?? null,
      procurementOaSourceId: options?.sourceId ?? null,
      expandedSku: null,
      mobileChatScrollTop: scrollTop,
      mobileChatRestoreScrollOnNextMount: true,
    })
  },

  openProcurementSkuDetails: () => set({ procurementSkuDetailOpen: true }),

  closeProcurementSkuDetails: () => set({ procurementSkuDetailOpen: false }),

  closeProcurementSkuPage: (options) => {
    const wasPreview = get().procurementOaPreview != null
    if (wasPreview && options?.returnToOaList !== false) {
      void get().loadTodayShortages()
      get().returnToProcurementOaList()
      return
    }
    set({
      procurementActiveSku: null,
      procurementSkuReadOnly: false,
      procurementSkuHeaderLabel: null,
      procurementSkuDetailOpen: false,
      procurementOaPreview: null,
      procurementOaBillNo: null,
      procurementOaSourceId: null,
      procurementOaRejectReason: null,
      mobileChatRestoreScrollOnNextMount: true,
    })
  },

  returnToProcurementOaList: () => {
    set({
      procurementActiveSku: null,
      procurementSkuReadOnly: false,
      procurementSkuHeaderLabel: null,
      procurementSkuDetailOpen: false,
      procurementOaPreview: null,
      procurementOaBillNo: null,
      procurementOaSourceId: null,
      procurementOaRejectReason: null,
      mobileProcurementQuickView: 'oa',
      procurementListSort: 'oa',
      mobileChatRestoreScrollOnNextMount: true,
    })
    void get().loadBuyerOaProgress()
  },

  setMobileChatScrollTop: (top) => set({ mobileChatScrollTop: top }),

  enterProcurementOaNotifyPreview: async (outcome) => {
    const oaStatus = outcome === 'approved' ? 'approved' : 'rejected'
    const orders = cloneOrders(buildOaNotifyPreviewOrders(oaStatus))
    set({
      oaProgressOrders: orders,
      role: 'procurement',
      selectedTaskLineId: null,
      mobileChatMessages: [],
      activeTaskLineId: null,
      mobileAgentPhase: 'idle',
      mobileOnboardingPhase: 'ready',
      mobileDashboardOpen: false,
      mobileKpiDetailKind: null,
      mobileTaskListOpen: false,
      mobileSalesHotelOverviewOpen: false,
      mobileTaskDisplayIndex: 0,
      expandedSku: null,
      procurementActiveSku: OA_NOTIFY_PREVIEW_SKU,
      procurementOaPreview: outcome,
      procurementOaBillNo: null,
      procurementOaSourceId: null,
      procurementOaRejectReason:
        outcome === 'rejected' ? OA_NOTIFY_PREVIEW_REJECT_REASON : null,
      procurementListSort: null,
      mobileSalesQuickView: null,
      mobileProcurementQuickView: null,
    })
    return true
  },

  loadProcurementOaDetail: ({ sku, billNo, outcome }) => {
    if (oaDetailInflight) return oaDetailInflight

    oaDetailInflight = (async () => {
      set({ oaDetailLoading: true })
      try {
        if (!isAuthenticated()) {
          throw new Error('未登录')
        }
        const { buyerOaStartDate, buyerOaEndDate } = get()
        const items = await getBuyerOa({ startDate: buyerOaStartDate, endDate: buyerOaEndDate })
        const plan = findBuyerOaPlan(items, sku, billNo)
        if (!plan) {
          get().setToast('未找到 OA 审批记录')
          return false
        }

        const previewOutcome = outcome ?? mapPlanStatusToOaPreviewOutcome(plan.Status)
        if (!previewOutcome) {
          get().setToast('该审批单仍在审批中')
        }

        const orders = cloneOrders(mapBuyerOaToShortageOrders([plan]))
        set({
          oaProgressOrders: orders,
          role: 'procurement',
          selectedTaskLineId: null,
          mobileChatMessages: [],
          activeTaskLineId: null,
          mobileAgentPhase: 'idle',
          mobileOnboardingPhase: 'ready',
          mobileDashboardOpen: false,
          mobileKpiDetailKind: null,
          mobileTaskListOpen: false,
          mobileSalesHotelOverviewOpen: false,
          mobileTaskDisplayIndex: 0,
          expandedSku: null,
          procurementActiveSku: sku,
          procurementOaPreview: previewOutcome,
          procurementOaBillNo: plan.BillNo,
          procurementOaSourceId: String(plan.Id),
          procurementOaRejectReason:
            previewOutcome === 'rejected' ? resolveOaRejectReason(plan) : null,
          procurementListSort: null,
          mobileSalesQuickView: null,
          mobileProcurementQuickView: null,
        })
        return true
      } catch {
        get().setToast('OA 详情加载失败，请稍后重试')
        return false
      } finally {
        oaDetailInflight = null
        set({ oaDetailLoading: false })
      }
    })()

    return oaDetailInflight
  },

  loadTodayShortages: () => {
    const role = get().role
    if (!shouldLoadTodayShortages(role)) {
      return Promise.resolve()
    }

    const cacheKey = getTodayShortageCacheKey(role)
    const existing = todayShortageInflight.get(cacheKey)
    if (existing) return existing

    const promise = (async () => {
      set({ todayShortageLoading: true, todayShortageError: null })
      const previousOrders = get().orders

      let orders: ShortagePO[]
      let syncMessage: string
      let syncSource: TodayShortageSyncSource

      try {
        if (!isAuthenticated()) {
          orders = cloneOrders(getDemoShortageOrders())
          syncSource = 'demo'
          syncMessage = buildTodayShortageSyncMessage(role, orders, syncSource)
        } else if (role === 'sales') {
          const hotels = await getSalesToday()
          orders = mapSalesTodayToShortageOrders(hotels)
          syncSource = 'api'
          syncMessage = buildTodayShortageSyncMessage(role, orders, syncSource)
        } else {
          const items = await getBuyerTodo()
          orders = applyBackendLogisticsRouting(mapTodoItemsToShortageOrders(items))
          syncSource = 'api'
          syncMessage = buildTodayShortageSyncMessage(role, orders, syncSource)
        }
      } catch {
        orders = cloneOrders(getDemoShortageOrders())
        syncSource = 'demo-fallback'
        syncMessage = '今日缺货同步失败，请稍后重试'
      }

      const cloned = cloneOrders(orders)
      const merged =
        role === 'procurement'
          ? mergeProcurementLocalDrafts(previousOrders, cloned)
          : cloned
      const syncFailed = syncSource === 'demo-fallback'
      set({
        orders: merged,
        serverOrders: cloned,
        todayShortageLoading: false,
        todayShortageError: syncFailed ? syncMessage : null,
        activityEvents: [
          {
            id: uid(),
            timestamp: nowTime(),
            actor: '系统',
            type: 'sync',
            content: syncFailed
              ? `${syncMessage}（当前展示演示数据）`
              : syncMessage,
          },
        ],
      })

      if (syncFailed) {
        get().setToast(syncMessage)
      }

      refreshSalesHotelPanelAfterLoad(get)
    })().finally(() => {
      todayShortageInflight.delete(cacheKey)
    })

    todayShortageInflight.set(cacheKey, promise)
    return promise
  },

  clearProcurementLocalDrafts: () => {
    set({ orders: cloneOrders(get().serverOrders) })
  },

  setBuyerOaDateRange: (startDate, endDate) => {
    set({ buyerOaStartDate: startDate, buyerOaEndDate: endDate })
  },

  loadBuyerOaProgress: () => {
    const { buyerOaStartDate, buyerOaEndDate } = get()
    const cacheKey = `${buyerOaStartDate}|${buyerOaEndDate}`
    const existing = oaProgressInflight.get(cacheKey)
    if (existing) return existing

    const promise = (async () => {
      set({ oaProgressLoading: true })
      let orders: ShortagePO[] = []

      try {
        if (isAuthenticated()) {
          try {
            const items = await getBuyerOa({ startDate: buyerOaStartDate, endDate: buyerOaEndDate })
            orders = resolveOaProgressOrders(mapBuyerOaToShortageOrders(items))
          } catch {
            // 接口不可用时静默回退演示数据，不打断列表展示
          }
        }
        if (orders.length === 0) {
          orders = cloneOrders(getDemoOaProgressOrders())
        }
        set({ oaProgressOrders: orders })
      } catch {
        set({ oaProgressOrders: cloneOrders(getDemoOaProgressOrders()) })
      } finally {
        oaProgressInflight.delete(cacheKey)
        set({ oaProgressLoading: false })
      }
    })()

    oaProgressInflight.set(cacheKey, promise)
    return promise
  },

  submitProcurementLine: (lineId, payload) => {
    const found = findLine(get().orders, lineId)
    if (!found) return
    const { line } = found

    if (payload.outcome === 'not_satisfied') {
      const orders = patchLine(get().orders, lineId, {
        procurementOutcome: 'not_satisfied',
        fulfillmentMethod: 'defer',
        supplierName: '',
        selectedSupplierId: '',
        supplierId: 0,
        amount: 0,
        procurementPrice: 0,
        eta: '',
        deliveryMethod: null,
        oaApprovalStatus: 'none',
        oaRequestNo: '',
        procurementDraftNo: '',
        procurementConfirmed: false,
        procurementLocalDraft: true,
        salesOutboundType: 'backorder',
        salesOutboundNo: line.salesOutboundNo || `SO-B-${Date.now().toString().slice(-8)}`,
        salesProcurementNotifiedAt: new Date().toISOString(),
      })
      set({ orders })
      get().pushActivity({
        actor: '采购',
        type: 'procurement',
        content: `${line.productName} 无法满足，已通知销售跟进延期`,
        ref: { sku: line.sku },
      })
      get().setToast('已标记为不满足，销售将收到延期通知')
      return
    }

    const supplierName = payload.supplierName?.trim() || line.supplierName
    const price = payload.price ?? line.procurementPrice
    const amount = Math.round(price * line.gap)
    const eta = payload.eta ?? ''
    const deliveryMethod = payload.deliveryMethod ?? 'warehouse'

    if (!supplierName || !eta) {
      get().setToast('请填写供应商与交期')
      return
    }

    const primary = ensureLineSuppliers(line).recommendedSuppliers[0]
    const orders = patchLine(get().orders, lineId, {
      procurementOutcome: 'satisfied',
      fulfillmentMethod: 'satisfied',
      supplierName,
      selectedSupplierId: primary?.id ?? 'custom',
      supplierId: resolveSupplierIdFromName(line, supplierName),
      procurementPrice: price,
      amount,
      eta,
      deliveryMethod,
      procurementMode: 'urgent',
      procurementLocalDraft: true,
      salesProcurementNotifiedAt: new Date().toISOString(),
    })
    set({ orders })
    get().pushActivity({
      actor: '采购',
      type: 'procurement',
      content: `${line.productName} 缺货处理已保存至本地：${supplierName} · ¥${amount.toLocaleString()} · ${eta}`,
    })
    get().setToast('已保存，请右滑至「提交采购订单」')
  },

  submitProcurementSkuBatch: (payload) => {
    const state = get()
    const fallbackOrders = getProcurementSubmitFallbackOrders(state)
    const validationError = validateProcurementSkuSubmit(payload, state.orders, fallbackOrders)
    if (validationError) {
      get().setToast(validationError)
      return false
    }

    const { orders, productName, patchedCount } = applyProcurementSkuBatchToOrders(
      payload,
      state.orders,
      fallbackOrders
    )
    if (patchedCount === 0) {
      get().setToast('缺货明细已失效，请刷新页面后重试')
      return false
    }

    set({ orders, procurementWorkflowSlide: 'submit' })

    get().pushActivity({
      actor: '采购',
      type: 'procurement',
      content: `${productName} · 缺货处理信息已保存至本地（${patchedCount} 个酒店 PO），待按供应商发起采购`,
      ref: { sku: payload.sku },
    })
    get().setToast('已保存，请右滑至「提交采购订单」')

    return true
  },

  submitProcurementSkuOaBatch: async (payload) => {
    const state = get()
    const fallbackOrders = getProcurementSubmitFallbackOrders(state)
    const { error, snapshots } = buildProcurementSkuOaSnapshots(
      payload,
      state.orders,
      fallbackOrders
    )
    if (error) {
      get().setToast(error)
      return false
    }
    if (snapshots.length === 0) {
      get().setToast('没有可提交的 OA 明细')
      return false
    }

    const { orders, productName, patchedCount } = applyProcurementSkuBatchToOrders(
      payload,
      state.orders,
      fallbackOrders
    )
    if (patchedCount === 0) {
      get().setToast('缺货明细已失效，请刷新页面后重试')
      return false
    }

    // 演示 SKU 走本地模拟审批
    if (payload.sku === OA_NOTIFY_PREVIEW_SKU) {
      const lineIds = snapshots.map((line) => line.id)
      set({ orders })
      get().submitOaApprovalBatch(lineIds, productName, { silent: true })
      get().setToast(`已重新提交 OA（${snapshots.length} 个酒店 PO）`)
      return true
    }

    const sourceId = payload.sourceId?.trim()
    if (!sourceId) {
      get().setToast('无法识别原 OA 审批单，请刷新后重试')
      return false
    }

    const groups = groupLinesForCreateOrder(snapshots)
    for (const group of groups) {
      if (!group.request.BranchId || !group.request.SupplierId || group.request.DetailIds.length === 0) {
        get().setToast('提交数据不完整，请检查供应商、价格与交期')
        return false
      }

      try {
        await createBuyerOrder({ ...group.request, SourceId: sourceId })
      } catch {
        get().setToast('提交采购订单失败，请稍后重试')
        return false
      }
    }

    set({
      orders,
      procurementOaPreview: null,
      procurementOaBillNo: null,
      procurementOaSourceId: null,
      procurementOaRejectReason: null,
    })
    await get().loadTodayShortages()
    void get().loadBuyerOaProgress()

    get().pushActivity({
      actor: '采购',
      type: 'procurement',
      content: `${productName} 已重新提交 OA（${snapshots.length} 个酒店 PO）`,
      ref: { sku: payload.sku },
    })
    get().setToast(`已重新提交 OA（${snapshots.length} 个酒店 PO）`)

    return true
  },

  submitSupplierProcurementBatch: async (supplierName) => {
    const trimmed = supplierName.trim()
    const awaiting = getLinesAwaitingSupplierPoSubmit(get().orders).filter(
      (line) => line.supplierName?.trim() === trimmed
    )
    if (awaiting.length === 0) {
      get().setToast('该供应商暂无待提交的缺货处理')
      return false
    }

    for (const line of awaiting) {
      const draftError = validateSavedProcurementDraftLine(line)
      if (draftError) {
        get().setToast(draftError)
        return false
      }
    }

    const groups = groupLinesForCreateOrder(awaiting)
    const groupedLineCount = groups.reduce((sum, group) => sum + group.lineIds.length, 0)
    if (groups.length === 0 || groupedLineCount < awaiting.length) {
      get().setToast('提交数据不完整，请返回缺货处理页检查后保存')
      return false
    }

    for (const group of groups) {
      if (!group.request.BranchId || !group.request.SupplierId || group.request.DetailIds.length === 0) {
        get().setToast('提交数据不完整，请返回缺货处理页检查后保存')
        return false
      }

      try {
        await createBuyerOrder(group.request)
      } catch {
        get().setToast('提交采购订单失败，请稍后重试')
        return false
      }
    }

    await get().loadTodayShortages()
    void get().loadBuyerOaProgress()

    get().pushActivity({
      actor: '采购',
      type: 'procurement',
      content: `${trimmed}：已提交采购订单与 OA（${awaiting.length} 个酒店 PO · ${new Set(awaiting.map((l) => l.sku)).size} 个品）`,
    })
    get().setToast(`已提交采购订单与 OA（${awaiting.length} 个酒店 PO）`)

    return true
  },

  submitOaApproval: (lineId) => {
    get().submitOaApprovalBatch([lineId], findLine(get().orders, lineId)?.line.productName ?? '')
  },

  submitOaApprovalBatch: (lineIds, productName, options?: { silent?: boolean }) => {
    const validIds = lineIds.filter((id) => {
      const line = findLine(get().orders, id)?.line
      return line?.supplierName && line.amount > 0
    })
    if (validIds.length === 0) {
      get().setToast('请先完成缺货处理表单')
      return
    }

    const oaRequestNo = `OA-${Date.now().toString().slice(-8)}`
    let orders = get().orders
    for (const lineId of validIds) {
      orders = patchLine(orders, lineId, {
        oaApprovalStatus: 'pending',
        oaRequestNo,
        procurementDraftNo: '',
        procurementConfirmed: false,
      })
    }
    set({ orders })
    get().pushActivity({
      actor: '采购',
      type: 'procurement',
      content: `${productName} 已提交 OA 审批 ${oaRequestNo}（涉及 ${validIds.length} 个酒店 PO）`,
    })
    if (!options?.silent) {
      get().setToast(`已整批提交 OA 审批（涉及 ${validIds.length} 个酒店 PO）`)
    }

    window.setTimeout(() => {
      for (const lineId of validIds) {
        const current = findLine(get().orders, lineId)?.line
        if (current?.oaApprovalStatus === 'pending') {
          get().receiveOaApproval(lineId, 'approved')
        }
      }
    }, 2800)
  },

  receiveOaApproval: (lineId, status) => {
    const line = findLine(get().orders, lineId)?.line
    if (!line || line.oaApprovalStatus !== 'pending') return

    if (status === 'approved') {
      const draftNo = `DRAFT-${Date.now().toString().slice(-5)}`
      const orders = patchLine(get().orders, lineId, {
        oaApprovalStatus: 'approved',
        procurementDraftNo: draftNo,
      })
      set({ orders })
      get().pushActivity({
        actor: 'OA系统',
        type: 'procurement',
        content: `审批单 ${line.oaRequestNo} 已通过`,
      })
      get().setToast('OA 已通过，正在生成采购订单…')
      window.setTimeout(() => get().confirmProcurementToErp(lineId), 600)
      return
    }

    const orders = patchLine(get().orders, lineId, {
      oaApprovalStatus: 'rejected',
      procurementDraftNo: '',
    })
    set({ orders })
    get().pushActivity({
      actor: 'OA系统',
      type: 'procurement',
      content: `审批单 ${line.oaRequestNo} 已驳回，请修改后重新提交`,
    })
    get().setToast('OA 已驳回，请修改后重新提交')
  },

  confirmProcurementToErp: (lineId) => {
    const poNumber = `PU-${Date.now().toString().slice(-6)}`
    const orders = patchLine(get().orders, lineId, {
      procurementConfirmed: true,
      opsPoNumber: poNumber,
    })
    set({ orders })
    get().pushActivity({
      actor: '系统',
      type: 'ops',
      content: `采购订单 ${poNumber} 已写入金龙鱼采购系统`,
    })
    get().setToast(`采购订单 ${poNumber} 已确认下发`)
  },

  applySignoff: (lineId, qty) => {
    const line = findLine(get().orders, lineId)?.line
    if (!line || !line.isShortage) return
    const signQty = qty ?? line.gap
    const orders = patchLine(get().orders, lineId, {
      actualFulfillQty: signQty,
      signoffStatus: signQty >= line.gap ? 'signed' : 'pending',
      signoffAt: new Date().toISOString().slice(0, 10),
    })
    set({ orders })
    get().pushActivity({
      actor: '物流',
      type: 'logistics',
      content: `客户签收 ${signQty}${line.unit}`,
    })
  },

  startSignoffMock: () => {
    if (get().signoffTimerId) return
    const id = setInterval(() => {
      const pending = get()
        .orders.flatMap((o) => o.lines.map((l) => ({ ...l, po: o })))
        .find(
          (l) =>
            l.isShortage &&
            l.signoffStatus !== 'signed' &&
            ['await_logistics'].includes(l.status)
        )
      if (pending) get().applySignoff(pending.id, pending.gap)
    }, 12000)
    set({ signoffTimerId: id })
  },

  stopSignoffMock: () => {
    const id = get().signoffTimerId
    if (id) clearInterval(id)
    set({ signoffTimerId: null })
  },

  pushActivity: (event) =>
    set((s) => ({
      activityEvents: [...s.activityEvents, { ...event, id: uid(), timestamp: nowTime() }],
    })),

  setToast: (msg, options) => {
    if (toastHideTimer) {
      clearTimeout(toastHideTimer)
      toastHideTimer = null
    }
    set({ toast: msg })
    if (msg && !options?.persist) {
      toastHideTimer = setTimeout(() => {
        toastHideTimer = null
        set({ toast: null })
      }, 2800)
    }
  },

  resetMobileAgentSession: () =>
    set({
      mobileChatMessages: [],
      activeTaskLineId: null,
      mobileAgentPhase: 'idle',
      mobileTaskDisplayIndex: 0,
    }),

  appendMobileChat: (msg) =>
    set((s) => ({
      mobileChatMessages: [
        ...s.mobileChatMessages,
        { ...msg, id: uid(), timestamp: nowTime() },
      ],
    })),

  replaceLastThinkingMessage: () =>
    set((s) => {
      const msgs = s.mobileChatMessages
      const lastIdx = msgs.length - 1
      if (lastIdx < 0 || msgs[lastIdx].kind !== 'agent_thinking') return s
      return {
        mobileChatMessages: msgs.slice(0, lastIdx),
      }
    }),

  patchSalesHotelPanelMessage: (messageId, content, panel) =>
    set((s) => ({
      mobileChatMessages: s.mobileChatMessages.map((m) =>
        m.id === messageId
          ? {
              ...m,
              content,
              kind: 'sales_hotel_data_panel' as const,
              meta: { ...m.meta, salesHotelPanel: panel },
            }
          : m
      ),
    })),

  setActiveTask: (lineId) => set({ activeTaskLineId: lineId }),
  setMobileAgentPhase: (phase) => set({ mobileAgentPhase: phase }),
  setMobileTaskDisplayIndex: (index) => set({ mobileTaskDisplayIndex: index }),

  setMobileOnboardingPhase: (phase) => set({ mobileOnboardingPhase: phase }),

  requestWorkbenchSplash: () => set({ workbenchSplashActive: true }),

  finishMobileActivation: () => {
    const { role } = get()
    set({
      workbenchEntranceReady: true,
      mobileOnboardingPhase: 'ready',
      mobileChatMessages: [],
      activeTaskLineId: null,
      mobileAgentPhase: 'idle',
      mobileTaskDisplayIndex: 0,
      mobileSecondaryView: null,
      secondaryFulfillmentPanel: null,
      secondarySalesHotelPanel: null,
      salesHistoryOpen: false,
      procurementOverviewOpen: false,
      procurementDockCollapsed: false,
      procurementFulfillmentDetail: null,
    })

    if (role === 'procurement') {
      set({
        mobileProcurementQuickView: 'delivery',
        procurementListSort: 'delivery',
        procurementDockCollapsed: false,
      })
    }

    get().appendMobileChat({
      side: 'agent',
      content: getRoleOpeningLines(role),
      kind: 'opening_greeting',
      stream: true,
    })
  },

  /** 先展示首页会话，再拉取缺货数据（保证卡片 loading 可见） */
  activateWorkbenchHome: async () => {
    const startedAt = Date.now()
    const role = get().role
    const shouldLoad = shouldLoadTodayShortages(role)
    set({
      workbenchHomeInitializing: true,
      homeCardLoading: shouldLoad,
      todayShortageLoading: shouldLoad,
    })
    try {
      get().finishMobileActivation()
    } finally {
      set({ workbenchHomeInitializing: false, workbenchSplashActive: false })
    }

    if (shouldLoad) {
      await get().loadTodayShortages()
      const minCardLoadingMs = 1500
      const elapsed = Date.now() - startedAt
      if (elapsed < minCardLoadingMs) {
        await new Promise<void>((resolve) => {
          window.setTimeout(resolve, minCardLoadingMs - elapsed)
        })
      }
    }

    set({ homeCardLoading: false })
  },

  returnToRolePick: () => {
    if (get().role === 'procurement') {
      get().clearProcurementLocalDrafts()
    }
    set({
      selectedTaskLineId: null,
      mobileChatMessages: [],
      activeTaskLineId: null,
      mobileAgentPhase: 'idle',
      mobileOnboardingPhase: 'role_pick',
      mobileTaskDisplayIndex: 0,
      expandedSku: null,
      procurementActiveSku: null,
      procurementSkuReadOnly: false,
      procurementSkuHeaderLabel: null,
      procurementSkuDetailOpen: false,
      procurementOaPreview: null,
      procurementOaBillNo: null,
      procurementOaSourceId: null,
      procurementOaRejectReason: null,
      procurementListSort: null,
      mobileSalesQuickView: null,
      mobileProcurementQuickView: null,
      mobileChatScrollTop: 0,
      mobileChatRestoreScrollOnNextMount: false,
      salesHistoryOpen: false,
      procurementOverviewOpen: false,
      mobileSecondaryView: null,
      secondaryFulfillmentPanel: null,
      secondarySalesHotelPanel: null,
      oaProgressOrders: [],
      oaProgressLoading: false,
      oaDetailLoading: false,
    })
  },

  openMobileDashboardSheet: () => set({ mobileDashboardOpen: true, mobileKpiDetailKind: null }),
  closeMobileDashboardSheet: () => set({ mobileDashboardOpen: false }),
  openMobileKpiDetailSheet: (kind) =>
    set({ mobileKpiDetailKind: kind, mobileDashboardOpen: false }),
  closeMobileKpiDetailSheet: () => set({ mobileKpiDetailKind: null }),
  openMobileTaskListSheet: () => set({ mobileTaskListOpen: true }),
  closeMobileTaskListSheet: () => set({ mobileTaskListOpen: false }),
  openMobileSalesHotelOverview: () =>
    set({ mobileSalesHotelOverviewOpen: true, mobileKpiDetailKind: null }),
  closeMobileSalesHotelOverview: () => set({ mobileSalesHotelOverviewOpen: false }),
  setProcurementListSort: (sort) => set({ procurementListSort: sort }),
  setProcurementWorkflowSlide: (slide) => set({ procurementWorkflowSlide: slide }),
  setMobileSalesQuickView: (view) => set({ mobileSalesQuickView: view }),
  setMobileProcurementQuickView: (view) =>
    set(
      view === 'fulfillment'
        ? { mobileProcurementQuickView: view }
        : { mobileProcurementQuickView: view, procurementListSort: view }
    ),
  bumpMobileChatScrollToTop: () =>
    set((s) => ({ mobileChatScrollToTopNonce: s.mobileChatScrollToTopNonce + 1 })),
  openSalesHistory: () => {
    const role = get().role
    if (role !== 'sales' && role !== 'ops') return
    const currentView = get().mobileSecondaryView
    set({
      salesHistoryOpen: true,
      mobileSecondaryView: 'sales_history',
      procurementOverviewOpen: false,
      procurementFulfillmentDetail: null,
      salesHistoryReturnView: currentView === 'sales_hotel' ? 'sales_hotel' : null,
    })
  },
  closeSalesHistory: () =>
    set({
      salesHistoryOpen: false,
      mobileSecondaryView: null,
      secondaryFulfillmentPanel: null,
      secondarySalesHotelPanel: null,
      salesHistoryReturnView: null,
    }),
  returnFromSalesHistory: () => {
    const returnView = get().salesHistoryReturnView
    if (returnView === 'sales_hotel') {
      set({
        salesHistoryOpen: false,
        mobileSecondaryView: 'sales_hotel',
        salesHistoryReturnView: null,
        mobileSalesQuickView: 'hotel_overview',
      })
      return
    }
    get().closeMobileSecondaryView()
  },
  openProcurementOverview: () =>
    set({
      procurementOverviewOpen: true,
      mobileProcurementQuickView: 'fulfillment',
      mobileSecondaryView: 'fulfillment_overview',
    }),
  closeProcurementOverview: () => {
    const restored = get().procurementListSort ?? 'delivery'
    set({
      procurementOverviewOpen: false,
      mobileProcurementQuickView: restored,
      mobileSecondaryView: null,
      secondaryFulfillmentPanel: null,
      secondarySalesHotelPanel: null,
    })
  },

  openMobileSecondaryView: (view, options) => {
    const role = options?.role ?? get().role
    if (!isMobileSecondaryViewAllowed(view, role)) return
    const fulfillmentDetail = options?.fulfillmentDetail ?? null

    if (view === 'procurement_shortage') {
      set({
        mobileSecondaryView: view,
        procurementListSort: 'delivery',
        mobileProcurementQuickView: 'delivery',
        procurementOverviewOpen: false,
        salesHistoryOpen: false,
      })
      return
    }
    if (view === 'procurement_oa') {
      set({
        mobileSecondaryView: view,
        procurementListSort: 'oa',
        mobileProcurementQuickView: 'oa',
        procurementOverviewOpen: false,
        salesHistoryOpen: false,
      })
      void get().loadBuyerOaProgress()
      return
    }
    if (view === 'fulfillment_overview') {
      if (role === 'ops') {
        set({
          mobileSecondaryView: view,
          procurementOverviewOpen: false,
          salesHistoryOpen: false,
          secondaryFulfillmentPanel: null,
        })
        return
      }
      set({
        mobileSecondaryView: view,
        procurementOverviewOpen: true,
        salesHistoryOpen: false,
        mobileProcurementQuickView: 'fulfillment',
        secondaryFulfillmentPanel: null,
        procurementFulfillmentDetail: fulfillmentDetail,
      })
      return
    }
    if (view === 'sales_hotel') {
      const hotelReply = salesHotelReplyForCommand(`${SALES_HOTEL_CMD_PREFIX}open`, get().orders)
      set({
        mobileSecondaryView: view,
        mobileSalesQuickView: 'hotel_overview',
        salesHistoryOpen: false,
        procurementOverviewOpen: false,
        secondarySalesHotelPanel: hotelReply?.panel ?? null,
      })
      return
    }
    if (view === 'sales_history') {
      if (role !== 'sales' && role !== 'ops') return
      set({
        mobileSecondaryView: view,
        salesHistoryOpen: true,
        procurementOverviewOpen: false,
        procurementFulfillmentDetail: null,
      })
      return
    }
  },

  closeMobileSecondaryView: () => {
    const role = get().role
    const restored = get().procurementListSort ?? 'delivery'
    set({
      mobileSecondaryView: null,
      secondaryFulfillmentPanel: null,
      secondarySalesHotelPanel: null,
      salesHistoryOpen: false,
      salesHistoryReturnView: null,
      procurementOverviewOpen: false,
      mobileProcurementQuickView: role === 'procurement' ? restored : get().mobileProcurementQuickView,
      procurementFulfillmentDetail: null,
    })
  },

  returnToMobileAgentChat: () => {
    get().closeMobileSecondaryView()
    if (get().procurementActiveSku) {
      get().closeProcurementSkuPage({ returnToOaList: false })
    }
    if (get().role === 'procurement') {
      get().setProcurementDockCollapsed(true)
    }
    get().bumpMobileChatScrollToTop()
  },

  setSecondaryFulfillmentPanel: (panel) => set({ secondaryFulfillmentPanel: panel }),
  setSecondarySalesHotelPanel: (panel) => set({ secondarySalesHotelPanel: panel }),
  toggleProcurementDockCollapsed: () =>
    set((state) => ({ procurementDockCollapsed: !state.procurementDockCollapsed })),
  setProcurementDockCollapsed: (collapsed) => set({ procurementDockCollapsed: collapsed }),
  setProcurementModule: (module, options) => {
    const quickView = procurementModuleToQuickView(module)
    const listSort = procurementListSortForModule(module)
    const fulfillmentDetail = options?.fulfillmentDetail ?? null
    set({
      mobileProcurementQuickView: quickView,
      procurementListSort: listSort ?? get().procurementListSort,
      procurementDockCollapsed: options?.expand === false,
      procurementOverviewOpen: module === 'fulfillment',
      procurementFulfillmentDetail: fulfillmentDetail,
    })
    if (options?.openSecondary || get().mobileSecondaryView) {
      get().openMobileSecondaryView(procurementModuleToSecondaryView(module), { fulfillmentDetail })
    }
  },

  setProcurementFulfillmentDetail: (detail) => set({ procurementFulfillmentDetail: detail }),

  openProcurementFulfillmentDetail: (detail) => {
    set({
      mobileSecondaryView: 'fulfillment_overview',
      secondaryFulfillmentPanel: null,
      salesHistoryOpen: false,
      mobileProcurementQuickView: 'fulfillment',
      procurementOverviewOpen: true,
      procurementFulfillmentDetail: detail,
      procurementDockCollapsed: false,
    })
  },

  closeProcurementFulfillmentDetail: () => {
    set({
      procurementFulfillmentDetail: null,
    })
  },

  addMobileFavoriteQuickPhrase: (message) => {
    const trimmed = message.trim()
    if (!trimmed) return false

    const role = get().role
    const current = get().mobileFavoriteQuickPhrases[role]

    if (current.some((item) => item.message === trimmed)) {
      get().setToast('已在快捷用语中')
      return false
    }

    if (MOBILE_SUGGESTED_QUESTIONS[role].includes(trimmed)) {
      get().setToast('已是默认快捷用语')
      return false
    }

    const label = summarizeQuickPhrase(trimmed)
    const nextPhrases = {
      ...get().mobileFavoriteQuickPhrases,
      [role]: [...current, { id: uid(), label, message: trimmed }],
    }
    writeFavoriteQuickPhrases(nextPhrases)
    set({ mobileFavoriteQuickPhrases: nextPhrases })
    get().setToast(`已收藏：${label}`)
    return true
  },

  removeMobileFavoriteQuickPhrase: (id) => {
    const role = get().role
    const nextPhrases = {
      ...get().mobileFavoriteQuickPhrases,
      [role]: get().mobileFavoriteQuickPhrases[role].filter((item) => item.id !== id),
    }
    writeFavoriteQuickPhrases(nextPhrases)
    set({ mobileFavoriteQuickPhrases: nextPhrases })
    get().setToast('已移除快捷用语')
  },
}))
