import type { ReactNode } from 'react'
import { useMatch, useNavigate } from 'react-router-dom'
import { isWorkbenchRole, workbenchPaths, workbenchRoutePatterns } from '../../../../routes/paths'
import { useShortageStore } from '../../../../store/shortageStore'
import { ROLE_LABEL } from '../../../../utils/mobileAgentSummary'

type MobileWorkbenchShellProps = {
  children: ReactNode
}

export function MobileWorkbenchShell({ children }: MobileWorkbenchShellProps) {
  const navigate = useNavigate()
  const role = useShortageStore((s) => s.role)
  const mobileSecondaryView = useShortageStore((s) => s.mobileSecondaryView)
  const procurementActiveSku = useShortageStore((s) => s.procurementActiveSku)
  const procurementFulfillmentDetail = useShortageStore((s) => s.procurementFulfillmentDetail)
  const returnToRolePick = useShortageStore((s) => s.returnToRolePick)
  const homeMatch = useMatch({ path: workbenchRoutePatterns.home, end: true })
  const homeRole = homeMatch?.params.role
  const displayRole = isWorkbenchRole(homeRole) ? homeRole : role
  const hideGlobalWorkbenchHeader =
    mobileSecondaryView != null || procurementFulfillmentDetail != null
  const showChatHeader =
    homeMatch != null &&
    isWorkbenchRole(homeRole) &&
    !procurementActiveSku &&
    !hideGlobalWorkbenchHeader
  const today = new Date().toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  return (
    <>
      {showChatHeader ? (
        <header className="mobile-workbench-header">
          <div className="mobile-workbench-header__top">
            <button
              type="button"
              onClick={() => {
                const targetRole = isWorkbenchRole(homeRole) ? homeRole : role
                returnToRolePick()
                navigate(workbenchPaths.home(targetRole ?? 'procurement'))
              }}
              className="mobile-workbench-header__back"
              aria-label="返回"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path
                  d="M15 6l-6 6 6 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className="mobile-workbench-header__brand">
              <div className="mobile-workbench-header__text">
                <h1 className="mobile-workbench-header__title">智能履约助手</h1>
                <p className="mobile-workbench-header__meta">
                  {ROLE_LABEL[displayRole]} · {today}
                </p>
              </div>
            </div>
          </div>
        </header>
      ) : null}
      <main className="workbench-main">{children}</main>
    </>
  )
}
