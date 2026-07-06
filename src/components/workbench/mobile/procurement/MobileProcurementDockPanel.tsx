import { useShortageStore } from '../../../../store/shortageStore'
import { MobileProcurementModuleShell } from './MobileProcurementModuleShell'

export function MobileProcurementDockPanel() {
  const role = useShortageStore((s) => s.role)

  if (role !== 'procurement') return null

  return (
    <section className="mobile-procurement-dock" aria-label="采购功能模块">
      <MobileProcurementModuleShell variant="dock" />
    </section>
  )
}
