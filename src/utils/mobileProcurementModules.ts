import type { MobileSecondaryView } from '../types/shortage'
import type { MobileProcurementQuickView } from './mobileQuickActions'

export type ProcurementModuleId = 'shortage' | 'progress' | 'fulfillment'

export type ProcurementMenuItem = {
  id: ProcurementModuleId
  label: string
  kind: 'module'
  module: ProcurementModuleId
}

export const PROCUREMENT_MODULE_TABS: {
  id: ProcurementModuleId
  label: string
  quickView: MobileProcurementQuickView
  secondaryView: MobileSecondaryView
}[] = [
  {
    id: 'shortage',
    label: '缺货处理',
    quickView: 'delivery',
    secondaryView: 'procurement_shortage',
  },
  {
    id: 'progress',
    label: '进度查询',
    quickView: 'oa',
    secondaryView: 'procurement_oa',
  },
  {
    id: 'fulfillment',
    label: '履约总览',
    quickView: 'fulfillment',
    secondaryView: 'fulfillment_overview',
  },
]

export const PROCUREMENT_MENU_ITEMS: ProcurementMenuItem[] = PROCUREMENT_MODULE_TABS.map((tab) => ({
  id: tab.id,
  label: tab.label,
  kind: 'module' as const,
  module: tab.id,
}))

export function procurementQuickViewToModuleId(
  view: MobileProcurementQuickView | null | undefined
): ProcurementModuleId {
  switch (view) {
    case 'oa':
      return 'progress'
    case 'fulfillment':
      return 'fulfillment'
    case 'delivery':
    case 'supplier':
    default:
      return 'shortage'
  }
}

export function procurementModuleToQuickView(module: ProcurementModuleId): MobileProcurementQuickView {
  return PROCUREMENT_MODULE_TABS.find((tab) => tab.id === module)?.quickView ?? 'delivery'
}

export function procurementModuleToSecondaryView(module: ProcurementModuleId): MobileSecondaryView {
  return PROCUREMENT_MODULE_TABS.find((tab) => tab.id === module)?.secondaryView ?? 'procurement_shortage'
}

export function procurementSecondaryViewToModule(view: MobileSecondaryView): ProcurementModuleId | null {
  const tab = PROCUREMENT_MODULE_TABS.find((item) => item.secondaryView === view)
  return tab?.id ?? null
}

export function procurementListSortForModule(
  module: ProcurementModuleId
): 'delivery' | 'oa' | null {
  if (module === 'progress') return 'oa'
  if (module === 'shortage') return 'delivery'
  return null
}
