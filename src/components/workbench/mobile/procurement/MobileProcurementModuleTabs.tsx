import {
  PROCUREMENT_MODULE_TABS,
  procurementQuickViewToModuleId,
  type ProcurementModuleId,
} from '../../../../utils/mobileProcurementModules'
import { useShortageStore } from '../../../../store/shortageStore'

type MobileProcurementModuleTabsProps = {
  collapsed: boolean
  collapsible?: boolean
  onToggleCollapse: () => void
  onSelectModule: (module: ProcurementModuleId) => void
}

export function MobileProcurementModuleTabs({
  collapsed,
  collapsible = true,
  onToggleCollapse,
  onSelectModule,
}: MobileProcurementModuleTabsProps) {
  const quickView = useShortageStore((s) => s.mobileProcurementQuickView)
  const activeModule = procurementQuickViewToModuleId(quickView)

  return (
    <div className="mobile-procurement-module-tabs">
      <div className="mobile-procurement-module-tabs__row" role="tablist" aria-label="采购功能模块">
        {PROCUREMENT_MODULE_TABS.map((tab) => {
          const isActive = tab.id === activeModule
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`mobile-procurement-module-tabs__tab${
                isActive ? ' mobile-procurement-module-tabs__tab--active' : ''
              }`}
              onClick={() => onSelectModule(tab.id)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
      <div className="mobile-procurement-module-tabs__markers">
        {PROCUREMENT_MODULE_TABS.map((tab) => {
          const isActive = tab.id === activeModule
          return (
            <div key={tab.id} className="mobile-procurement-module-tabs__marker-slot">
              {isActive ? (
                collapsible ? (
                  <button
                    type="button"
                    className={`mobile-procurement-module-tabs__foot${
                      collapsed ? ' mobile-procurement-module-tabs__foot--collapsed' : ''
                    }`}
                    onClick={onToggleCollapse}
                    aria-expanded={!collapsed}
                    aria-label={collapsed ? '展开当前功能模块' : '折叠当前功能模块'}
                  >
                    <span className="mobile-procurement-module-tabs__foot-icon" aria-hidden />
                  </button>
                ) : (
                  <span className="mobile-procurement-module-tabs__foot mobile-procurement-module-tabs__foot--static">
                    <span className="mobile-procurement-module-tabs__foot-icon" aria-hidden />
                  </span>
                )
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
