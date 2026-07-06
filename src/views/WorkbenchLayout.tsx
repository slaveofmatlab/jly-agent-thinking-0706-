import { useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { useAuthExpiredRedirect } from '../hooks/useAuthExpiredRedirect'
import { useAuthFromUrl } from '../hooks/useAuthFromUrl'
import { useWorkbenchSplash } from '../hooks/useWorkbenchSplash'
import { WorkbenchModal } from '../components/workbench/WorkbenchModal'
import { MobileWorkbenchShell } from '../components/workbench/mobile/layout/MobileWorkbenchShell'
import { WorkbenchSplash } from '../components/workbench/mobile/layout/WorkbenchSplash'
import { useShortageStore } from '../store/shortageStore'

/** 工作台布局：初始化数据并渲染子路由 */
export function WorkbenchLayout() {
  const { isBootstrapping } = useAuthFromUrl()
  const workbenchEntranceReady = useShortageStore((s) => s.workbenchEntranceReady)
  const workbenchHomeInitializing = useShortageStore((s) => s.workbenchHomeInitializing)
  const workbenchSplashActive = useShortageStore((s) => s.workbenchSplashActive)
  useAuthExpiredRedirect()

  const shouldBlockSplash =
    isBootstrapping ||
    workbenchHomeInitializing ||
    workbenchSplashActive ||
    !workbenchEntranceReady
  const splashPhase = useWorkbenchSplash(shouldBlockSplash, {
    roleSwitch: workbenchSplashActive,
  })

  useEffect(() => {
    const store = useShortageStore.getState()
    if (!store.signoffTimerId) store.startSignoffMock()
    if (!store.workbenchOpen) store.openWorkbench()
  }, [])

  return (
    <WorkbenchModal>
      <MobileWorkbenchShell>
        {!isBootstrapping ? <Outlet /> : null}
      </MobileWorkbenchShell>
      {splashPhase !== 'hidden' ? <WorkbenchSplash phase={splashPhase} /> : null}
    </WorkbenchModal>
  )
}
