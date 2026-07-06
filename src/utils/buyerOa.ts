/** OA 列表日期筛选最长区间（含首尾） */
export const BUYER_OA_MAX_DATE_RANGE_DAYS = 7

const pad2 = (n: number) => String(n).padStart(2, '0')

function formatDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`
}

/** 默认 OA 筛选区间：最近 7 天（含今日） */
export function getDefaultBuyerOaDateRange(): { startDate: string; endDate: string } {
  const today = new Date()
  const start = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() - (BUYER_OA_MAX_DATE_RANGE_DAYS - 1),
  )
  return {
    startDate: formatDateKey(start),
    endDate: formatDateKey(today),
  }
}

/** 将结束日期限制在起始日期起最多 BUYER_OA_MAX_DATE_RANGE_DAYS 天内（含首尾） */
export function clampBuyerOaDateRange(
  startDate: string,
  endDate: string,
): { startDate: string; endDate: string } {
  if (!startDate || !endDate) return { startDate, endDate }
  const start = new Date(`${startDate}T00:00:00`)
  const end = new Date(`${endDate}T00:00:00`)
  const maxEnd = new Date(start)
  maxEnd.setDate(maxEnd.getDate() + BUYER_OA_MAX_DATE_RANGE_DAYS - 1)
  if (end > maxEnd) {
    return { startDate, endDate: formatDateKey(maxEnd) }
  }
  return { startDate, endDate }
}
