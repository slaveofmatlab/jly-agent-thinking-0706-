import { useNavigate } from 'react-router-dom'
import { workbenchPaths } from '../../../../routes/paths'
import { useShortageStore } from '../../../../store/shortageStore'
import { ROLE_LABEL } from '../../../../utils/mobileAgentSummary'
import type { WorkbenchRole } from '../../../../types/shortage'

const DEMO_ROLES: WorkbenchRole[] = ['ops', 'sales', 'procurement']

export function MobileRoleSwitcher() {
  const navigate = useNavigate()
  const role = useShortageStore((s) => s.role)
  const requestWorkbenchSplash = useShortageStore((s) => s.requestWorkbenchSplash)
  const setRole = useShortageStore((s) => s.setRole)
  const activateWorkbenchHome = useShortageStore((s) => s.activateWorkbenchHome)

  const switchRole = async (nextRole: WorkbenchRole) => {
    if (nextRole === role) return
    requestWorkbenchSplash()
    setRole(nextRole)
    navigate(workbenchPaths.home(nextRole))
    await activateWorkbenchHome()
  }

  return (
    <aside className="mobile-role-switcher" aria-label="切换视图">
      <p className="mobile-role-switcher__label">切换视图</p>
      {DEMO_ROLES.map((demoRole) => (
        <button
          key={demoRole}
          type="button"
          className={`mobile-role-switcher__btn${
            role === demoRole ? ' mobile-role-switcher__btn--active' : ''
          }`}
          onClick={() => void switchRole(demoRole)}
        >
          {ROLE_LABEL[demoRole]}
        </button>
      ))}
    </aside>
  )
}
