import { useShortageStore } from '../store/shortageStore'
import type { WorkbenchRole } from '../types/shortage'
import { useDeferredLoading } from './useDeferredLoading'

/** 首页卡片：缺货数据未就绪或正在拉取时展示 loading */
export function useHomeCardLoading(_role: WorkbenchRole): boolean {
  const homeCardLoading = useShortageStore((s) => s.homeCardLoading)
  const todayShortageLoading = useShortageStore((s) => s.todayShortageLoading)
  const orders = useShortageStore((s) => s.orders)
  const dataPending = homeCardLoading || todayShortageLoading || orders.length === 0
  return useDeferredLoading(dataPending, 8000)
}
