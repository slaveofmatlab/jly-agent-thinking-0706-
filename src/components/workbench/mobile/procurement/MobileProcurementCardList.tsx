import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useWorkbenchNavigation } from '../../../../routes/useWorkbenchNavigation'
import { useShortageStore } from '../../../../store/shortageStore'
import {
  getOaProgressCardMeta,
  getOaProgressProcurementGroups,
  getPendingProcurementGroups,
  getProcurementSkuOaBucket,
  getProcurementSkuOaLabel,
  getSkuEarliestAwaitingFormDate,
  getSupplierProcurementBatches,
  isProcurementSkuAwaitingForm,
  isProcurementSkuPageReadOnly,
  sortProcurementSkuGroups,
  type ProcurementListSort,
  type ProcurementSkuOaBucket,
} from '../../../../utils/shortageAggregations'
import type { ProcurementSkuGroup, ProductCategoryKey, SupplierProcurementBatch } from '../../../../types/shortage'
import type { SkuPageSearchParams } from '../../../../routes/paths'
import { formatSkuProductTitle } from '../../../../utils/productDisplay'
import { groupItemsByProductCategory } from '../../../../utils/productCategory'
import { resolveOaBillNoForSkuGroup, resolveOaSourceIdForSkuGroup } from '../../../../utils/procurementOaDetail'
import { MobileSwipePaginatedList, MOBILE_LIST_PAGE_SIZE } from './MobileSwipePaginatedList'
import { MobileDateRangePicker } from '../shared/MobileDateRangePicker'
import { clampBuyerOaDateRange } from '../../../../utils/buyerOa'

type OaProgressFilterTab = 'all' | 'completed' | 'in_progress'

const OA_TABS: { id: OaProgressFilterTab; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'completed', label: '已完成' },
  { id: 'in_progress', label: '进行中' },
]

function matchesOaProgressTab(
  bucket: ProcurementSkuOaBucket,
  tab: OaProgressFilterTab
): boolean {
  if (tab === 'all') return bucket !== 'none'
  if (tab === 'completed') return bucket === 'approved'
  return bucket === 'pending' || bucket === 'rejected'
}

type MobileProcurementCardListProps = {
  /** 对话内嵌面板使用消息上的排序，不读全局 store */
  sortOverride?: 'delivery' | 'supplier' | 'oa'
  onOpenShortageSku?: (sku: string, params?: SkuPageSearchParams) => void
  onOpenOaSku?: (sku: string, params?: SkuPageSearchParams) => void
}

type WorkflowSlide = 'shortage' | 'submit'

export function MobileProcurementCardList({
  sortOverride,
  onOpenShortageSku,
  onOpenOaSku,
}: MobileProcurementCardListProps = {}) {
  const todoOrders = useShortageStore((s) => s.orders)
  const todayShortageLoading = useShortageStore((s) => s.todayShortageLoading)
  const todayShortageError = useShortageStore((s) => s.todayShortageError)
  const loadTodayShortages = useShortageStore((s) => s.loadTodayShortages)
  const oaProgressOrders = useShortageStore((s) => s.oaProgressOrders)
  const oaProgressLoading = useShortageStore((s) => s.oaProgressLoading)
  const buyerOaStartDate = useShortageStore((s) => s.buyerOaStartDate)
  const buyerOaEndDate = useShortageStore((s) => s.buyerOaEndDate)
  const setBuyerOaDateRange = useShortageStore((s) => s.setBuyerOaDateRange)
  const loadBuyerOaProgress = useShortageStore((s) => s.loadBuyerOaProgress)
  const sort = sortOverride ?? useShortageStore((s) => s.procurementListSort) ?? 'delivery'
  const submitSupplierProcurementBatch = useShortageStore((s) => s.submitSupplierProcurementBatch)
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const { openSkuPage } = useWorkbenchNavigation(role)
  const openShortageItem = onOpenShortageSku ?? openSkuPage
  const openOaItem = onOpenOaSku ?? openSkuPage
  const [oaTab, setOaTab] = useState<OaProgressFilterTab>('all')
  const [categoryTab, setCategoryTab] = useState<ProductCategoryKey | null>(null)
  const activeSlide = useShortageStore((s) => s.procurementWorkflowSlide)
  const setProcurementWorkflowSlide = useShortageStore((s) => s.setProcurementWorkflowSlide)
  const carouselRef = useRef<HTMLDivElement>(null)
  const prevBatchCountRef = useRef(0)
  const prevWorkflowModeRef = useRef(false)
  /** 程序化滚动期间忽略 onScroll，避免选中态来回闪烁 */
  const programmaticSlideRef = useRef<WorkflowSlide | null>(null)
  const programmaticScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [submittingSupplier, setSubmittingSupplier] = useState<string | null>(null)
  const [oaDateOpen, setOaDateOpen] = useState(false)

  const handleSubmitBatch = async (supplier: string) => {
    if (submittingSupplier) return
    setSubmittingSupplier(supplier)
    try {
      await submitSupplierProcurementBatch(supplier)
    } finally {
      setSubmittingSupplier(null)
    }
  }

  const sortByOa = sort === 'oa'
  const orders = sortByOa ? oaProgressOrders : todoOrders
  const workflowMode = sort === 'delivery' || sort === 'supplier'

  useEffect(() => {
    if (role !== 'procurement' || sortByOa) return
    if (todoOrders.length === 0 && !todayShortageLoading) {
      void loadTodayShortages()
    }
  }, [role, sortByOa, todoOrders.length, todayShortageLoading, loadTodayShortages])

  useEffect(() => {
    if (!sortByOa) return
    void loadBuyerOaProgress()
  }, [sortByOa, loadBuyerOaProgress, buyerOaStartDate, buyerOaEndDate])

  const supplierBatches = useMemo(
    () => (workflowMode ? getSupplierProcurementBatches(orders) : []),
    [orders, workflowMode]
  )

  const oaProgressGroups = useMemo(
    () => (sortByOa ? getOaProgressProcurementGroups(orders) : []),
    [orders, sortByOa]
  )

  const oaTabCounts = useMemo(() => {
    const counts: Record<OaProgressFilterTab, number> = {
      all: 0,
      completed: 0,
      in_progress: 0,
    }
    for (const g of oaProgressGroups) {
      const bucket = getProcurementSkuOaBucket(g, orders)
      if (bucket === 'none') continue
      counts.all += 1
      if (bucket === 'approved') counts.completed += 1
      if (bucket === 'pending' || bucket === 'rejected') counts.in_progress += 1
    }
    return counts
  }, [oaProgressGroups, orders])

  const sortedGroups = useMemo(() => {
    const source = sortByOa ? oaProgressGroups : getPendingProcurementGroups(orders)
    const list = sortByOa
      ? source.filter((g) =>
          matchesOaProgressTab(getProcurementSkuOaBucket(g, orders), oaTab)
        )
      : source
    return sortProcurementSkuGroups(list, orders, sortByOa ? sort : 'delivery')
  }, [orders, sort, oaTab, sortByOa, oaProgressGroups])

  const taskGroups = useMemo(() => {
    if (sortByOa) return sortedGroups
    return sortedGroups.filter((g) => isProcurementSkuAwaitingForm(g, orders))
  }, [sortedGroups, sortByOa, orders])

  const categorySections = useMemo(() => {
    if (sortByOa) return []
    return groupItemsByProductCategory(taskGroups)
  }, [taskGroups, sortByOa])

  useEffect(() => {
    if (sortByOa || categorySections.length === 0) {
      setCategoryTab(null)
      return
    }
    if (categoryTab == null || !categorySections.some((s) => s.key === categoryTab)) {
      setCategoryTab(categorySections[0].key)
    }
  }, [categorySections, categoryTab, sortByOa])

  const activeCategory =
    categorySections.find((s) => s.key === categoryTab) ?? categorySections[0] ?? null

  const displayGroups = sortByOa ? sortedGroups : (activeCategory?.items ?? [])

  const activeTabLabel = OA_TABS.find((t) => t.id === oaTab)?.label ?? ''
  const oaTotalCount = oaProgressGroups.length
  const oaVisibleEnd = Math.min(MOBILE_LIST_PAGE_SIZE, sortedGroups.length)
  const oaTitleRange =
    sortedGroups.length > 0
      ? `（1-${oaVisibleEnd}个/共${oaTotalCount}个）`
      : oaTotalCount > 0
        ? `（共${oaTotalCount}个）`
        : ''
  const titleId = sortByOa ? 'mobile-task-list-oa-title' : 'mobile-task-list-workflow-title'
  const oaDateChipLabel = `${buyerOaStartDate.slice(5)} ~ ${buyerOaEndDate.slice(5)}`

  const step1Active = taskGroups.length > 0
  const pendingSkuCount = taskGroups.length
  /** 与 Tab2 卡片一致：按供应商合并后的待提交批次数，非酒店 PO 行数 */
  const pendingOrderCount = supplierBatches.length
  const pendingHotelPoCount = useMemo(
    () => supplierBatches.reduce((sum, batch) => sum + batch.lineCount, 0),
    [supplierBatches]
  )

  const syncCarouselScrollLeft = (slide: WorkflowSlide, instant: boolean) => {
    const el = carouselRef.current
    if (!el || el.clientWidth <= 0) return
    const left = (slide === 'shortage' ? 0 : 1) * el.clientWidth
    if (instant) {
      el.style.scrollBehavior = 'auto'
      el.scrollLeft = left
      requestAnimationFrame(() => {
        el.style.scrollBehavior = ''
      })
    } else {
      el.scrollTo({ left, behavior: 'smooth' })
    }
  }

  const clearProgrammaticScroll = () => {
    programmaticSlideRef.current = null
    if (programmaticScrollTimerRef.current != null) {
      clearTimeout(programmaticScrollTimerRef.current)
      programmaticScrollTimerRef.current = null
    }
  }

  const scrollToSlide = (slide: WorkflowSlide, options?: { instant?: boolean }) => {
    const instant = options?.instant ?? false
    syncCarouselScrollLeft(slide, instant)

    if (instant) {
      clearProgrammaticScroll()
    } else {
      programmaticSlideRef.current = slide
      if (programmaticScrollTimerRef.current != null) {
        clearTimeout(programmaticScrollTimerRef.current)
      }
      const el = carouselRef.current
      const onScrollEnd = () => {
        clearProgrammaticScroll()
        el?.removeEventListener('scrollend', onScrollEnd)
      }
      el?.addEventListener('scrollend', onScrollEnd, { once: true })
      // scrollend 未支持时的兜底
      programmaticScrollTimerRef.current = setTimeout(clearProgrammaticScroll, 500)
    }

    if (useShortageStore.getState().procurementWorkflowSlide !== slide) {
      setProcurementWorkflowSlide(slide)
    }
  }

  const handleCarouselScroll = () => {
    if (programmaticSlideRef.current) return
    const el = carouselRef.current
    if (!el || el.clientWidth <= 0) return
    const index = Math.round(el.scrollLeft / el.clientWidth)
    const slide: WorkflowSlide = index === 0 ? 'shortage' : 'submit'
    if (useShortageStore.getState().procurementWorkflowSlide !== slide) {
      setProcurementWorkflowSlide(slide)
    }
  }

  const bindCarouselRef = (el: HTMLDivElement | null) => {
    carouselRef.current = el
    if (!el || !workflowMode) return
    const slide = useShortageStore.getState().procurementWorkflowSlide
    if (el.clientWidth <= 0) return
    el.style.scrollBehavior = 'auto'
    el.scrollLeft = (slide === 'shortage' ? 0 : 1) * el.clientWidth
    el.style.scrollBehavior = ''
  }

  // 从 SKU 页 / 其他底部 tab 切回时按 store 瞬间恢复轮播位置，避免滑动动效
  useLayoutEffect(() => {
    if (!workflowMode) {
      prevWorkflowModeRef.current = false
      return
    }
    const reactivated = !prevWorkflowModeRef.current
    prevWorkflowModeRef.current = true

    const el = carouselRef.current
    if (!el) return

    const restore = () => {
      if (el.clientWidth <= 0) return false
      const slide = useShortageStore.getState().procurementWorkflowSlide
      syncCarouselScrollLeft(slide, true)
      return true
    }

    let resizeObserver: ResizeObserver | undefined
    if (!restore()) {
      resizeObserver = new ResizeObserver(() => {
        if (restore()) resizeObserver?.disconnect()
      })
      resizeObserver.observe(el)
    }

    if (reactivated) {
      prevBatchCountRef.current = supplierBatches.length
    }

    return () => resizeObserver?.disconnect()
  }, [workflowMode])

  useEffect(() => () => clearProgrammaticScroll(), [])

  useEffect(() => {
    if (!workflowMode) return
    if (taskGroups.length === 0 && supplierBatches.length > 0) {
      const currentSlide = useShortageStore.getState().procurementWorkflowSlide
      if (currentSlide === 'submit') return
      requestAnimationFrame(() => scrollToSlide('submit'))
    }
  }, [workflowMode, taskGroups.length, supplierBatches.length])

  useEffect(() => {
    if (!workflowMode) return
    if (supplierBatches.length > prevBatchCountRef.current && supplierBatches.length > 0) {
      requestAnimationFrame(() => scrollToSlide('submit'))
    }
    prevBatchCountRef.current = supplierBatches.length
  }, [workflowMode, supplierBatches.length])

  return (
    <section className="mobile-task-list-section" aria-labelledby={titleId}>
      <h2 id={titleId} className="mobile-task-list-section__title">
        {sortByOa ? (
          <>
            OA进度
            {oaTitleRange ? (
              <span className="mobile-task-list-section__title-note">{oaTitleRange}</span>
            ) : null}
          </>
        ) : (
          '缺货采购处理'
        )}
      </h2>

      {!sortByOa && todayShortageError ? (
        <div className="mobile-procurement-sync-banner mobile-procurement-sync-banner--error" role="alert">
          <p className="mobile-procurement-sync-banner__text">{todayShortageError}</p>
          <button
            type="button"
            className="mobile-procurement-sync-banner__retry"
            onClick={() => void loadTodayShortages()}
          >
            重试
          </button>
        </div>
      ) : null}

      {!sortByOa && todayShortageLoading ? (
        <p className="mobile-shortage-home__empty mobile-procurement-sync-banner__loading" role="status">
          缺货数据加载中…
        </p>
      ) : null}

      {sortByOa ? (
        <div className="mobile-task-list-section__date-filter" aria-label="日期筛选">
          <button
            type="button"
            className={`sales-history-chip sales-history-chip--date${
              oaDateOpen ? ' sales-history-chip--active' : ''
            }`}
            onClick={() => setOaDateOpen((v) => !v)}
            aria-expanded={oaDateOpen}
          >
            <span aria-hidden>📅</span>
            {oaDateChipLabel}
          </button>
        </div>
      ) : null}

      {workflowMode ? (
        <>
          <ProcurementTaskPipeline
            activeSlide={activeSlide}
            pendingSkuCount={pendingSkuCount}
            pendingOrderCount={pendingOrderCount}
            pendingHotelPoCount={pendingHotelPoCount}
            onSelectSlide={scrollToSlide}
          />
          <div
            ref={bindCarouselRef}
            className="mobile-procurement-carousel"
            onScroll={handleCarouselScroll}
          >
            <div
              className={`mobile-procurement-carousel__pane${
                activeSlide === 'shortage' ? ' mobile-procurement-carousel__pane--active' : ''
              }`}
            >
              <ProcurementWorkflowPane title="处理缺货信息">
                {!todayShortageLoading && taskGroups.length > 0 ? (
                  <>
                    <div
                      className="mobile-task-list-section__category-tabs"
                      role="tablist"
                      aria-label="品类"
                    >
                      {categorySections.map((section) => (
                        <button
                          key={section.key}
                          type="button"
                          role="tab"
                          aria-selected={categoryTab === section.key}
                          className={`mobile-task-list-section__category-tab${
                            categoryTab === section.key
                              ? ' mobile-task-list-section__category-tab--active'
                              : ''
                          }`}
                          onClick={() => setCategoryTab(section.key)}
                        >
                          {section.label}
                          <span className="mobile-task-list-section__category-count">
                            {section.items.length}
                          </span>
                        </button>
                      ))}
                    </div>
                    {displayGroups.length > 0 ? (
                      <MobileSwipePaginatedList
                        listTag="ol"
                        listClassName="mobile-home-task-list"
                        items={displayGroups}
                        resetKey={`${activeCategory?.key ?? 'none'}:${displayGroups.length}`}
                        getItemKey={(g) => g.sku}
                        doneLabel={(total) => `已加载全部 ${total} 个品项`}
                      >
                        {(g, index) => (
                          <ProcurementTaskListItem
                            key={g.sku}
                            group={g}
                            index={index}
                            sort="delivery"
                            orders={orders}
                            onOpen={() =>
                              openShortageItem(g.sku, {
                                readOnly: false,
                                headerLabel: '待采购处理',
                              })
                            }
                          />
                        )}
                      </MobileSwipePaginatedList>
                    ) : null}
                  </>
                ) : !todayShortageLoading && !todayShortageError ? (
                  <p className="mobile-shortage-home__empty">今日暂无待处理缺货品项。</p>
                ) : null}
              </ProcurementWorkflowPane>
            </div>
            <div
              className={`mobile-procurement-carousel__pane${
                activeSlide === 'submit' ? ' mobile-procurement-carousel__pane--active' : ''
              }`}
            >
              <ProcurementWorkflowPane title="提交采购订单">
                {supplierBatches.length === 0 ? (
                  <p className="mobile-shortage-home__empty">
                    {step1Active
                      ? '完成左侧各品缺货信息提交后，将按供应商合并显示在此。'
                      : '填写并提交各品缺货信息后，将按供应商合并显示在此。'}
                  </p>
                ) : (
                  <MobileSwipePaginatedList
                    listTag="ol"
                    listClassName="mobile-supplier-batch-list"
                    items={supplierBatches}
                    resetKey={supplierBatches.length}
                    getItemKey={(batch) => batch.supplierName}
                    doneLabel={(total) => `已加载全部 ${total} 个供应商批次`}
                  >
                    {(batch) => (
                      <SupplierBatchCard
                        key={batch.supplierName}
                        batch={batch}
                        onSubmit={() => void handleSubmitBatch(batch.supplierName)}
                        submitting={submittingSupplier === batch.supplierName}
                        onOpenSku={(sku) =>
                          openShortageItem(sku, {
                            readOnly: true,
                            headerLabel: '已处理 · 待提交',
                          })
                        }
                      />
                    )}
                  </MobileSwipePaginatedList>
                )}
              </ProcurementWorkflowPane>
            </div>
          </div>
          <div className="mobile-procurement-carousel__dots" aria-hidden>
            <span
              className={`mobile-procurement-carousel__dot${
                activeSlide === 'shortage' ? ' mobile-procurement-carousel__dot--active' : ''
              }`}
            />
            <span
              className={`mobile-procurement-carousel__dot${
                activeSlide === 'submit' ? ' mobile-procurement-carousel__dot--active' : ''
              }`}
            />
          </div>
        </>
      ) : null}

      {sortByOa ? (
        <div className="mobile-task-list-section__tabs" role="tablist" aria-label="OA 状态">
          {OA_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={oaTab === tab.id}
              className={`mobile-task-list-section__tab${oaTab === tab.id ? ' mobile-task-list-section__tab--active' : ''}`}
              onClick={() => setOaTab(tab.id)}
            >
              {tab.label}
              <span className="mobile-task-list-section__tab-count">{oaTabCounts[tab.id]}</span>
            </button>
          ))}
        </div>
      ) : null}

      {sortByOa ? (
        oaProgressLoading ? (
          <p className="mobile-shortage-home__empty" role="status">
            OA 进度加载中…
          </p>
        ) : sortedGroups.length === 0 ? (
          <p className="mobile-shortage-home__empty">
            {oaProgressGroups.length === 0
              ? '暂无 OA 进度数据。'
              : `${activeTabLabel}暂无已提交品项。`}
          </p>
        ) : (
          <MobileSwipePaginatedList
            listTag="ol"
            listClassName="mobile-home-task-list"
            items={sortedGroups}
            resetKey={`${oaTab}:${buyerOaStartDate}:${buyerOaEndDate}:${sortedGroups.length}`}
            getItemKey={(g) => g.sku}
            doneLabel={(total) => `已加载全部 ${total} 个品项`}
          >
            {(g, index) => (
              <ProcurementTaskListItem
                key={g.sku}
                group={g}
                index={index}
                sort="oa"
                orders={orders}
                onOpen={() => {
                  const oaBucket = getProcurementSkuOaBucket(g, orders)
                  const headerLabel =
                    oaBucket === 'rejected'
                      ? '已驳回'
                      : oaBucket === 'pending'
                        ? '审批中'
                        : oaBucket === 'approved'
                          ? '已通过'
                          : '待采购处理'
                  const oaPreview =
                    oaBucket === 'rejected'
                      ? 'rejected'
                      : oaBucket === 'approved'
                        ? 'approved'
                        : undefined
                  openOaItem(g.sku, {
                    readOnly: isProcurementSkuPageReadOnly(g, orders),
                    headerLabel,
                    oaPreview,
                    billNo: resolveOaBillNoForSkuGroup(g, orders),
                    sourceId: resolveOaSourceIdForSkuGroup(g, orders),
                  })
                }}
              />
            )}
          </MobileSwipePaginatedList>
        )
      ) : null}

      {sortByOa && oaDateOpen ? (
        <MobileDateRangePicker
          start={buyerOaStartDate}
          end={buyerOaEndDate}
          title="选择提交日期"
          onClose={() => setOaDateOpen(false)}
          onConfirm={(startDate, endDate) => {
            const { startDate: nextStart, endDate: nextEnd } = clampBuyerOaDateRange(startDate, endDate)
            setBuyerOaDateRange(nextStart, nextEnd)
            setOaDateOpen(false)
          }}
        />
      ) : null}
    </section>
  )
}

function ProcurementTaskPipeline({
  activeSlide,
  pendingSkuCount,
  pendingOrderCount,
  pendingHotelPoCount,
  onSelectSlide,
}: {
  activeSlide: WorkflowSlide
  pendingSkuCount: number
  pendingOrderCount: number
  pendingHotelPoCount: number
  onSelectSlide: (slide: WorkflowSlide) => void
}) {
  return (
    <div className="mobile-procurement-pipeline" role="tablist" aria-label="采购处理流程">
      <button
        type="button"
        role="tab"
        aria-selected={activeSlide === 'shortage'}
        className={`mobile-procurement-pipeline__step${
          activeSlide === 'shortage' ? ' mobile-procurement-pipeline__step--active' : ''
        }`}
        onClick={() => onSelectSlide('shortage')}
      >
        <span className="mobile-procurement-pipeline__step-index">1</span>
        <span className="mobile-procurement-pipeline__step-label">处理缺货信息</span>
        <span
          className={`mobile-procurement-pipeline__step-meta${
            pendingSkuCount > 0 ? ' mobile-procurement-pipeline__step-meta--pending' : ''
          }`}
        >
          {pendingSkuCount > 0 ? `${pendingSkuCount} 品待处理` : '暂无待处理'}
        </span>
      </button>
      <span className="mobile-procurement-pipeline__connector" aria-hidden />
      <button
        type="button"
        role="tab"
        aria-selected={activeSlide === 'submit'}
        className={`mobile-procurement-pipeline__step${
          activeSlide === 'submit' ? ' mobile-procurement-pipeline__step--active' : ''
        }`}
        onClick={() => onSelectSlide('submit')}
      >
        <span className="mobile-procurement-pipeline__step-index">2</span>
        <span className="mobile-procurement-pipeline__step-label">提交采购订单</span>
        <span
          className={`mobile-procurement-pipeline__step-meta${
            pendingOrderCount > 0 ? ' mobile-procurement-pipeline__step-meta--pending' : ''
          }`}
        >
          {pendingOrderCount > 0
            ? pendingHotelPoCount > pendingOrderCount
              ? `${pendingOrderCount} 批待提交 · ${pendingHotelPoCount} PO`
              : `${pendingOrderCount} 批待提交`
            : '暂无待提交'}
        </span>
      </button>
    </div>
  )
}

function ProcurementWorkflowPane({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="mobile-procurement-pane">
      <div className="mobile-procurement-pane__head">
        <h3 className="mobile-procurement-pane__title">{title}</h3>
      </div>
      {children}
    </div>
  )
}

function SupplierBatchCard({
  batch,
  onSubmit,
  onOpenSku,
  submitting = false,
}: {
  batch: SupplierProcurementBatch
  onSubmit: () => void
  onOpenSku: (sku: string) => void
  submitting?: boolean
}) {
  return (
    <li className="mobile-supplier-batch-card">
      <div className="mobile-supplier-batch-card__head">
        <div>
          <p className="mobile-supplier-batch-card__name">{batch.supplierName}</p>
          <p className="mobile-supplier-batch-card__meta">
            {batch.skuCount} 个品 · {batch.lineCount} 个酒店 PO · ¥
            {batch.totalAmount.toLocaleString()}
          </p>
        </div>
        <span className="mobile-supplier-batch-card__badge">待提交</span>
      </div>
      <ul className="mobile-supplier-batch-card__products">
        {batch.skuGroups.map((g) => (
          <li key={g.sku}>
            <button
              type="button"
              className="mobile-supplier-batch-card__product"
              onClick={() => onOpenSku(g.sku)}
            >
              <span className="mobile-supplier-batch-card__product-name">
                {formatSkuProductTitle(g.productName, g.spec)}
              </span>
              <span className="mobile-supplier-batch-card__product-gap">
                缺 {g.totalGap}
                {g.unit}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="mobile-supplier-batch-card__submit"
        onClick={onSubmit}
        disabled={submitting}
      >
        {submitting ? '提交中…' : '提交采购订单与 OA'}
      </button>
    </li>
  )
}

function ProcurementTaskListItem({
  group,
  index,
  sort,
  orders,
  onOpen,
}: {
  group: ProcurementSkuGroup
  index: number
  sort: ProcurementListSort
  orders: ReturnType<typeof useShortageStore.getState>['orders']
  onOpen: () => void
}) {
  const deliveryDate = getSkuEarliestAwaitingFormDate(group, orders).slice(5)
  const oaBucket = sort === 'oa' ? getProcurementSkuOaBucket(group, orders) : null
  const oaLabel = oaBucket != null ? getProcurementSkuOaLabel(oaBucket) : null
  const oaMeta = sort === 'oa' ? getOaProgressCardMeta(group, orders) : null

  return (
    <li>
      <button
        type="button"
        className="mobile-home-task-list__item mobile-home-task-list__item--urgent"
        onClick={onOpen}
      >
        <span className="mobile-home-task-list__index" aria-hidden>
          {index + 1}
        </span>
        <span className="mobile-home-task-list__body">
          <span className="mobile-home-task-list__title">
            {formatSkuProductTitle(group.productName, group.spec)}
          </span>
          {sort === 'oa' && oaMeta ? (
            <span className="mobile-home-task-list__sub">
              订单编号：{oaMeta.billNo} · 提交时间：{oaMeta.submitTime}
            </span>
          ) : (
            <span className="mobile-home-task-list__sub">
              共缺 {group.totalGap}
              {group.unit} · 涉及 {group.lineCount} 个酒店 PO
              {sort === 'oa' ? ` · 最早交期 ${deliveryDate}` : ''}
            </span>
          )}
          {sort === 'delivery' ? (
            <span
              className="mobile-home-task-list__delivery"
              aria-label={`最早要求交期 ${deliveryDate}`}
            >
              最早交期{' '}
              <span className="mobile-home-task-list__delivery-date">{deliveryDate}</span>
            </span>
          ) : null}
          {oaLabel && oaBucket ? (
            <span
              className={`mobile-home-task-list__oa mobile-home-task-list__oa--${oaBucket}`}
              aria-label={oaLabel}
            >
              {oaLabel}
            </span>
          ) : null}
        </span>
        <span className="mobile-home-task-list__chevron" aria-hidden>
          ›
        </span>
      </button>
    </li>
  )
}
