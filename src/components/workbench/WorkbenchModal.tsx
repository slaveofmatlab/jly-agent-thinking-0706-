import type { ReactNode } from 'react'
import { useShortageStore } from '../../store/shortageStore'
import { MobileRoleSwitcher } from './mobile/layout/MobileRoleSwitcher'

export function WorkbenchModal({ children }: { children: ReactNode }) {
  const toast = useShortageStore((s) => s.toast)

  return (
    <div className="workbench-overlay workbench-overlay--fullscreen fixed inset-0 z-50 flex flex-col">
      <div className="workbench-overlay__mobile-stage">
        <MobileRoleSwitcher />
        <div className="workbench-modal relative flex h-full w-full max-w-none flex-col overflow-hidden rounded-none">
          {toast && (
            <div className="workbench-toast" role="status">
              {toast}
            </div>
          )}
          {children}
        </div>
      </div>
    </div>
  )
}
