import { useEffect, useMemo, type ReactNode } from 'react'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import type { MobileSecondaryView } from '../../../../types/shortage'
import {
  buildProcurementOaCardSnapshot,
  buildProcurementShortageCardSnapshot,
} from '../../../../utils/mobileProcurementModuleCards'
import type { ProcurementModuleId } from '../../../../utils/mobileProcurementModules'
import {
  getSecondaryViewCardHint,
  isMobileSecondaryViewAllowed,
} from '../../../../utils/mobileSecondaryViews'
import { MobileProcurementFulfillmentHomeCard } from './MobileProcurementFulfillmentHomeCard'

type PreviewCardShellProps = {
  title: string
  hint?: string
  emptyText?: string
  hasData: boolean
  onOpen?: () => void
  children?: ReactNode
}

function PreviewCardShell({ title, hint, emptyText, hasData, onOpen, children }: PreviewCardShellProps) {
  if (!hasData) {
    return (
      <div className="mobile-procurement-preview-card mobile-procurement-preview-card--empty">
        <p className="mobile-procurement-preview-card__title">{title}</p>
        <p className="mobile-procurement-preview-card__empty">{emptyText}</p>
      </div>
    )
  }

  return (
    <div className="mobile-procurement-preview-card">
      <p className="mobile-procurement-preview-card__title">{title}</p>
      <div
        className="mobile-procurement-preview-card__body mobile-agent-function-card"
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onOpen?.()
          }
        }}
      >
        {children}
      </div>
      {hint ? <p className="mobile-procurement-preview-card__hint">{hint}</p> : null}
    </div>
  )
}

function useOpenProcurementModule() {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const setProcurementModule = useShortageStore((s) => s.setProcurementModule)
  const setToast = useShortageStore((s) => s.setToast)

  return (module: ProcurementModuleId, view: MobileSecondaryView) => {
    if (!isMobileSecondaryViewAllowed(view, role)) {
      setToast('该功能仅可在采购端使用')
      return
    }
    setProcurementModule(module, { expand: true, openSecondary: true })
  }
}

function ShortagePreviewCard() {
  const orders = useShortageStore((s) => s.orders)
  const openModule = useOpenProcurementModule()
  const snapshot = useMemo(() => buildProcurementShortageCardSnapshot(orders), [orders])

  return (
    <PreviewCardShell
      title="缺货采购处理"
      hint={getSecondaryViewCardHint('procurement_shortage', 'procurement')}
      emptyText={snapshot.emptyText}
      hasData={snapshot.hasData}
      onOpen={() => openModule('shortage', 'procurement_shortage')}
    >
      <div className="mobile-procurement-preview-card__shortage">
        <p className="mobile-procurement-preview-card__label">处理缺货信息</p>
        <p className="mobile-procurement-preview-card__meta mobile-procurement-preview-card__meta--pending">
          {snapshot.pendingSkuCount > 0
            ? `${snapshot.pendingSkuCount} 品待处理`
            : '暂无待处理'}
        </p>
      </div>
    </PreviewCardShell>
  )
}

function OaPreviewCard() {
  const oaProgressOrders = useShortageStore((s) => s.oaProgressOrders)
  const loadBuyerOaProgress = useShortageStore((s) => s.loadBuyerOaProgress)
  const openModule = useOpenProcurementModule()
  const snapshot = useMemo(
    () => buildProcurementOaCardSnapshot(oaProgressOrders),
    [oaProgressOrders],
  )

  useEffect(() => {
    void loadBuyerOaProgress()
  }, [loadBuyerOaProgress])

  return (
    <PreviewCardShell
      title="OA 进度"
      hint={getSecondaryViewCardHint('procurement_oa', 'procurement')}
      emptyText={snapshot.emptyText}
      hasData={snapshot.hasData}
      onOpen={() => openModule('progress', 'procurement_oa')}
    >
      <section className="sales-history-summary" aria-label="OA 进度统计">
        <div className="sales-history-summary__item">
          <strong>{snapshot.total}</strong>
          <span>全部</span>
        </div>
        <div className="sales-history-summary__item">
          <strong>{snapshot.completed}</strong>
          <span>已完成</span>
        </div>
        <div className="sales-history-summary__item">
          <strong>{snapshot.inProgress}</strong>
          <span>进行中</span>
        </div>
      </section>
    </PreviewCardShell>
  )
}

function FulfillmentPreviewCard() {
  return (
    <div className="mobile-procurement-preview-card">
      <MobileProcurementFulfillmentHomeCard />
      <p className="mobile-procurement-preview-card__hint">
        {getSecondaryViewCardHint('fulfillment_overview', 'procurement')}
      </p>
    </div>
  )
}

const VIEW_CARD: Record<
  Extract<MobileSecondaryView, 'procurement_shortage' | 'procurement_oa' | 'fulfillment_overview'>,
  () => React.ReactElement
> = {
  procurement_shortage: ShortagePreviewCard,
  procurement_oa: OaPreviewCard,
  fulfillment_overview: FulfillmentPreviewCard,
}

/** 采购端单模块预览卡片（对话回复） */
export function MobileProcurementModulePreviewCard({
  view,
}: {
  view: Extract<MobileSecondaryView, 'procurement_shortage' | 'procurement_oa' | 'fulfillment_overview'>
}) {
  const Card = VIEW_CARD[view]
  return <Card />
}

/** 采购端开场：缺货处理 + 进度查询 + 履约总览 */
export function MobileProcurementOpeningCards() {
  return (
    <div className="mobile-procurement-preview-cards">
      <ShortagePreviewCard />
      <OaPreviewCard />
      <FulfillmentPreviewCard />
    </div>
  )
}
