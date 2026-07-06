import { useEffect, useMemo, useRef, useState } from 'react'
import { useShortageStore } from '../store/shortageStore'
import type { ProcurementPoFormState, SkuHotelSubRow } from '../types/shortage'
import {
  DELIVERY_METHOD_LABEL,
  PROCUREMENT_FULFILLMENT_CHOICE_LABEL,
} from '../constants/shortageLabels'
import { getProcurementSkuGroupForPage, getProcurementSkuOaBucket } from '../utils/shortageAggregations'
import { procurementSkuPageHint } from '../utils/mobileFulfillmentData'
import { formatSkuProductTitle } from '../utils/productDisplay'
import { createPoFormState } from '../utils/procurementFormDefaults'
import {
  buildPoFormStateFromOrders,
  buildProcurementOaPoOverlayModel,
  resolvePreviewOaRequestNo,
} from '../utils/procurementOaPreview'
import { resolveOaSourceIdForSkuGroup } from '../utils/procurementOaDetail'
import {
  fetchSuppliersByProduct,
  resolveCandidateBackendSupplierId,
  resolveSuppliersFromByProductResponse,
} from '../utils/procurementSupplierLookup'
import { validateProcurementSkuSubmit } from '../utils/validateProcurementSkuSubmit'
import { ProcurementSupplierSelect } from '../components/workbench/mobile/procurement/ProcurementSupplierSelect'
import { ProcurementEtaField } from '../components/workbench/mobile/procurement/ProcurementEtaField'
import type { SupplierCandidate } from '../types/shortage'
import { MobileProcurementOaPoOverlay } from '../components/workbench/mobile/procurement/MobileProcurementOaPoOverlay'
import { OA_NOTIFY_PREVIEW_SKU } from '../constants/oaNotifyPreview'

function fallbackEntryLabelFromOaBucket(
  bucket: ReturnType<typeof getProcurementSkuOaBucket>
): string {
  switch (bucket) {
    case 'rejected':
      return '已驳回'
    case 'pending':
      return '审批中'
    case 'approved':
      return '已通过'
    default:
      return '待采购处理'
  }
}

function formatMargin(value: number): string {
  const rounded = Math.round(value * 100) / 100
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2)
}

function formatMarginRate(value: number): string {
  const rounded = Math.round(value * 10) / 10
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`
}

function calcUnitMarginRate(unitPrice: number, unitMargin: number): number | null {
  if (unitPrice <= 0) return null
  return (unitMargin / unitPrice) * 100
}

function marginTone(value: number): 'negative' | 'positive' | 'neutral' {
  if (value < 0) return 'negative'
  if (value > 0) return 'positive'
  return 'neutral'
}

function marginClassName(base: string, value: number): string {
  const tone = marginTone(value)
  return tone === 'negative'
    ? `${base} ${base}--negative`
    : tone === 'positive'
      ? `${base} ${base}--positive`
      : base
}

function buildUniformForms(
  rows: SkuHotelSubRow[],
  form: ProcurementPoFormState | null
): Record<string, ProcurementPoFormState> {
  if (!form) return {}
  const map: Record<string, ProcurementPoFormState> = {}
  for (const row of rows) {
    map[row.lineId] = { ...form }
  }
  return map
}

function distributeActualFulfillQty(rows: SkuHotelSubRow[], total: number): Record<string, number> {
  if (rows.length === 0) return {}
  const safeTotal = Math.max(0, Math.round(total))
  const totalGap = rows.reduce((sum, row) => sum + row.gap, 0)
  if (totalGap <= 0) return Object.fromEntries(rows.map((row) => [row.lineId, 0]))

  let remaining = safeTotal
  return Object.fromEntries(
    rows.map((row, index) => {
      const qty =
        index === rows.length - 1 ? remaining : Math.round((safeTotal * row.gap) / totalGap)
      remaining -= qty
      return [row.lineId, Math.max(0, qty)]
    })
  )
}

export function ProcurementSkuPage() {
  const sku = useShortageStore((s) => s.procurementActiveSku) ?? ''
  const detailPageOpen = useShortageStore((s) => s.procurementSkuDetailOpen)
  const procurementSkuReadOnly = useShortageStore((s) => s.procurementSkuReadOnly)
  const procurementSkuHeaderLabel = useShortageStore((s) => s.procurementSkuHeaderLabel)
  const closeProcurementSkuPage = useShortageStore((s) => s.closeProcurementSkuPage)
  const closeProcurementSkuDetails = useShortageStore((s) => s.closeProcurementSkuDetails)
  const openProcurementSkuDetails = useShortageStore((s) => s.openProcurementSkuDetails)

  const procurementListSort = useShortageStore((s) => s.procurementListSort)
  const todoOrders = useShortageStore((s) => s.orders)
  const oaProgressOrders = useShortageStore((s) => s.oaProgressOrders)
  const oaDetailLoading = useShortageStore((s) => s.oaDetailLoading)
  const procurementOaRejectReason = useShortageStore((s) => s.procurementOaRejectReason)
  const loadProcurementOaDetail = useShortageStore((s) => s.loadProcurementOaDetail)
  const procurementOaPreview = useShortageStore((s) => s.procurementOaPreview)
  const procurementOaBillNo = useShortageStore((s) => s.procurementOaBillNo)
  const procurementOaSourceId = useShortageStore((s) => s.procurementOaSourceId)
  const useOaOrders = procurementListSort === 'oa' || procurementOaPreview != null
  const orders = useOaOrders ? oaProgressOrders : todoOrders
  const submitProcurementSkuBatch = useShortageStore((s) => s.submitProcurementSkuBatch)
  const submitProcurementSkuOaBatch = useShortageStore((s) => s.submitProcurementSkuOaBatch)
  const returnToProcurementOaList = useShortageStore((s) => s.returnToProcurementOaList)
  const setToast = useShortageStore((s) => s.setToast)

  const oaPreviewApproved = procurementOaPreview === 'approved'
  const oaPreviewRejected = procurementOaPreview === 'rejected'
  const oaPreviewMode = procurementOaPreview != null

  useEffect(() => {
    if (!oaPreviewMode) return
    // 选角页演示数据不走接口
    if (sku === OA_NOTIFY_PREVIEW_SKU) return
    // 列表已预载且无审批单号时不重复请求；不依赖 oaProgressOrders，避免详情加载完成后再次触发
    const hasSkuData = useShortageStore
      .getState()
      .oaProgressOrders.some((po) => po.lines.some((line) => line.sku === sku))
    if (hasSkuData && !procurementOaBillNo) return
    void loadProcurementOaDetail({
      sku,
      billNo: procurementOaBillNo ?? undefined,
      outcome: procurementOaPreview ?? undefined,
    })
  }, [oaPreviewMode, sku, procurementOaBillNo, procurementOaPreview, loadProcurementOaDetail])

  const group = useMemo(() => getProcurementSkuGroupForPage(orders, sku), [orders, sku])

  const oaBucket = useMemo(
    () => (group ? getProcurementSkuOaBucket(group, orders) : 'none'),
    [group, orders]
  )

  const formReadOnly = oaPreviewApproved || procurementSkuReadOnly
  const isOaResubmit = oaPreviewRejected || oaBucket === 'rejected'

  const poRowsByDdl = useMemo(() => {
    if (!group) return []
    return [...group.hotelRows].sort(
      (a, b) =>
        a.requiredDeliveryDate.localeCompare(b.requiredDeliveryDate) ||
        a.lineId.localeCompare(b.lineId)
    )
  }, [group])

  const [form, setForm] = useState<ProcurementPoFormState | null>(null)
  const [supplierOptions, setSupplierOptions] = useState<SupplierCandidate[]>([])
  const [suppliersLoading, setSuppliersLoading] = useState(false)
  const [submitSuccessOpen, setSubmitSuccessOpen] = useState(false)
  const [submitSuccessKind, setSubmitSuccessKind] = useState<'saved' | 'oa_resubmit'>('saved')
  const [submitting, setSubmitting] = useState(false)
  const [oaOverlayDismissed, setOaOverlayDismissed] = useState(false)
  const seededSkuRef = useRef<string | null>(null)
  const supplierFetchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const lastSupplierFetchKeyRef = useRef<string | null>(null)
  const [formSeeded, setFormSeeded] = useState(false)

  const productId = useMemo(() => {
    for (const po of orders) {
      const line = po.lines.find((l) => l.sku === sku)
      if (line?.productId) return line.productId
    }
    return 0
  }, [orders, sku])

  const applyDefaultSupplierToForm = (
    candidates: SupplierCandidate[],
    defaultSupplier: SupplierCandidate | null
  ) => {
    if (procurementSkuReadOnly || oaPreviewMode) return
    setForm((prev) => {
      const base = prev ?? createPoFormState(poRowsByDdl[0] ?? group!.hotelRows[0]!)
      // 用户已选供应商时，不被 byProduct 默认推荐覆盖
      if (base.selectedSupplierId.trim() || (base.supplierId > 0 && base.supplierName.trim())) {
        return base
      }
      if (!defaultSupplier) {
        return { ...base, supplierId: 0, selectedSupplierId: '', supplierName: '' }
      }
      const backendId = resolveCandidateBackendSupplierId(defaultSupplier)
      return {
        ...base,
        supplierId: defaultSupplier.supplierId ?? 0,
        selectedSupplierId: backendId,
        supplierName: defaultSupplier.name,
      }
    })
  }

  const fallbackPurchasePrice = useMemo(() => {
    for (const po of orders) {
      const line = po.lines.find((l) => l.sku === sku && l.isShortage)
      if (!line) continue
      const price = line.procurementPrice || line.lastPurchasePrice
      if (price > 0) return price
    }
    return 0
  }, [orders, sku])

  /** 表单渲染完成后的稳定查询参数，避免 price 从空串变为数字串重复请求 */
  const supplierQueryParams = useMemo(() => {
    if (!formSeeded || !form || productId <= 0) return null

    const qty = Number(form.actualFulfillQty)
    const formPrice = Number(form.price)
    const purchasePrice =
      form.price.trim() && Number.isFinite(formPrice) && formPrice > 0
        ? formPrice
        : fallbackPurchasePrice
    const expectedDeliveryDate = form.eta?.slice(0, 10) ?? ''

    if (
      !expectedDeliveryDate ||
      !Number.isFinite(qty) ||
      qty <= 0 ||
      purchasePrice <= 0
    ) {
      return null
    }

    return {
      productId,
      expectedDeliveryDate,
      purchasePrice,
      quantity: qty,
    }
  }, [formSeeded, form, productId, fallbackPurchasePrice])

  /** 表单就绪后调用 byProduct 供应商接口；交期/价格/数量变化时重新匹配 */
  useEffect(() => {
    if (oaPreviewMode || sku === OA_NOTIFY_PREVIEW_SKU || procurementSkuReadOnly) {
      setSupplierOptions([])
      setSuppliersLoading(false)
      return
    }

    if (!supplierQueryParams) {
      setSupplierOptions([])
      setSuppliersLoading(false)
      return
    }

    const fetchKey = [
      supplierQueryParams.productId,
      supplierQueryParams.expectedDeliveryDate,
      supplierQueryParams.purchasePrice,
      supplierQueryParams.quantity,
    ].join('|')

    if (lastSupplierFetchKeyRef.current === fetchKey) {
      return
    }

    if (supplierFetchTimerRef.current) clearTimeout(supplierFetchTimerRef.current)

    let cancelled = false
    setSuppliersLoading(true)

    supplierFetchTimerRef.current = setTimeout(() => {
      if (cancelled || lastSupplierFetchKeyRef.current === fetchKey) {
        if (!cancelled) setSuppliersLoading(false)
        return
      }

      fetchSuppliersByProduct(supplierQueryParams)
        .then((res) => {
          if (cancelled) return
          lastSupplierFetchKeyRef.current = fetchKey
          const { options, defaultSupplier } = resolveSuppliersFromByProductResponse(res)
          setSupplierOptions(options)
          applyDefaultSupplierToForm(options, defaultSupplier)
        })
        .catch(() => {
          if (!cancelled) setSupplierOptions([])
        })
        .finally(() => {
          if (!cancelled) setSuppliersLoading(false)
        })
    }, 300)

    return () => {
      cancelled = true
      if (supplierFetchTimerRef.current) clearTimeout(supplierFetchTimerRef.current)
    }
  }, [
    sku,
    oaPreviewMode,
    procurementSkuReadOnly,
    supplierQueryParams,
  ])

  /** 仅进入新品项页时初始化；orders 后台更新不再覆盖已填表单 */
  useEffect(() => {
    if (!group) {
      setForm(null)
      setFormSeeded(false)
      seededSkuRef.current = null
      lastSupplierFetchKeyRef.current = null
      return
    }
    if (seededSkuRef.current === sku) return
    seededSkuRef.current = sku
    lastSupplierFetchKeyRef.current = null
    setFormSeeded(false)
    const seedFromOrders =
      oaPreviewMode || procurementSkuReadOnly || oaBucket === 'rejected'
    const firstRow = poRowsByDdl[0] ?? group.hotelRows[0]
    const seededForms = seedFromOrders ? buildPoFormStateFromOrders(group, orders) : {}
    const seeded = seededForms[firstRow.lineId]
    const seedLine = orders.flatMap((po) => po.lines).find((l) => l.id === firstRow.lineId)
    const totalSeededActualQty = Object.values(seededForms).reduce(
      (sum, seededForm) => sum + Number(seededForm.actualFulfillQty || 0),
      0
    )
    setForm({
      ...(seeded ??
        createPoFormState(firstRow, {
          supplierId: seedLine?.supplierId ?? 0,
          selectedSupplierId: seedLine?.selectedSupplierId ?? '',
          supplierName: seedLine?.supplierName ?? '',
          price:
            seedLine?.procurementPrice && seedLine.procurementPrice > 0
              ? String(seedLine.procurementPrice)
              : '',
          eta: seedLine?.eta || firstRow.requiredDeliveryDate,
        })),
      actualFulfillQty: String(
        totalSeededActualQty > 0 ? totalSeededActualQty : group.totalGap
      ),
    })
    setFormSeeded(true)
    setOaOverlayDismissed(false)
  }, [group, sku, oaPreviewMode, procurementSkuReadOnly, oaBucket, orders, poRowsByDdl])

  const forms = useMemo(() => buildUniformForms(group?.hotelRows ?? [], form), [group, form])

  const marginSummary = useMemo(() => {
    const procurementPrice = Number(form?.price)
    if (!form?.price.trim() || !Number.isFinite(procurementPrice)) return null
    const margins = poRowsByDdl.map((row) => row.unitPrice - procurementPrice)
    if (margins.length === 0) return null
    const marginRates = poRowsByDdl
      .map((row) => calcUnitMarginRate(row.unitPrice, row.unitPrice - procurementPrice))
      .filter((rate): rate is number => rate != null)
    const min = Math.min(...margins)
    const max = Math.max(...margins)
    const minRate = marginRates.length > 0 ? Math.min(...marginRates) : null
    const maxRate = marginRates.length > 0 ? Math.max(...marginRates) : null
    const negativeCount = margins.filter((value) => value < 0).length
    const positiveCount = margins.filter((value) => value > 0).length
    const neutralCount = margins.length - negativeCount - positiveCount
    return { min, max, minRate, maxRate, negativeCount, positiveCount, neutralCount }
  }, [form?.price, poRowsByDdl])

  const oaOverlayModel = useMemo(() => {
    if (!group || !procurementOaPreview) return null
    return buildProcurementOaPoOverlayModel(
      group,
      forms,
      procurementOaPreview,
      resolvePreviewOaRequestNo(orders, sku),
      procurementOaRejectReason
    )
  }, [group, forms, procurementOaPreview, orders, sku, procurementOaRejectReason])

  if (!sku) {
    return null
  }

  if (!group) {
    return (
      <div className="mobile-procurement-page">
        <header className="mobile-procurement-page__header">
          <button type="button" className="mobile-workbench-header__back" onClick={() => closeProcurementSkuPage()}>
            ‹
          </button>
          <h1 className="mobile-procurement-page__title">缺货处理</h1>
        </header>
        <p className="mobile-procurement-page__empty" role="status">
          {oaPreviewMode && oaDetailLoading ? 'OA 详情加载中…' : '该品项已处理或不存在。'}
        </p>
      </div>
    )
  }

  const showOaOverlay = oaPreviewMode && oaOverlayModel != null && !oaOverlayDismissed
  const oaReopenLabel = oaPreviewApproved ? '查看采购订单' : '查看原采购订单'
  const entryLabel =
    procurementSkuHeaderLabel ?? fallbackEntryLabelFromOaBucket(oaBucket)
  const pageHint = procurementSkuPageHint(entryLabel, {
    readOnly: formReadOnly,
    oaPreviewApproved,
    oaPreviewRejected,
  })

  const firstRow = (poRowsByDdl[0] ?? group.hotelRows[0])!
  const activeForm =
    form ??
    createPoFormState(firstRow, {
      eta: firstRow.requiredDeliveryDate,
    })
  const showProcurementFields =
    activeForm.fulfillmentMode === 'urgent' || activeForm.fulfillmentMode === 'defer'

  const poDetailCards = (
    <div className="procurement-po-detail-section__list">
      {poRowsByDdl.map((row) => {
        const procurementPrice = Number(activeForm.price)
        const unitMargin =
          activeForm.price.trim() && Number.isFinite(procurementPrice)
            ? row.unitPrice - procurementPrice
            : null
        const unitMarginRate =
          unitMargin == null ? null : calcUnitMarginRate(row.unitPrice, unitMargin)
        return (
          <article key={row.lineId} className="procurement-po-detail-card">
            <div className="procurement-po-detail-card__head">
              <span className="procurement-po-detail-card__hotel">{row.hotelName}</span>
            </div>
            <dl className="procurement-po-detail-card__grid">
              <div>
                <dt>地址</dt>
                <dd>{row.deliveryAddress}</dd>
              </div>
              <div>
                <dt>缺口</dt>
                <dd>
                  {row.gap}
                  {row.unit}
                </dd>
              </div>
              <div>
                <dt>交期</dt>
                <dd>{row.requiredDeliveryDate.slice(5)}</dd>
              </div>
              <div>
                <dt>售价</dt>
                <dd>
                  ¥{row.unitPrice}/{row.unit}
                </dd>
              </div>
              <div>
                <dt>毛利</dt>
                <dd
                  className={
                    unitMargin == null
                      ? undefined
                      : marginClassName('procurement-po-detail-card__margin', unitMargin)
                  }
                >
                  {unitMargin == null
                    ? '填写采购价后计算'
                    : `¥${formatMargin(unitMargin)}/${row.unit}`}
                </dd>
              </div>
              <div>
                <dt>毛利率</dt>
                <dd
                  className={
                    unitMarginRate == null
                      ? undefined
                      : marginClassName('procurement-po-detail-card__margin', unitMarginRate)
                  }
                >
                  {unitMarginRate == null ? '填写采购价后计算' : formatMarginRate(unitMarginRate)}
                </dd>
              </div>
            </dl>
          </article>
        )
      })}
    </div>
  )

  const patchForm = (patch: Partial<ProcurementPoFormState>) => {
    if (formReadOnly) return
    setForm((prev) => ({ ...(prev ?? activeForm), ...patch }))
  }

  const handleSubmit = async () => {
    if (submitting) return

    const fulfillmentMode = activeForm.fulfillmentMode
    if (!fulfillmentMode) {
      setToast('请选择履约方式')
      return
    }
    const totalActualFulfillQty = Number(activeForm.actualFulfillQty)
    if (
      !activeForm.actualFulfillQty.trim() ||
      !Number.isFinite(totalActualFulfillQty) ||
      totalActualFulfillQty < 0
    ) {
      setToast('请填写有效的实际供货数量')
      return
    }
    if (totalActualFulfillQty < group.totalGap) {
      setToast(`实际供货数量需大于等于缺货数量（共缺 ${group.totalGap}${group.unit}）`)
      return
    }
    const actualFulfillQtyByLine = distributeActualFulfillQty(group.hotelRows, totalActualFulfillQty)

    const rows = group.hotelRows.map((row) => {
      return {
        lineId: row.lineId,
        fulfillmentMode,
        supplierId: activeForm.supplierId,
        selectedSupplierId: activeForm.selectedSupplierId,
        supplierName: activeForm.supplierName,
        price: Number(activeForm.price),
        eta: activeForm.eta,
        deliveryMethod: activeForm.deliveryMethod,
        logisticsTrackingNo:
          activeForm.deliveryMethod === 'direct'
            ? activeForm.logisticsTrackingNo.trim()
            : undefined,
        remark: activeForm.remark.trim(),
        actualFulfillQty: actualFulfillQtyByLine[row.lineId] ?? 0,
      }
    })

    const payload = {
      sku: group.sku,
      rows,
      ...(isOaResubmit
        ? {
            sourceId:
              procurementOaSourceId ??
              resolveOaSourceIdForSkuGroup(group, orders) ??
              undefined,
          }
        : {}),
    }
    const fallbackOrders = useOaOrders ? oaProgressOrders : undefined
    const validationError = validateProcurementSkuSubmit(payload, orders, fallbackOrders)
    if (validationError) {
      setToast(validationError)
      return
    }

    setSubmitting(true)
    try {
      if (isOaResubmit) {
        const ok = await submitProcurementSkuOaBatch(payload)
        if (ok) {
          setSubmitSuccessKind('oa_resubmit')
          setSubmitSuccessOpen(true)
        }
        return
      }

      const ok = submitProcurementSkuBatch(payload)
      if (ok) {
        setSubmitSuccessKind('saved')
        setSubmitSuccessOpen(true)
      }
    } finally {
      setSubmitting(false)
    }
  }

  const dismissSubmitSuccess = () => {
    setSubmitSuccessOpen(false)
    if (submitSuccessKind === 'oa_resubmit') {
      returnToProcurementOaList()
      return
    }
    closeProcurementSkuPage()
  }

  const handleBack = () => {
    if (detailPageOpen) {
      closeProcurementSkuDetails()
      return
    }
    if (isOaResubmit || oaPreviewMode) {
      returnToProcurementOaList()
      return
    }
    closeProcurementSkuPage()
  }

  const openDetails = () => {
    openProcurementSkuDetails()
  }

  return (
    <div
      className={`mobile-procurement-page${oaPreviewMode ? ' mobile-procurement-page--oa-preview' : ''}${oaPreviewRejected ? ' mobile-procurement-page--oa-rejected' : ''}${!detailPageOpen && showOaOverlay ? ' mobile-procurement-page--oa-open' : ''}${!detailPageOpen && oaPreviewRejected ? ' mobile-procurement-page--has-footer' : ''}`}
    >
      <header className="mobile-procurement-page__header">
        <button
          type="button"
          className="mobile-workbench-header__back"
          onClick={handleBack}
          aria-label="返回"
        >
          ‹
        </button>
        <div className="mobile-procurement-page__head-text">
          <h1 className="mobile-procurement-page__title">
            {formatSkuProductTitle(group.productName, group.spec)}
          </h1>
          <p className="mobile-procurement-page__meta">
            共缺 {group.totalGap}
            {group.unit} · 涉及 {group.lineCount} 个酒店 PO · 交期范围{' '}
            {group.earliestRequiredDate.slice(5)} - {group.latestRequiredDate.slice(5)}
          </p>
        </div>
      </header>

      {detailPageOpen ? (
        <div className="mobile-procurement-page__body mobile-procurement-page__body--details">
          <section className="procurement-po-detail-section" aria-label="PO 明细">
            <div className="procurement-po-detail-section__head">
              <h2>酒店 PO 明细</h2>
              <span>涉及 {group.lineCount} 个酒店 PO</span>
            </div>
            {poDetailCards}
          </section>
        </div>
      ) : (
      <div className="mobile-procurement-page__body">
        <div className="mobile-procurement-page__hint-row">
          <p
            className={`mobile-procurement-page__hint${formReadOnly ? ' mobile-procurement-page__hint--readonly' : ''}`}
          >
            {pageHint}
          </p>
          <button
            type="button"
            className="mobile-procurement-page__detail-link"
            onClick={openDetails}
          >
            查看明细
          </button>
        </div>
        <section className="procurement-sku-form-card" aria-label="统一填写采购信息">
          <div className="procurement-sku-form-card__head">
            <div>
              <h2>统一填写</h2>
            </div>
          </div>

          <div className="procurement-po-row__field">
            <span>履约方式</span>
            <div className="procurement-po-row__toggle">
              {(['urgent', 'defer'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={
                    activeForm.fulfillmentMode === mode
                      ? 'procurement-po-row__opt procurement-po-row__opt--on'
                      : 'procurement-po-row__opt'
                  }
                  onClick={() => patchForm({ fulfillmentMode: mode })}
                  disabled={formReadOnly}
                >
                  {PROCUREMENT_FULFILLMENT_CHOICE_LABEL[mode]}
                </button>
              ))}
            </div>
          </div>

          <label
            className={
              formReadOnly
                ? 'procurement-po-row__field procurement-po-row__field--readonly'
                : 'procurement-po-row__field'
            }
          >
            <span>备注（选填）</span>
            <textarea
              value={activeForm.remark}
              onChange={(e) => patchForm({ remark: e.target.value })}
              placeholder="填写采购处理说明"
              rows={2}
              readOnly={formReadOnly}
            />
          </label>

          <label
            className={
              formReadOnly
                ? 'procurement-po-row__field procurement-po-row__field--readonly'
                : 'procurement-po-row__field'
            }
          >
            <span>实际供货数量（{group.unit}）</span>
            <input
              type="number"
              min={group.totalGap}
              value={activeForm.actualFulfillQty}
              onChange={(e) => patchForm({ actualFulfillQty: e.target.value })}
              readOnly={formReadOnly}
              aria-label="实际补货数量"
            />
          </label>

          {showProcurementFields ? (
            <>
              <label
                className={
                  formReadOnly
                    ? 'procurement-po-row__field procurement-po-row__field--readonly'
                    : 'procurement-po-row__field'
                }
              >
                <span>预计交货日期</span>
                <ProcurementEtaField
                  value={activeForm.eta}
                  onChange={(eta) => patchForm({ eta })}
                  readOnly={formReadOnly}
                />
              </label>

              <label
                className={
                  formReadOnly
                    ? 'procurement-po-row__field procurement-po-row__field--readonly'
                    : 'procurement-po-row__field'
                }
              >
                <span>采购价格（元）</span>
                <input
                  type="number"
                  value={activeForm.price}
                  onChange={(e) => patchForm({ price: e.target.value })}
                  min={1}
                  readOnly={formReadOnly}
                />
              </label>

              {marginSummary ? (
                <button
                  type="button"
                  className={
                    marginSummary.negativeCount > 0
                      ? 'procurement-sku-margin procurement-sku-margin--warning'
                      : 'procurement-sku-margin'
                  }
                  aria-live="polite"
                  onClick={openDetails}
                >
                  <div className="procurement-sku-margin__metrics">
                    <div className="procurement-sku-margin__metric">
                      <span className="procurement-sku-margin__label">
                        PO 毛利范围（最低 ~ 最高）
                      </span>
                      <strong>
                        ¥{formatMargin(marginSummary.min)}
                        {marginSummary.min === marginSummary.max
                          ? ''
                          : ` ~ ¥${formatMargin(marginSummary.max)}`}
                        /{group.unit}
                      </strong>
                    </div>
                    {marginSummary.minRate != null && marginSummary.maxRate != null ? (
                      <>
                        <span className="procurement-sku-margin__split" aria-hidden />
                        <div className="procurement-sku-margin__metric">
                          <span className="procurement-sku-margin__label">
                            PO 毛利率范围（最低 ~ 最高）
                          </span>
                          <strong>
                            {formatMarginRate(marginSummary.minRate)}
                            {marginSummary.minRate === marginSummary.maxRate
                              ? ''
                              : ` ~ ${formatMarginRate(marginSummary.maxRate)}`}
                          </strong>
                        </div>
                      </>
                    ) : null}
                  </div>
                  <span className="procurement-sku-margin__hint">
                    {marginSummary.negativeCount} 个负毛利 · {marginSummary.positiveCount}{' '}
                    个正毛利
                    {marginSummary.neutralCount > 0
                      ? ` · ${marginSummary.neutralCount} 个持平`
                      : ''}
                  </span>
                  <span className="procurement-sku-margin__cta">查看明细 ›</span>
                </button>
              ) : null}

              <label
                className={
                  formReadOnly
                    ? 'procurement-po-row__field procurement-po-row__field--readonly'
                    : 'procurement-po-row__field'
                }
              >
                <span>供应商</span>
                <ProcurementSupplierSelect
                  supplierId={activeForm.supplierId}
                  supplierName={activeForm.supplierName}
                  options={supplierOptions}
                  loading={suppliersLoading}
                  readOnly={formReadOnly}
                  onChange={(next) => patchForm(next)}
                />
              </label>

              {showProcurementFields ? (
                <div className="procurement-po-row__field">
                  <span>配送方式</span>
                  <div className="procurement-po-row__delivery">
                    {(['warehouse', 'direct'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        className={
                          activeForm.deliveryMethod === method
                            ? 'procurement-po-row__opt procurement-po-row__opt--on'
                            : 'procurement-po-row__opt'
                        }
                        onClick={() =>
                          patchForm({
                            deliveryMethod: method,
                            logisticsTrackingNo:
                              method === 'direct' ? activeForm.logisticsTrackingNo : '',
                          })
                        }
                        disabled={formReadOnly}
                      >
                        {DELIVERY_METHOD_LABEL[method]}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {showProcurementFields && activeForm.deliveryMethod === 'direct' ? (
                <label
                  className={
                    formReadOnly
                      ? 'procurement-po-row__field procurement-po-row__field--readonly'
                      : 'procurement-po-row__field'
                  }
                >
                  <span>物流单号（选填）</span>
                  <input
                    type="text"
                    value={activeForm.logisticsTrackingNo}
                    onChange={(e) => patchForm({ logisticsTrackingNo: e.target.value })}
                    placeholder="填写供应商物流单号"
                    readOnly={formReadOnly}
                  />
                </label>
              ) : null}
            </>
          ) : null}
        </section>

      </div>
      )}

      {!detailPageOpen && oaPreviewMode && oaOverlayModel ? (
        showOaOverlay ? (
          <div className="mobile-procurement-page__oa-layer" aria-hidden={false}>
            <button
              type="button"
              className="mobile-procurement-page__oa-scrim"
              onClick={() => setOaOverlayDismissed(true)}
              aria-label="收起采购订单浮窗"
            />
            <div className="mobile-procurement-page__oa-float">
              <MobileProcurementOaPoOverlay
                model={oaOverlayModel}
                onDismiss={() => setOaOverlayDismissed(true)}
              />
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="mobile-procurement-page__oa-reopen"
            onClick={() => setOaOverlayDismissed(false)}
          >
            {oaReopenLabel}
          </button>
        )
      ) : null}

      {!detailPageOpen && !formReadOnly ? (
        <footer className="mobile-procurement-page__footer">
          <button
            type="button"
            className="procurement-sku-card__submit"
            onClick={() => void handleSubmit()}
            disabled={submitting}
          >
            {submitting ? '提交中…' : isOaResubmit ? '重新提交 OA' : '提交缺货处理信息'}
          </button>
        </footer>
      ) : null}

      {submitSuccessOpen ? (
        <div
          className="mobile-procurement-success-dialog mobile-procurement-success-dialog--compact"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="mobile-procurement-success-title"
        >
          <button
            type="button"
            className="mobile-procurement-success-dialog__backdrop"
            onClick={dismissSubmitSuccess}
            aria-label="关闭"
          />
          <div className="mobile-procurement-success-dialog__panel">
            <p id="mobile-procurement-success-title" className="mobile-procurement-success-dialog__title">
              {submitSuccessKind === 'oa_resubmit' ? '已重新提交 OA' : '缺货处理信息已保存'}
            </p>
            <p className="mobile-procurement-success-dialog__sub">
              {submitSuccessKind === 'oa_resubmit'
                ? '修改后的采购信息已提交审批，可在 OA 进度中查看状态。'
                : '该品已归入待提交列表。返回首页后，右滑至「提交采购订单」，将同一供应商的缺货品一并发起采购订单与 OA。'}
            </p>
            <button
              type="button"
              className="mobile-procurement-success-dialog__btn"
              onClick={dismissSubmitSuccess}
            >
              知道了
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
