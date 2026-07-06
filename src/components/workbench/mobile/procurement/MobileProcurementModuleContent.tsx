import type { ProcurementFulfillmentDetail } from '../../../../types/shortage'
import { useShortageStore } from '../../../../store/shortageStore'
import { MobileProcurementFulfillmentOverview } from './MobileProcurementFulfillmentOverview'
import { MobileProcurementCardList } from './MobileProcurementCardList'
import { useProcurementModuleItemNavigation } from './useProcurementModuleItemNavigation'

type MobileProcurementModuleContentProps = {
  variant: 'dock' | 'secondary'
}

export function MobileProcurementModuleContent({ variant }: MobileProcurementModuleContentProps) {
  const quickView = useShortageStore((s) => s.mobileProcurementQuickView) ?? 'delivery'
  const fulfillmentDetail = useShortageStore((s) => s.procurementFulfillmentDetail)
  const setProcurementFulfillmentDetail = useShortageStore((s) => s.setProcurementFulfillmentDetail)
  const openProcurementFulfillmentDetail = useShortageStore((s) => s.openProcurementFulfillmentDetail)
  const closeProcurementFulfillmentDetail = useShortageStore((s) => s.closeProcurementFulfillmentDetail)
  const embedded = variant === 'dock'
  const { openShortageSku, openOaSku, openFulfillmentDetail } = useProcurementModuleItemNavigation(variant)

  const handleFulfillmentDetailChange = (detail: ProcurementFulfillmentDetail | null) => {
    if (variant === 'secondary') {
      setProcurementFulfillmentDetail(detail)
      return
    }
    if (detail == null) {
      closeProcurementFulfillmentDetail()
      return
    }
    openProcurementFulfillmentDetail(detail)
  }

  if (quickView === 'fulfillment') {
    return (
      <MobileProcurementFulfillmentOverview
        embedded={embedded}
        fulfillmentDetail={fulfillmentDetail}
        onFulfillmentDetailChange={handleFulfillmentDetailChange}
        onFulfillmentItemClick={openFulfillmentDetail}
      />
    )
  }

  const sort = quickView === 'oa' ? 'oa' : 'delivery'

  const cardList = (
    <MobileProcurementCardList
      sortOverride={sort}
      onOpenShortageSku={openShortageSku}
      onOpenOaSku={openOaSku}
    />
  )

  return cardList
}
