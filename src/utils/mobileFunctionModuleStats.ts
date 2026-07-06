import type {
  MobileFunctionModuleStats,
  MobileSecondaryView,
  ShortagePO,
  WorkbenchRole,
} from '../types/shortage'
import { OA_APPROVAL_STATUS_LABEL } from '../constants/shortageLabels'
import { buildFulfillmentCategoryRows } from './mobileFulfillmentData'
import { buildSalesHotelPanelState, SALES_HOTEL_CMD_PREFIX } from './mobileSalesHotelData'
import { getMobileHomeKpis, getRoleTasksSorted } from './mobileAgentSummary'
import { getMobileSecondaryViewTitle } from './mobileSecondaryViews'
import {
  getShortageLines,
  isDeliveryToday,
} from './shortageAggregations'

export function buildFunctionModuleStats(
  view: MobileSecondaryView,
  role: WorkbenchRole,
  orders: ShortagePO[],
): MobileFunctionModuleStats {
  const kpis = getMobileHomeKpis(orders, role)
  const linkLabel = `${getMobileSecondaryViewTitle(view, role)} ›`

  switch (view) {
    case 'fulfillment_overview': {
      if (role === 'ops') {
        const categories = buildFulfillmentCategoryRows(orders)
        const total = categories.reduce((sum, row) => sum + row.totalSkuCount, 0)
        const pending = categories.reduce((sum, row) => sum + row.pendingSkuCount, 0)
        return {
          headline: `今日缺货品 ${total}`,
          linkLabel,
          metrics: [
            { value: pending, label: '待处理', tone: 'pending' },
            { value: Math.max(0, total - pending), label: '已处理', tone: 'done' },
          ],
        }
      }
      const dashboard = {
        onTime: kpis.procurementSubmittedCount,
        pending: Math.max(0, kpis.shortageLineCount - kpis.procurementSubmittedCount),
      }
      return {
        headline: `今日缺货 ${kpis.shortageLineCount} 行`,
        linkLabel,
        metrics: [
          { value: dashboard.pending, label: '待履约', tone: 'pending' },
          { value: dashboard.onTime, label: '已提交', tone: 'done' },
        ],
      }
    }
    case 'sales_hotel': {
      const panel = buildSalesHotelPanelState(`${SALES_HOTEL_CMD_PREFIX}open`, orders)
      const overview = panel?.level === 'overview' ? panel : null
      return {
        headline: `覆盖酒店 ${overview?.hotelCount ?? 0}`,
        linkLabel,
        metrics: [
          { value: overview?.pendingHotelCount ?? 0, label: '待处理', tone: 'pending' },
          { value: overview?.processedHotelCount ?? 0, label: '已处理', tone: 'done' },
        ],
      }
    }
    case 'sales_history':
      return {
        headline: `今日缺货 ${kpis.shortageLineCount} 行`,
        linkLabel,
        metrics: [
          { value: kpis.shortageLineCount, label: '缺货行', tone: 'pending' },
          { value: kpis.procurementSubmittedCount, label: '已提交', tone: 'done' },
        ],
      }
    case 'procurement_shortage': {
      const tasks = getRoleTasksSorted(orders, role)
      return {
        headline: `待处理品项 ${tasks.length}`,
        linkLabel,
        metrics: [
          { value: tasks.length, label: '待处理', tone: 'pending' },
          { value: kpis.procurementSubmittedCount, label: '已提交', tone: 'done' },
        ],
      }
    }
    case 'procurement_oa': {
      const daily = getShortageLines(orders).filter((line) =>
        isDeliveryToday(line.po.requiredDeliveryDate),
      )
      const oaPending = daily.filter((line) => line.oaApprovalStatus === 'pending').length
      return {
        headline: `${OA_APPROVAL_STATUS_LABEL.pending} ${oaPending}`,
        linkLabel,
        metrics: [
          { value: oaPending, label: '审批中', tone: 'pending' },
          { value: kpis.procurementSubmittedCount, label: '已提交', tone: 'done' },
        ],
      }
    }
  }
}
