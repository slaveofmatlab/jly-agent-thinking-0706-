import { Outlet } from 'react-router-dom'
import { MobileWorkbenchShell } from './mobile/layout/MobileWorkbenchShell'

export function WorkbenchShell() {
  return (
    <MobileWorkbenchShell>
      <Outlet />
    </MobileWorkbenchShell>
  )
}
