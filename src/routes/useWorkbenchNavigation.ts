import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useShortageStore } from '../store/shortageStore'
import type { MobileKpiKind, WorkbenchRole } from '../types/shortage'
import { workbenchPaths, type SkuPageSearchParams } from './paths'

/** 工作台页面跳转：任务/KPI 仍走路由；采购 SKU 页用 store 内容替换，避免企微 WebView 路由问题 */
export function useWorkbenchNavigation(role: WorkbenchRole) {
  const navigate = useNavigate()
  const openProcurementSkuPage = useShortageStore((s) => s.openProcurementSkuPage)
  const openProcurementSkuDetails = useShortageStore((s) => s.openProcurementSkuDetails)
  const closeProcurementSkuPage = useShortageStore((s) => s.closeProcurementSkuPage)

  const goHome = useCallback(() => {
    navigate(workbenchPaths.home(role))
  }, [navigate, role])

  const goRolePick = useCallback(() => {
    navigate(workbenchPaths.home('procurement'))
  }, [navigate])

  const goBack = useCallback(() => {
    navigate(-1)
  }, [navigate])

  const openTasks = useCallback(() => {
    navigate(workbenchPaths.tasks(role))
  }, [navigate, role])

  const openKpiDetail = useCallback(
    (kind: MobileKpiKind) => {
      navigate(workbenchPaths.kpi(role, kind))
    },
    [navigate, role]
  )

  const openSkuPage = useCallback(
    (sku: string, params?: SkuPageSearchParams) => {
      openProcurementSkuPage(sku, params)
    },
    [openProcurementSkuPage]
  )

  const openSkuDetails = useCallback(() => {
    openProcurementSkuDetails()
  }, [openProcurementSkuDetails])

  const closeSkuPage = useCallback(() => {
    closeProcurementSkuPage()
  }, [closeProcurementSkuPage])

  return {
    goHome,
    goRolePick,
    goBack,
    openTasks,
    openKpiDetail,
    openSkuPage,
    openSkuDetails,
    closeSkuPage,
  }
}
