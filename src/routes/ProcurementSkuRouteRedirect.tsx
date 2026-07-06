import { useRef } from 'react'
import { Navigate, useMatch, useParams, useSearchParams } from 'react-router-dom'
import { useShortageStore } from '../store/shortageStore'
import { isWorkbenchRole, parseSkuPageSearch, workbenchPaths, workbenchRoutePatterns } from './paths'

/** 兼容旧版 SKU 深链：将 URL 参数同步写入 store 后重定向到首页，由内容替换展示 SKU 页 */
export function ProcurementSkuRouteRedirect() {
  const { role, sku: skuParam } = useParams()
  const [searchParams] = useSearchParams()
  const detailsMatch = useMatch(workbenchRoutePatterns.skuDetails)
  const hydratedRef = useRef(false)

  if (!hydratedRef.current && skuParam && isWorkbenchRole(role)) {
    hydratedRef.current = true
    const pageSearch = parseSkuPageSearch(searchParams.toString())
    useShortageStore.getState().openProcurementSkuPage(decodeURIComponent(skuParam), {
      ...pageSearch,
      openDetails: detailsMatch != null,
    })
  }

  if (!isWorkbenchRole(role)) {
    return <Navigate to={workbenchPaths.home('procurement')} replace />
  }

  return <Navigate to={workbenchPaths.home(role)} replace />
}
