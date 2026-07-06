import type { ReactNode } from 'react'
import {
  procurementModuleToSecondaryView,
  procurementQuickViewToModuleId,
  type ProcurementModuleId,
} from '../../../../utils/mobileProcurementModules'
import { useShortageStore } from '../../../../store/shortageStore'
import { MobileProcurementModuleContent } from './MobileProcurementModuleContent'
import { MobileProcurementModuleTabs } from './MobileProcurementModuleTabs'

type MobileProcurementModuleShellProps = {
  variant: 'dock' | 'secondary'
  header?: ReactNode
}

export function MobileProcurementModuleShell({ variant, header }: MobileProcurementModuleShellProps) {
  const collapsed = useShortageStore((s) => s.procurementDockCollapsed)
  const quickView = useShortageStore((s) => s.mobileProcurementQuickView)
  const fulfillmentDetail = useShortageStore((s) => s.procurementFulfillmentDetail)
  const setProcurementModule = useShortageStore((s) => s.setProcurementModule)
  const toggleProcurementDockCollapsed = useShortageStore((s) => s.toggleProcurementDockCollapsed)
  const openMobileSecondaryView = useShortageStore((s) => s.openMobileSecondaryView)
  const returnToMobileAgentChat = useShortageStore((s) => s.returnToMobileAgentChat)

  const inFulfillmentDetail = fulfillmentDetail != null
  const hideModuleChrome = inFulfillmentDetail

  const handleSelectModule = (module: ProcurementModuleId) => {
    const activeModule = procurementQuickViewToModuleId(quickView)

    if (variant === 'secondary') {
      if (module === activeModule) {
        returnToMobileAgentChat()
        return
      }
      setProcurementModule(module, { expand: true, openSecondary: true })
      return
    }

    if (module === activeModule && !collapsed) {
      openMobileSecondaryView(procurementModuleToSecondaryView(module))
      return
    }

    setProcurementModule(module, { expand: true })
  }

  const showBody = variant === 'secondary' || !collapsed

  return (
    <div
      className={`mobile-procurement-module-shell mobile-procurement-module-shell--${variant}${
        collapsed && variant === 'dock' ? ' mobile-procurement-module-shell--collapsed' : ''
      }${hideModuleChrome ? ' mobile-procurement-module-shell--detail' : ''}`}
    >
      {header && !hideModuleChrome ? header : null}
      {!hideModuleChrome ? (
        <MobileProcurementModuleTabs
          collapsed={variant === 'dock' && collapsed}
          collapsible={variant === 'dock'}
          onToggleCollapse={toggleProcurementDockCollapsed}
          onSelectModule={handleSelectModule}
        />
      ) : null}
      {showBody ? (
        <div
          className={
            variant === 'dock'
              ? 'mobile-procurement-dock__body'
              : 'mobile-procurement-module-shell__body'
          }
        >
          <MobileProcurementModuleContent variant={variant} />
        </div>
      ) : null}
    </div>
  )
}
