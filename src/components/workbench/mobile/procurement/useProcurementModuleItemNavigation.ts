import type { ProcurementFulfillmentDetail } from '../../../../types/shortage'
import type { SkuPageSearchParams } from '../../../../routes/paths'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useWorkbenchNavigation } from '../../../../routes/useWorkbenchNavigation'
import { useShortageStore } from '../../../../store/shortageStore'

type ModuleItemNavigationVariant = 'dock' | 'secondary'

export function useProcurementModuleItemNavigation(variant: ModuleItemNavigationVariant) {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const { openSkuPage } = useWorkbenchNavigation(role)
  const setProcurementFulfillmentDetail = useShortageStore((s) => s.setProcurementFulfillmentDetail)
  const setProcurementModule = useShortageStore((s) => s.setProcurementModule)

  const openShortageSku = (sku: string, params?: SkuPageSearchParams) => {
    openSkuPage(sku, params)
  }

  const openOaSku = (sku: string, params?: SkuPageSearchParams) => {
    openSkuPage(sku, params)
  }

  const openFulfillmentDetail = (detail: ProcurementFulfillmentDetail) => {
    if (variant === 'dock') {
      // 预览区点击品项：先进入二级履约总览，再在二级页内点品项下钻 PO 明细
      setProcurementModule('fulfillment', { expand: true, openSecondary: true })
      return
    }
    setProcurementFulfillmentDetail(detail)
  }

  return {
    openShortageSku,
    openOaSku,
    openFulfillmentDetail,
  }
}
