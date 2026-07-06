import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AgentHomePage } from '../views/AgentHomePage'
import { KpiDetailPage } from '../views/KpiDetailPage'
import { RolePickPage } from '../views/RolePickPage'
import { TaskListPage } from '../views/TaskListPage'
import { WorkbenchLayout } from '../views/WorkbenchLayout'
import { ProcurementSkuRouteRedirect } from './ProcurementSkuRouteRedirect'
import { getUrlAccessToken, workbenchPaths } from './paths'

/** 站点根路径默认进入采购工作台；带 token 时由鉴权引导处理跳转 */
function WorkbenchIndexRedirect() {
  const { search } = useLocation()
  if (getUrlAccessToken(search)) return null
  return <Navigate to={{ pathname: 'procurement', search }} replace />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path={workbenchPaths.root} element={<WorkbenchLayout />}>
        <Route index element={<WorkbenchIndexRedirect />} />
        <Route path="role-pick" element={<RolePickPage />} />
        <Route path=":role" element={<AgentHomePage />} />
        <Route path=":role/tasks" element={<TaskListPage />} />
        <Route path=":role/kpi/:kind" element={<KpiDetailPage />} />
        <Route path=":role/sku/:sku/details" element={<ProcurementSkuRouteRedirect />} />
        <Route path=":role/sku/:sku" element={<ProcurementSkuRouteRedirect />} />
      </Route>
      <Route path="*" element={<Navigate to={workbenchPaths.home('procurement')} replace />} />
    </Routes>
  )
}
