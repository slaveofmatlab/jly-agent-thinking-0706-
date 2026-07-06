// LLM integration point: replace handleMobileUserMessage with model + tool calls.

import { useShortageStore, type ShortageState } from '../store/shortageStore'
import type { MobileSecondaryView, WorkbenchRole } from '../types/shortage'
import { LINE_STATUS_LABEL } from '../constants/shortageLabels'
import {
  findTaskByUserText,
  getMobileHomeKpis,
  getRoleTasksSorted,
  MOBILE_SUGGESTED_QUESTIONS,
  ROLE_LABEL,
} from './mobileAgentSummary'
import { buildQuickActionReply, isRoleQuickActionMessage } from './mobileQuickActions'
import { appendAgentReplies, appendAgentReply, type AgentDialogueReply } from './mobileChatReplies'
import {
  FULFILLMENT_CMD_PREFIX,
  fulfillmentReplyForCommand,
  isFulfillmentCommand,
} from './mobileFulfillmentData'
import {
  SALES_HOTEL_CMD_PREFIX,
  isSalesHotelCommand,
  salesHotelReplyForCommand,
} from './mobileSalesHotelData'
import {
  getMobileSecondaryViewDescription,
  getMobileSecondaryViewTitle,
  resolveSecondaryViewFromText,
} from './mobileSecondaryViews'
import {
  daysRemaining,
  getShortageLines,
  getMostUrgentProcurementSkuGroups,
  formatMostUrgentProcurementReply,
  groupByHotel,
  isDeliveryToday,
  isFulfillmentDone,
  isSalesTrackedShortageLine,
} from './shortageAggregations'

export type DialogueResult = {
  replies: Array<string | AgentDialogueReply>
}

function answerFaq(text: string, role: WorkbenchRole, store: ShortageState): string | null {
  const { orders } = store
  const kpis = getMobileHomeKpis(orders, role)
  const tasks = getRoleTasksSorted(orders, role)
  const daily = getShortageLines(orders).filter(
    (l) =>
      isDeliveryToday(l.po.requiredDeliveryDate) &&
      (role !== 'sales' || isSalesTrackedShortageLine(l))
  )

  if (/缺货/.test(text)) {
    const scope = role === 'sales' ? '（仅加急、延期）' : ''
    return `今日缺货共 ${kpis.shortageLineCount} 个品${scope}，合计缺口 ${kpis.totalGap}。涉及 ${new Set(daily.map((l) => l.po.customerName)).size} 家客户。`
  }

  if (/已提交|采购.*提交/.test(text)) {
    return `今日采购已提交 ${kpis.procurementSubmittedCount} 个品。`
  }

  if (/闭环|签收|完成了多少/.test(text)) {
    return `今日物流已闭环 ${kpis.logisticsClosedCount} 张 PO（该 PO 下所有缺货行均已签收）。`
  }

  if (/待办|还有多少任务/.test(text)) {
    if (tasks.length === 0) return '当前没有待处理项。'
    return `你还有 ${tasks.length} 项待办。`
  }

  if (/紧急|最急/.test(text)) {
    if (role === 'procurement') {
      const urgentGroups = getMostUrgentProcurementSkuGroups(orders)
      return formatMostUrgentProcurementReply(urgentGroups)
    }
    if (tasks.length === 0) return '目前没有待办。'
    const top = tasks.slice(0, 3)
    return `最紧急的待办：\n${top.map((t, i) => `${i + 1}. ${t.title}（交期 ${t.requiredDeliveryDate?.slice(5) ?? '—'}）`).join('\n')}`
  }

  if (/延期|客户.*通知/.test(text) && role === 'sales') {
    const groups = groupByHotel(orders, new Date(), 'sales')
    if (groups.length === 0) return '目前没有延期缺货通知。'
    return `共 ${groups.length} 个客户地址有延期缺货：\n${groups
      .slice(0, 3)
      .map((g, i) => `${i + 1}. ${g.hotelName}（${g.deliveryAddress}）· ${g.lines.length} 个品`)
      .join('\n')}`
  }

  if (/香格里拉|调和油/.test(text)) {
    const line = getShortageLines(orders).find(
      (l) => l.po.customerName.includes('香格里拉') && l.productName.includes('调和油')
    )
    if (!line) return '未找到匹配的缺货记录。'
    const days = daysRemaining(line.po.requiredDeliveryDate)
    return `北京香格里拉 · ${line.productName}：缺 ${line.gap}${line.unit}，交期 ${line.po.requiredDeliveryDate.slice(5)}（${days} 天），${isFulfillmentDone(line) ? '已闭环' : LINE_STATUS_LABEL[line.status]}。`
  }

  void ROLE_LABEL
  return null
}

function resolveSecondaryOpenReply(
  view: MobileSecondaryView,
  role: WorkbenchRole,
  orders: ShortageState['orders']
): string {
  void view
  void role
  void orders
  return ''
}

type SecondaryPanelOptions = {
  text?: string
  fulfillmentCommand?: string
  salesHotelCommand?: string
}

function buildSecondaryPanelResult(
  view: MobileSecondaryView,
  role: WorkbenchRole,
  orders: ShortageState['orders'],
  options?: SecondaryPanelOptions
): DialogueResult {
  const reply: AgentDialogueReply = {
    text: options?.text ?? resolveSecondaryOpenReply(view, role, orders),
    secondaryView: view,
    cardTitle: getMobileSecondaryViewTitle(view, role),
    cardDescription: getMobileSecondaryViewDescription(view, role),
  }

  if (view === 'fulfillment_overview' && role === 'ops' && options?.fulfillmentCommand) {
    const fulfillmentReply = fulfillmentReplyForCommand(options.fulfillmentCommand, orders)
    if (fulfillmentReply) reply.fulfillmentPanel = fulfillmentReply.panel
  }

  if (view === 'sales_hotel' && options?.salesHotelCommand) {
    const hotelReply = salesHotelReplyForCommand(options.salesHotelCommand, orders)
    if (hotelReply) reply.salesHotelPanel = hotelReply.panel
  }

  return { replies: [reply] }
}

export function sendFulfillmentPanelAction(userLabel: string, command: string) {
  const state = useShortageStore.getState()
  if (state.mobileOnboardingPhase !== 'ready' || state.role !== 'ops') return

  void userLabel
  void command
  if (state.mobileSecondaryView !== 'fulfillment_overview') {
    state.openMobileSecondaryView('fulfillment_overview')
  }
}

export function sendSalesHotelPanelAction(userLabel: string, command: string) {
  const state = useShortageStore.getState()
  if (state.mobileOnboardingPhase !== 'ready' || state.role !== 'sales') return

  void userLabel
  const reply = salesHotelReplyForCommand(command, state.orders)
  if (!reply) return

  if (state.mobileSecondaryView !== 'sales_hotel') {
    state.openMobileSecondaryView('sales_hotel')
  }
  state.setSecondarySalesHotelPanel(reply.panel)
}

export function sendProcurementTaskListPanelAction(
  userLabel: string,
  sort: 'delivery' | 'supplier' | 'oa'
) {
  const state = useShortageStore.getState()
  if (state.mobileOnboardingPhase !== 'ready') return

  void userLabel
  state.openMobileSecondaryView(sort === 'oa' ? 'procurement_oa' : 'procurement_shortage')
}

export function handleMobileUserMessage(text: string): DialogueResult {
  const trimmed = text.trim()
  if (!trimmed) return { replies: ['请输入内容。'] }

  const store = useShortageStore.getState()
  const { role, orders } = store

  if (isFulfillmentCommand(trimmed) && role === 'ops') {
    const reply = fulfillmentReplyForCommand(trimmed, orders)
    if (reply) {
      return buildSecondaryPanelResult('fulfillment_overview', role, orders, {
        fulfillmentCommand: trimmed,
      })
    }
  }

  if (isSalesHotelCommand(trimmed) && role === 'sales') {
    const reply = salesHotelReplyForCommand(trimmed, orders)
    if (reply) {
      return buildSecondaryPanelResult('sales_hotel', role, orders, {
        salesHotelCommand: trimmed,
      })
    }
  }

  const secondaryView = resolveSecondaryViewFromText(trimmed, role)
  if (secondaryView) {
    return buildSecondaryPanelResult(secondaryView, role, orders)
  }

  if (/数据大盘|打开大盘|大盘|缺货品履约数据|履约数据总览|履约数据/.test(trimmed)) {
    const view: MobileSecondaryView = role === 'sales' ? 'sales_history' : 'fulfillment_overview'
    return buildSecondaryPanelResult(view, role, orders)
  }

  if (isRoleQuickActionMessage(trimmed, role)) {
    const quickReply = buildQuickActionReply(trimmed, role, orders)
    if (quickReply) return { replies: [quickReply] }
  }

  const faq = answerFaq(trimmed, role, store)
  if (faq) {
    if (/待办|还有多少任务/.test(trimmed) && role === 'procurement') {
      return buildSecondaryPanelResult('procurement_shortage', role, orders, { text: faq })
    }
    if (/已提交|采购.*提交/.test(trimmed) && role === 'procurement') {
      return buildSecondaryPanelResult('fulfillment_overview', role, orders, { text: faq })
    }
    if (/闭环|签收|完成了多少/.test(trimmed) && role === 'ops') {
      return buildSecondaryPanelResult('fulfillment_overview', role, orders, { text: faq })
    }
    return { replies: [faq] }
  }

  const tasks = getRoleTasksSorted(orders, role)
  const hit = findTaskByUserText(tasks, trimmed)
  if (hit) {
    const taskText = `「${hit.title}」：${hit.sub}。${role === 'procurement' ? '点击下方面板进入对应品项处理。' : '此为只读通知。'}`
    if (role === 'procurement') {
      return buildSecondaryPanelResult('procurement_shortage', role, orders, { text: taskText })
    }
    return { replies: [taskText] }
  }

  const suggestions = MOBILE_SUGGESTED_QUESTIONS[role]
  return {
    replies: [`我没太理解，你可以试试：${suggestions[0]}`],
  }
}

export function startMobileTaskInChat() {
  // 任务已在二级页面中处理，保留空实现兼容旧调用
}

export function startMobileTaskByIndex() {
  // 任务已在二级页面中处理
}

/** 点击首屏功能模块 chip：模拟用户点选并发卡片回复 */
export function sendMobileFunctionModule(view: MobileSecondaryView) {
  const state = useShortageStore.getState()
  if (state.mobileOnboardingPhase !== 'ready') return

  const { role, orders } = state
  const label = getMobileSecondaryViewTitle(view, role)

  if (state.mobileSecondaryView || state.procurementActiveSku) {
    state.returnToMobileAgentChat()
  } else if (state.role === 'procurement') {
    state.setProcurementDockCollapsed(true)
  }

  state.appendMobileChat({ side: 'user', content: label })

  const options: SecondaryPanelOptions = {}
  if (view === 'fulfillment_overview' && role === 'ops') {
    options.fulfillmentCommand = `${FULFILLMENT_CMD_PREFIX}open`
  }
  if (view === 'sales_hotel' && role === 'sales') {
    options.salesHotelCommand = `${SALES_HOTEL_CMD_PREFIX}open`
  }

  appendAgentReplies(state, [buildSecondaryPanelResult(view, role, orders, options).replies[0]])
}

export function sendMobileAgentMessage(text: string) {
  const trimmed = text.trim()
  if (!trimmed) return

  const state = useShortageStore.getState()
  if (state.mobileOnboardingPhase !== 'ready') return

  if (state.mobileSecondaryView || state.procurementActiveSku) {
    state.returnToMobileAgentChat()
  } else if (state.role === 'procurement') {
    state.setProcurementDockCollapsed(true)
  }

  state.appendMobileChat({ side: 'user', content: trimmed })

  // 插入"思考中"提示消息（方案一：提示文字 + 正计时器）
  state.appendMobileChat({
    side: 'agent',
    content: '',
    kind: 'agent_thinking',
  })

  // 用 setTimeout 让 thinking 消息先渲染到 DOM，再计算回复
  // 注：接入真实 LLM 后，此 delay 可移除（LLM 本身有 20-30s 延迟）
  const SIMULATED_LLM_DELAY_MS = 3000
  setTimeout(() => {
    state.replaceLastThinkingMessage()
    const result = handleMobileUserMessage(trimmed)
    appendAgentReplies(state, result.replies)
  }, SIMULATED_LLM_DELAY_MS)
}
