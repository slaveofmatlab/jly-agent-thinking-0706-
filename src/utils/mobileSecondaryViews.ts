import type { MobileSecondaryView, WorkbenchRole } from '../types/shortage'
import { getRoleWelcomeLine } from './mobileAgentSummary'

export type MobileSecondaryMenuItem = {
  id: string
  label: string
  view: MobileSecondaryView
}

export type MobileFunctionCardDef = {
  id: string
  label: string
  description: string
  view: MobileSecondaryView
}

const OPS_MENU: MobileSecondaryMenuItem[] = [
  { id: 'fulfillment', label: '履约数据总览', view: 'fulfillment_overview' },
]

const SALES_MENU: MobileSecondaryMenuItem[] = [
  { id: 'hotel', label: '酒店数据总览', view: 'sales_hotel' },
  { id: 'history', label: '历史订单查询', view: 'sales_history' },
]

const PROCUREMENT_MENU: MobileSecondaryMenuItem[] = [
  { id: 'shortage', label: '缺货处理', view: 'procurement_shortage' },
  { id: 'oa', label: '进度查询', view: 'procurement_oa' },
  { id: 'fulfillment', label: '履约总览', view: 'fulfillment_overview' },
]

export function getMobileSecondaryMenuItems(role: WorkbenchRole): MobileSecondaryMenuItem[] {
  switch (role) {
    case 'ops':
      return OPS_MENU
    case 'sales':
      return SALES_MENU
    case 'procurement':
      return PROCUREMENT_MENU
  }
}

/** 各角色仅允许打开本端二级页，同名界面也不跨端跳转 */
export function isMobileSecondaryViewAllowed(
  view: MobileSecondaryView,
  role: WorkbenchRole
): boolean {
  switch (view) {
    case 'procurement_shortage':
    case 'procurement_oa':
      return role === 'procurement'
    case 'sales_hotel':
    case 'sales_history':
      return role === 'sales'
    case 'fulfillment_overview':
      return role === 'ops' || role === 'procurement'
  }
}

export function getMobileSecondaryViewTitle(view: MobileSecondaryView, role: WorkbenchRole): string {
  switch (view) {
    case 'procurement_shortage':
      return role === 'procurement' ? '缺货处理' : '缺货采购处理'
    case 'procurement_oa':
      return role === 'procurement' ? '进度查询' : 'OA进度查询'
    case 'fulfillment_overview':
      return role === 'procurement' ? '履约总览' : '履约数据总览'
    case 'sales_hotel':
      return '酒店数据总览'
    case 'sales_history':
      return '历史订单查询'
  }
}

export function getMobileSecondaryMenuIcon(view: MobileSecondaryView): string {
  switch (view) {
    case 'procurement_shortage':
      return '📦'
    case 'procurement_oa':
      return '📄'
    case 'fulfillment_overview':
      return '📊'
    case 'sales_hotel':
      return '🏨'
    case 'sales_history':
      return '📋'
  }
}

export function getMobileSecondaryViewDescription(
  view: MobileSecondaryView,
  role: WorkbenchRole
): string {
  switch (view) {
    case 'procurement_shortage':
      return '按品项处理缺货、提交采购与 OA'
    case 'procurement_oa':
      return '查看审批中与已通过单据进度'
    case 'fulfillment_overview':
      return role === 'ops' ? '按品类查看待处理与已提交明细' : '查询履约与历史订单数据'
    case 'sales_hotel':
      return '按酒店查看待处理、延期与加急'
    case 'sales_history':
      return '按日期筛选历史 PO 与缺货记录'
  }
}

export function getMobileFunctionCards(role: WorkbenchRole): MobileFunctionCardDef[] {
  const description = getRoleWelcomeLine(role)
  switch (role) {
    case 'ops':
      return [
        {
          id: 'ops_fulfillment',
          label: '履约数据总览',
          description,
          view: 'fulfillment_overview',
        },
      ]
    case 'sales':
      return [
        {
          id: 'sales_hotel',
          label: '按酒店数据总览',
          description,
          view: 'sales_hotel',
        },
      ]
    case 'procurement':
      return [
        {
          id: 'procurement_shortage',
          label: '缺货采购处理',
          description,
          view: 'procurement_shortage',
        },
      ]
  }
}

/** 进入工作台后开场白下方的功能卡片所对应的二级页 */
export function getRoleOpeningSecondaryView(role: WorkbenchRole): MobileSecondaryView {
  switch (role) {
    case 'ops':
      return 'fulfillment_overview'
    case 'sales':
      return 'sales_hotel'
    case 'procurement':
      return 'procurement_shortage'
  }
}

/** 开场白下方功能卡片的点击提示 */
export function getRoleOpeningPanelHint(role: WorkbenchRole): string {
  switch (role) {
    case 'ops':
      return '点击查看履约数据总览'
    case 'sales':
    case 'procurement':
      return ''
  }
}

/** 对话内功能卡片下方的点击提示 */
export function getSecondaryViewCardHint(
  view: MobileSecondaryView,
  role: WorkbenchRole
): string {
  switch (view) {
    case 'fulfillment_overview':
      return role === 'procurement' ? '点击查看履约总览明细' : '点击查看履约数据总览'
    case 'sales_hotel':
      return '点击查看各酒店待处理、延期与加急明细'
    case 'sales_history':
      return '点击按日期筛选历史订单'
    case 'procurement_shortage':
      return '点击查看各品项缺货明细'
    case 'procurement_oa':
      return '点击查看 OA 审批进度'
  }
}

export function resolveSecondaryViewFromText(
  text: string,
  role: WorkbenchRole
): MobileSecondaryView | null {
  const normalized = text.trim()
  if (/缺货采购|处理缺货|采购处理/.test(normalized) && role === 'procurement') {
    return 'procurement_shortage'
  }
  if (/OA|审批进度|审批中/.test(normalized) && role === 'procurement') {
    return 'procurement_oa'
  }
  if (/按酒店|酒店数据|酒店总览/.test(normalized) && role === 'sales') {
    return 'sales_hotel'
  }
  if (/历史订单/.test(normalized) && role === 'sales') {
    return 'sales_history'
  }
  if (/数据大盘|打开大盘|大盘|履约数据总览|履约数据/.test(normalized)) {
    return role === 'sales' ? 'sales_history' : 'fulfillment_overview'
  }
  return null
}
