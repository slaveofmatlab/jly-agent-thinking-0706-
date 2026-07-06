import {
  PROCUREMENT_MODULE_TABS,
  procurementSecondaryViewToModule,
  type ProcurementModuleId,
} from '../../../../utils/mobileProcurementModules'
import type { MobileSecondaryView } from '../../../../types/shortage'
import { useShortageStore } from '../../../../store/shortageStore'

type MobileProcurementModuleCardProps = {
  /** 用户点选的功能模块，用于卡片内高亮 */
  activeView?: MobileSecondaryView
}

/** 采购端对话卡片：三栏功能模块，点击直接进入独立二级页 */
export function MobileProcurementModuleCard({ activeView }: MobileProcurementModuleCardProps) {
  const setProcurementModule = useShortageStore((s) => s.setProcurementModule)
  const activeModule =
    (activeView ? procurementSecondaryViewToModule(activeView) : null) ?? 'shortage'

  const openModule = (module: ProcurementModuleId) => {
    setProcurementModule(module, { expand: true, openSecondary: true })
  }

  return (
    <div className="mobile-procurement-module-card">
      <div
        className="mobile-procurement-module-tabs__row mobile-procurement-module-card__tabs"
        role="tablist"
        aria-label="采购功能模块"
      >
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
              onClick={() => openModule(tab.id)}
            >
              {tab.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
