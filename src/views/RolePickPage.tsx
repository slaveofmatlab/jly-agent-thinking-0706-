import { Navigate } from 'react-router-dom'
import { workbenchPaths } from '../routes/paths'

/** 兼容旧链接：直接进入采购端工作台，不再展示登录选角页 */
export function RolePickPage() {
  return <Navigate to={workbenchPaths.home('procurement')} replace />
}
