import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import type { MobileSecondaryView } from '../../../../types/shortage'
import { sendMobileFunctionModule } from '../../../../utils/mobileAgentDialogue'
import { getMobileSecondaryMenuItems } from '../../../../utils/mobileSecondaryViews'

type MobileFunctionModuleChipsProps = {
  /** footer：输入框上方横排；thread：已废弃 */
  placement?: 'footer' | 'thread'
}

/** 功能模块入口（输入框上方） */
export function MobileFunctionModuleChips({ placement = 'footer' }: MobileFunctionModuleChipsProps) {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const modules = getMobileSecondaryMenuItems(role)

  if (modules.length === 0) return null

  const onSelect = (view: MobileSecondaryView) => {
    sendMobileFunctionModule(view)
  }

  return (
    <div
      className={`mobile-function-modules mobile-function-modules--${placement}`}
      role="group"
      aria-label="功能模块"
    >
      <div className="mobile-function-modules__list">
        {modules.map((item) => (
          <button
            key={item.id}
            type="button"
            className="mobile-function-modules__chip"
            onClick={() => onSelect(item.view)}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  )
}
