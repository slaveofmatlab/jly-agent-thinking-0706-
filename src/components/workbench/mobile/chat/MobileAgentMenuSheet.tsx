import { getMobileSecondaryMenuItems } from '../../../../utils/mobileSecondaryViews'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import type { MobileSecondaryView } from '../../../../types/shortage'
import { sendMobileFunctionModule } from '../../../../utils/mobileAgentDialogue'

type MobileAgentMenuPopoverProps = {
  onClose: () => void
}

/** @deprecated 功能模块已移至首屏问候语下方，保留供旧引用 */
export function MobileAgentMenuPopover({ onClose }: MobileAgentMenuPopoverProps) {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole

  const onSelect = (view: MobileSecondaryView) => {
    sendMobileFunctionModule(view)
    onClose()
  }

  const items = getMobileSecondaryMenuItems(role)

  return (
    <ul className="mobile-agent-menu-popover" role="menu" aria-label="菜单">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            role="menuitem"
            className="mobile-agent-menu-popover__item"
            onClick={() => onSelect(item.view)}
          >
            <span className="mobile-agent-menu-popover__item-label">{item.label}</span>
            <span className="mobile-agent-menu-popover__item-chevron" aria-hidden>
              ›
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** @deprecated 兼容旧引用名 */
export const MobileAgentMenuBar = MobileAgentMenuPopover
