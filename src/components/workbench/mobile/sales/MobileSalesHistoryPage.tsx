import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getBuyerHistory, getOpsHistory, getSalesHistory, searchBranches, searchCustomers, searchDistributors } from '@/api'
import { toHistorySearchParams } from '@/api/historyParams'
import { mapBuyerHistoryToOrders } from '@/api/mappers/mapBuyerHistoryToOrders'
import { mapOpsHistoryToOrders } from '@/api/mappers/mapOpsHistoryToOrders'
import { mapSalesHistoryToOrders } from '@/api/mappers/mapSalesHistoryToOrders'
import { isAuthenticated } from '@/utils/authStorage'
import {
  getMockBranchesForDistributor,
  getMockCustomersForBranch,
  MOCK_DISTRIBUTORS,
  MOCK_SALES_HISTORY_ORDERS,
} from '@/mocks/salesHistoryOrders'
import type { BranchItem, CustomerItem, DistributorItem } from '@/types/api'
import { workbenchPaths } from '../../../../routes/paths'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import type {
  HistoryFulfillmentKind,
  HistoryHotelGroup,
  HistoryHotelSkuGroup,
  HistoryOrderFilter,
  HistorySkuGroup,
  HistorySkuPo,
  ProductCategoryKey,
  ProcurementFulfillmentDetail,
} from '../../../../types/shortage'
import { formatSkuProductTitle } from '../../../../utils/productDisplay'
import { PRODUCT_CATEGORY_LABEL, PRODUCT_CATEGORY_ORDER } from '../../../../utils/productCategory'
import {
  HISTORY_KIND_LABEL,
  HISTORY_MAX_DATE_RANGE_DAYS,
  HISTORY_STATUS_LABEL,
  clampHistoryDateRange,
  filterHistoryOrders,
  getDefaultHistoryFilter,
  getHotelGroupStatus,
  getPoLineFulfillRate,
  getPoLineSignedState,
  countSignedPoLines,
  getHotelPoLineCounts,
  groupHistoryByHotel,
  groupHistoryBySku,
  summarizeHistoryOrders,
  setSalesHistoryOrdersSource,
  loadHistoryOrdersDeduped,
} from '../../../../utils/salesHistory'
import { MobileSwipePaginatedList } from '../procurement/MobileSwipePaginatedList'

const PO_KIND_FILTERS: { value: HistoryFulfillmentKind | null; label: string }[] = [
  { value: null, label: '全部方式' },
  { value: 'urgent', label: '加急' },
  { value: 'defer', label: '延期' },
]

const PO_SIGNED_FILTERS: { value: 'all' | 'signed' | 'unsigned'; label: string }[] = [
  { value: 'all', label: '全部签收' },
  { value: 'signed', label: '已签收' },
  { value: 'unsigned', label: '未签收' },
]

function SummaryDimensionHeading({ title, tip }: { title: string; tip: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="sales-history-summary__heading-wrap">
      <p className="sales-history-summary__heading">{title}</p>
      <button
        type="button"
        className="sales-history-summary__help"
        aria-label={`${title}说明`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        ?
      </button>
      {open ? <p className="sales-history-summary__tip">{tip}</p> : null}
    </div>
  )
}

interface ActiveDetail extends ProcurementFulfillmentDetail {}

function hotelSkuToDetail(hotelName: string, sku: HistoryHotelSkuGroup): ActiveDetail {
  return {
    productName: sku.productName,
    spec: sku.spec,
    unit: sku.unit,
    totalQty: sku.totalQty,
    signedQty: sku.signedQty,
    poCount: sku.poCount,
    pos: sku.pos,
    subtitle: hotelName,
    showHotel: false,
  }
}

function skuGroupToDetail(group: HistorySkuGroup): ActiveDetail {
  return {
    productName: group.productName,
    spec: group.spec,
    unit: group.unit,
    totalQty: group.totalQty,
    signedQty: group.signedQty,
    poCount: group.poCount,
    pos: group.pos,
    subtitle: `${group.hotelCount} 家酒店`,
    showHotel: true,
  }
}

function HotelCard({
  hotel,
  expanded,
  onToggleExpanded,
  onOpenSku,
}: {
  hotel: HistoryHotelGroup
  expanded: boolean
  onToggleExpanded: () => void
  onOpenSku: (detail: ActiveDetail) => void
}) {
  const status = getHotelGroupStatus(hotel)
  const hotelLines = getHotelPoLineCounts(hotel)
  return (
    <li className="sales-history-card">
      <div className="sales-history-card__head">
        <div className="sales-history-card__title-wrap">
          <span className="sales-history-card__hotel">{hotel.hotelName}</span>
          <span className={`sales-history-card__status sales-history-card__status--${status}`}>
            {HISTORY_STATUS_LABEL[status]}
          </span>
        </div>
        <button
          type="button"
          className={`sales-history-card__toggle${expanded ? ' sales-history-card__toggle--expanded' : ''}`}
          aria-expanded={expanded}
          aria-label={expanded ? '收起缺货品' : '展开缺货品'}
          onClick={onToggleExpanded}
        >
          <span className="sales-history-card__toggle-icon" aria-hidden />
        </button>
      </div>
      <div className="sales-history-card__meta">
        <span>
          {hotel.skuGroups.length} 个缺货品 · 已签收 {hotelLines.signed}/{hotelLines.total}
        </span>
      </div>
      {expanded ? (
        <ul className="sales-history-card__skus">
          {hotel.skuGroups.map((sku) => {
            const { signed: lineSigned, total: lineTotal } = countSignedPoLines(sku.pos)
            const signedState = getPoLineSignedState(sku.pos)
            return (
              <li key={sku.sku} className="sales-history-sku">
                <button
                  type="button"
                  className="sales-history-sku__btn"
                  onClick={() => onOpenSku(hotelSkuToDetail(hotel.hotelName, sku))}
                >
                  <span className="sales-history-sku__main">
                    <span className="sales-history-sku__name">
                      {formatSkuProductTitle(sku.productName, sku.spec)}
                    </span>
                    <span className="sales-history-sku__sub">
                      共缺 {sku.totalQty}
                      {sku.unit} · {sku.poCount} 个 PO
                    </span>
                  </span>
                  <span className="sales-history-sku__right">
                    <span
                      className={`sales-history-sku__signed sales-history-sku__signed--${signedState}`}
                    >
                      已签 {lineSigned}/{lineTotal}
                    </span>
                    <span className="sales-history-sku__chevron" aria-hidden>
                      ›
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </li>
  )
}

function SkuOverviewCard({
  group,
  onOpen,
}: {
  group: HistorySkuGroup
  onOpen: (detail: ActiveDetail) => void
}) {
  const lineSignedCount = group.pos.filter((p) => p.signed).length
  const lineTotal = group.poCount
  const signedState = getPoLineSignedState(group.pos)
  const rate = getPoLineFulfillRate(lineSignedCount, lineTotal)
  return (
    <li className="sales-history-card sales-history-sku-card">
      <button
        type="button"
        className="sales-history-sku__btn"
        onClick={() => onOpen(skuGroupToDetail(group))}
      >
        <span className="sales-history-sku__main">
          <span className="sales-history-sku__name sales-history-sku__name--lg">
            {formatSkuProductTitle(group.productName, group.spec)}
          </span>
          <span className="sales-history-sku__sub">
            共缺 {group.totalQty}
            {group.unit} · {group.poCount} 个 PO · {group.hotelCount} 家酒店
          </span>
        </span>
        <span className="sales-history-sku__right">
          <span className="sales-history-sku-card__rate">
            {rate}%<span className="sales-history-sku-card__rate-label">订单行完成率</span>
          </span>
          <span
            className={`sales-history-sku__signed sales-history-sku__signed--${signedState}`}
          >
            已签 {lineSignedCount}/{lineTotal}
          </span>
          <span className="sales-history-sku__chevron" aria-hidden>
            ›
          </span>
        </span>
      </button>
    </li>
  )
}

function SkuPoDetail({ detail, onBack }: { detail: ActiveDetail; onBack: () => void }) {
  const [kindFilter, setKindFilter] = useState<HistoryFulfillmentKind | null>(null)
  const [signedFilter, setSignedFilter] = useState<'all' | 'signed' | 'unsigned'>('all')

  const filteredPos = useMemo(() => {
    return detail.pos.filter((po) => {
      if (kindFilter && po.kind !== kindFilter) return false
      if (signedFilter === 'signed' && !po.signed) return false
      if (signedFilter === 'unsigned' && po.signed) return false
      return true
    })
  }, [detail.pos, kindFilter, signedFilter])

  const lineCounts = countSignedPoLines(detail.pos)
  const productTitle = formatSkuProductTitle(detail.productName, detail.spec)

  return (
    <div className="mobile-procurement-page mobile-procurement-page--po-detail">
      <header className="mobile-procurement-page__header">
        <button
          type="button"
          className="mobile-workbench-header__back"
          onClick={onBack}
          aria-label="返回"
        >
          ‹
        </button>
        <div className="mobile-procurement-page__head-text">
          <h1 className="mobile-procurement-page__title">
            {detail.showHotel ? productTitle : detail.subtitle}
          </h1>
          <div className="mobile-procurement-page__meta-stack">
            {!detail.showHotel ? (
              <p className="mobile-procurement-page__meta mobile-procurement-page__meta--primary">
                {productTitle}
              </p>
            ) : null}
            <p className="mobile-procurement-page__meta mobile-procurement-page__meta--stats">
              共缺 <strong>{detail.totalQty}{detail.unit}</strong> · 已签{' '}
              <strong>
                {lineCounts.signed}/{lineCounts.total}
              </strong>
            </p>
          </div>
        </div>
      </header>

      <div className="mobile-procurement-page__body">
        <div className="sales-po-filters">
          <select
            className="sales-history-city-select"
            value={kindFilter ?? ''}
            onChange={(e) =>
              setKindFilter((e.target.value || null) as HistoryFulfillmentKind | null)
            }
            aria-label="履约方式"
          >
            {PO_KIND_FILTERS.map((opt) => (
              <option key={opt.value ?? 'all'} value={opt.value ?? ''}>
                {opt.label}
              </option>
            ))}
          </select>
          <select
            className="sales-history-city-select"
            value={signedFilter}
            onChange={(e) =>
              setSignedFilter(e.target.value as 'all' | 'signed' | 'unsigned')
            }
            aria-label="签收状态"
          >
            {PO_SIGNED_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
        {filteredPos.length === 0 ? (
          <p className="sales-history-empty">当前筛选条件下暂无 PO。</p>
        ) : (
          <ul className="sales-po-list">
            {filteredPos.map((po, i) => (
              <li key={`${po.poNo}-${i}`} className="sales-po-card">
                {detail.showHotel && po.hotelName ? (
                  <p className="sales-po-card__hotel">{po.hotelName}</p>
                ) : null}
                <div className="sales-po-card__head">
                  <span className="sales-po-card__no">{po.poNo}</span>
                  <span
                    className={`sales-history-card__sign${po.signed ? ' sales-history-card__sign--done' : ''}`}
                  >
                    {po.signed ? '已签收' : '未签收'}
                  </span>
                </div>
                <dl className="sales-po-card__fields">
                  <div className="sales-po-card__field">
                    <dt>缺货数量</dt>
                    <dd>
                      {po.qty}
                      {detail.unit}
                    </dd>
                  </div>
                  <div className="sales-po-card__field">
                    <dt>{po.signed ? '收货日期' : '预计收货日期'}</dt>
                    <dd>{po.deliveryDate.slice(5)}</dd>
                  </div>
                  <div className="sales-po-card__field">
                    <dt>履约方式</dt>
                    <dd>
                      <span className={`sales-history-card__tag sales-history-card__tag--${po.kind}`}>
                        {HISTORY_KIND_LABEL[po.kind]}
                      </span>
                    </dd>
                  </div>
                  <div className="sales-po-card__field">
                    <dt>供应商</dt>
                    <dd>{po.supplierName}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六']

const pad2 = (n: number) => String(n).padStart(2, '0')
const toDateKey = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`

function addDaysToKey(dateKey: string, days: number): string {
  const d = new Date(`${dateKey}T00:00:00`)
  d.setDate(d.getDate() + days)
  return toDateKey(d.getFullYear(), d.getMonth(), d.getDate())
}

function buildMonths(monthsBack: number) {
  const today = new Date()
  const list: { year: number; month: number }[] = []
  for (let i = monthsBack; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1)
    list.push({ year: d.getFullYear(), month: d.getMonth() })
  }
  return list
}

function SalesHistoryDatePicker({
  start,
  end,
  onClose,
  onConfirm,
}: {
  start: string
  end: string
  onClose: () => void
  onConfirm: (start: string, end: string) => void
}) {
  const [draftStart, setDraftStart] = useState(start)
  const [draftEnd, setDraftEnd] = useState(end)
  const scrollRef = useRef<HTMLDivElement>(null)
  const anchorDayRef = useRef<HTMLButtonElement>(null)
  const anchorDateKey = start || end
  const months = useMemo(() => buildMonths(11), [])

  // 打开时滚动到当前选中的起始日期，便于直接看到已选区间
  useEffect(() => {
    const container = scrollRef.current
    const anchor = anchorDayRef.current
    if (!container || !anchor) return

    const frame = requestAnimationFrame(() => {
      const containerRect = container.getBoundingClientRect()
      const anchorRect = anchor.getBoundingClientRect()
      const nextTop =
        container.scrollTop +
        (anchorRect.top - containerRect.top) -
        container.clientHeight / 2 +
        anchorRect.height / 2
      container.scrollTop = Math.max(0, nextTop)
    })

    return () => cancelAnimationFrame(frame)
  }, [anchorDateKey])
  const todayKey = useMemo(() => {
    const t = new Date()
    return toDateKey(t.getFullYear(), t.getMonth(), t.getDate())
  }, [])
  const maxEndKey = useMemo(
    () => (draftStart ? addDaysToKey(draftStart, HISTORY_MAX_DATE_RANGE_DAYS - 1) : null),
    [draftStart],
  )

  const handleDayTap = (key: string) => {
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(key)
      setDraftEnd('')
    } else if (key < draftStart) {
      setDraftStart(key)
      setDraftEnd('')
    } else {
      const { end: nextEnd } = clampHistoryDateRange(draftStart, key)
      setDraftEnd(nextEnd)
    }
  }

  return (
    <div className="sales-date-picker" role="dialog" aria-modal="true" aria-label="选择日期段">
      <button type="button" className="sales-date-picker__scrim" aria-label="关闭" onClick={onClose} />
      <div className="sales-date-picker__sheet">
        <header className="sales-date-picker__header">
          <span className="sales-date-picker__title">选择日期</span>
          <button type="button" className="sales-date-picker__close" onClick={onClose} aria-label="关闭">
            ×
          </button>
        </header>

        <div className="sales-date-picker__weekdays">
          {WEEKDAY_LABELS.map((label, i) => (
            <span
              key={label}
              className={`sales-date-picker__weekday${i === 0 || i === 6 ? ' sales-date-picker__weekday--weekend' : ''}`}
            >
              {label}
            </span>
          ))}
        </div>

        <div ref={scrollRef} className="sales-date-picker__scroll">
          {months.map(({ year, month }) => {
            const firstWeekday = new Date(year, month, 1).getDay()
            const daysInMonth = new Date(year, month + 1, 0).getDate()
            const cells: (number | null)[] = []
            for (let i = 0; i < firstWeekday; i++) cells.push(null)
            for (let d = 1; d <= daysInMonth; d++) cells.push(d)

            return (
              <section key={`${year}-${month}`} className="sales-date-picker__month">
                <h3 className="sales-date-picker__month-title">
                  {year}年{month + 1}月
                </h3>
                <div className="sales-date-picker__grid">
                  {cells.map((day, idx) => {
                    if (day == null) {
                      return <span key={`blank-${idx}`} className="sales-date-picker__cell" />
                    }
                    const key = toDateKey(year, month, day)
                    const isStart = key === draftStart
                    const isEnd = key === draftEnd
                    const inRange =
                      Boolean(draftStart && draftEnd) && key > draftStart && key < draftEnd
                    const isFuture = key > todayKey
                    const pickingEnd = Boolean(draftStart && !draftEnd)
                    const isBeforeStart = pickingEnd && key < draftStart
                    const isBeyondMaxRange =
                      pickingEnd && maxEndKey != null && key > maxEndKey
                    const classNames = ['sales-date-picker__cell', 'sales-date-picker__day']
                    if (isStart) classNames.push('sales-date-picker__day--start')
                    if (isEnd) classNames.push('sales-date-picker__day--end')
                    if (inRange) classNames.push('sales-date-picker__day--in-range')
                    if (isFuture || isBeforeStart || isBeyondMaxRange) {
                      classNames.push('sales-date-picker__day--disabled')
                    }
                    return (
                      <button
                        key={key}
                        ref={key === anchorDateKey ? anchorDayRef : undefined}
                        type="button"
                        className={classNames.join(' ')}
                        disabled={isFuture || isBeforeStart || isBeyondMaxRange}
                        onClick={() => handleDayTap(key)}
                      >
                        <span className="sales-date-picker__day-num">{day}</span>
                        {isStart ? <span className="sales-date-picker__day-tag">起</span> : null}
                        {isEnd ? <span className="sales-date-picker__day-tag">止</span> : null}
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>

        <footer className="sales-date-picker__footer">
          <p className="sales-date-picker__range-notice">
            日期区间最长不超过 {HISTORY_MAX_DATE_RANGE_DAYS} 天
          </p>
          <div className="sales-date-picker__footer-actions">
            <div className="sales-date-picker__summary">
              <span>起 {draftStart ? draftStart.slice(5) : '--'}</span>
              <span>止 {draftEnd ? draftEnd.slice(5) : '--'}</span>
            </div>
            <button
              type="button"
              className="sales-date-picker__confirm"
              disabled={!draftStart || !draftEnd}
              onClick={() => {
                const { start: nextStart, end: nextEnd } = clampHistoryDateRange(draftStart, draftEnd)
                onConfirm(nextStart, nextEnd)
              }}
            >
              确定
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

const parseSelectValue = (value: string): string | null => (value ? value : null)

interface SearchableSelectOption {
  value: string
  label: string
}

/** 可输入筛选的下拉选择（用于酒店等选项较多的场景） */
function SearchableSelect({
  value,
  onChange,
  options,
  emptyLabel,
  placeholder,
  ariaLabel,
  className = '',
}: {
  value: string | null
  onChange: (value: string | null) => void
  options: SearchableSelectOption[]
  emptyLabel: string
  placeholder?: string
  ariaLabel: string
  className?: string
}) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [closedDisplay, setClosedDisplay] = useState(emptyLabel)

  const selected = options.find((item) => item.value === value)

  useEffect(() => {
    if (!open) {
      setClosedDisplay(selected?.label ?? (value ? closedDisplay : emptyLabel))
    }
  }, [open, selected?.label, value, emptyLabel, closedDisplay])

  const filteredOptions = useMemo(() => {
    const normalized = keyword.trim().toLowerCase()
    // 未输入或与「全部」占位一致时展示完整列表
    if (!normalized || keyword === emptyLabel) return options
    return options.filter((item) => item.label.toLowerCase().includes(normalized))
  }, [keyword, options, emptyLabel])

  const closeDropdown = () => {
    setOpen(false)
    setKeyword('')
  }

  const displayValue = open ? keyword : closedDisplay

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        closeDropdown()
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  const handleSelect = (nextValue: string | null) => {
    const next = nextValue ? options.find((item) => item.value === nextValue) : null
    setClosedDisplay(next?.label ?? emptyLabel)
    onChange(nextValue)
    setOpen(false)
    setKeyword('')
    inputRef.current?.blur()
  }

  return (
    <div
      ref={rootRef}
      className={`sales-history-searchable-select sales-history-city-select ${className}`.trim()}
    >
      <input
        ref={inputRef}
        type="search"
        className="sales-history-searchable-select__input"
        value={displayValue}
        placeholder={!displayValue && !open ? (placeholder ?? emptyLabel) : undefined}
        onFocus={() => {
          setOpen(true)
          setKeyword(!value ? emptyLabel : closedDisplay || selected?.label || '')
        }}
        onBlur={() => {
          window.setTimeout(() => {
            if (!rootRef.current?.contains(document.activeElement)) {
              closeDropdown()
            }
          }, 150)
        }}
        onChange={(event) => {
          setKeyword(event.target.value)
          setOpen(true)
        }}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        role="combobox"
        autoComplete="off"
      />
      {open ? (
        <ul className="sales-history-searchable-select__dropdown" role="listbox" aria-label={ariaLabel}>
          <li role="presentation">
            <button
              type="button"
              role="option"
              aria-selected={!value}
              className={`sales-history-searchable-select__option${
                !value ? ' sales-history-searchable-select__option--active' : ''
              }`}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => handleSelect(null)}
            >
              {emptyLabel}
            </button>
          </li>
          {filteredOptions.map((item) => (
            <li key={item.value} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={item.value === value}
                className={`sales-history-searchable-select__option${
                  item.value === value ? ' sales-history-searchable-select__option--active' : ''
                }`}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => handleSelect(item.value)}
              >
                {item.label}
              </button>
            </li>
          ))}
          {filteredOptions.length === 0 ? (
            <li className="sales-history-searchable-select__empty" role="presentation">
              未找到匹配酒店
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}

/** 下拉选项显示文案，优先 ShortName */
const getSelectLabel = (item: { ShortName?: string; Name?: string }) =>
  item.ShortName || item.Name || ''

/** 主体下拉选项：城市-名称（城市来自筛选条件，非接口字段） */
const getBranchSelectLabel = (branch: BranchItem, cityLabel: string | null) => {
  const label = getSelectLabel(branch)
  const city = (cityLabel ?? '').trim()
  if (!city) return label
  return `${city}-${label}`
}

export function MobileSalesHistoryPage({
  embedded = false,
  forceProcurementView = false,
  fulfillmentDetail = null,
  onFulfillmentDetailChange,
  onFulfillmentItemClick,
}: {
  embedded?: boolean
  /** 采购端履约总览：固定走采购接口与按品项视图，不随路由误判为销售/运营 */
  forceProcurementView?: boolean
  fulfillmentDetail?: ProcurementFulfillmentDetail | null
  onFulfillmentDetailChange?: (detail: ProcurementFulfillmentDetail | null) => void
  onFulfillmentItemClick?: (detail: ProcurementFulfillmentDetail) => void
} = {}) {
  const navigate = useNavigate()
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = forceProcurementView ? 'procurement' : (routeRole ?? storeRole)
  const salesHistoryOpen = useShortageStore((s) => s.salesHistoryOpen)
  const salesHistoryReturnView = useShortageStore((s) => s.salesHistoryReturnView)
  const procurementOverviewOpen = useShortageStore((s) => s.procurementOverviewOpen)
  const mobileSecondaryView = useShortageStore((s) => s.mobileSecondaryView)
  const closeSalesHistory = useShortageStore((s) => s.closeSalesHistory)
  const closeProcurementOverview = useShortageStore((s) => s.closeProcurementOverview)
  const returnFromSalesHistory = useShortageStore((s) => s.returnFromSalesHistory)
  const returnToMobileAgentChat = useShortageStore((s) => s.returnToMobileAgentChat)
  const returnToRolePick = useShortageStore((s) => s.returnToRolePick)
  const setToast = useShortageStore((s) => s.setToast)
  const isHistoryQueryPage = mobileSecondaryView === 'sales_history'
  const isProcurementView =
    !isHistoryQueryPage && (forceProcurementView || role === 'procurement')
  const isProcurement = isProcurementView
  const isSales = role === 'sales'
  const isOps = role === 'ops'
  const shouldLoadHistory = isSales || isOps || isProcurement
  const [filter, setFilter] = useState<HistoryOrderFilter>(getDefaultHistoryFilter)
  const [dateOpen, setDateOpen] = useState(false)
  const [expandedHotels, setExpandedHotels] = useState<Set<string>>(() => new Set())
  const [activeDetailLocal, setActiveDetailLocal] = useState<ActiveDetail | null>(null)
  const activeDetail = onFulfillmentDetailChange ? fulfillmentDetail : activeDetailLocal
  const setActiveDetail = onFulfillmentDetailChange ?? setActiveDetailLocal
  const [historyLoading, setHistoryLoading] = useState(shouldLoadHistory)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [historyReloadKey, setHistoryReloadKey] = useState(0)
  const [distributors, setDistributors] = useState<DistributorItem[]>([])
  const [branches, setBranches] = useState<BranchItem[]>([])
  const [customers, setCustomers] = useState<CustomerItem[]>([])

  const pageTitle = forceProcurementView
    ? '履约总览'
    : mobileSecondaryView === 'sales_history'
      ? '历史订单查询'
      : mobileSecondaryView === 'fulfillment_overview' && isOps
        ? '履约数据总览'
        : isSales
          ? '历史订单查询'
          : '履约数据总览'

  const onBack =
    isHistoryQueryPage && salesHistoryReturnView
      ? returnFromSalesHistory
      : mobileSecondaryView
        ? returnToMobileAgentChat
        : isProcurement
          ? closeProcurementOverview
          : isSales
            ? closeSalesHistory
            : () => {
                returnToRolePick()
                navigate(workbenchPaths.home(role))
              }

  const showPageHeader =
    !embedded &&
    !forceProcurementView &&
    (Boolean(mobileSecondaryView) || isSales || isOps)

  useEffect(() => {
    setFilter(getDefaultHistoryFilter())
    setDateOpen(false)
    if (!onFulfillmentDetailChange) {
      setActiveDetailLocal(null)
    }
    setExpandedHotels(new Set())
  }, [salesHistoryOpen, procurementOverviewOpen, role, onFulfillmentDetailChange])

  useEffect(() => {
    if (!shouldLoadHistory) return

    if (!isAuthenticated()) {
      setDistributors(MOCK_DISTRIBUTORS)
      return
    }

    let cancelled = false
    void searchDistributors()
      .then((items) => {
        if (!cancelled) setDistributors(items)
      })
      .catch(() => {
        if (!cancelled) setDistributors(MOCK_DISTRIBUTORS)
      })

    return () => {
      cancelled = true
    }
  }, [shouldLoadHistory])

  useEffect(() => {
    if (!filter.distributorId || isProcurement) {
      setBranches([])
      return
    }

    const distributorId = filter.distributorId

    if (!isAuthenticated()) {
      setBranches(getMockBranchesForDistributor(distributorId))
      return
    }

    let cancelled = false
    void searchBranches({ DistributorId: distributorId })
      .then((items) => {
        if (!cancelled) setBranches(items)
      })
      .catch(() => {
        if (!cancelled) {
          setBranches(getMockBranchesForDistributor(distributorId))
        }
      })

    return () => {
      cancelled = true
    }
  }, [filter.distributorId, isProcurement])

  useEffect(() => {
    if (!filter.branchId || isProcurement) {
      setCustomers([])
      return
    }

    const branchId = filter.branchId

    if (!isAuthenticated()) {
      setCustomers(getMockCustomersForBranch(branchId))
      return
    }

    let cancelled = false
    void searchCustomers({ BranchId: branchId })
      .then((items) => {
        if (!cancelled) setCustomers(items)
      })
      .catch(() => {
        if (!cancelled) {
          setCustomers(getMockCustomersForBranch(branchId))
        }
      })

    return () => {
      cancelled = true
    }
  }, [filter.branchId, isProcurement])

  useEffect(() => {
    if (!shouldLoadHistory) return
    if (historyLoading) {
      setToast('历史数据加载中…', { persist: true })
      return
    }
    if (useShortageStore.getState().toast === '历史数据加载中…') {
      setToast(null)
    }
  }, [historyLoading, shouldLoadHistory, setToast])

  useEffect(() => {
    return () => {
      if (useShortageStore.getState().toast === '历史数据加载中…') {
        useShortageStore.getState().setToast(null)
      }
    }
  }, [])

  useEffect(() => {
    if (!shouldLoadHistory) {
      setSalesHistoryOrdersSource(null)
      return
    }

    let cancelled = false
    setHistoryLoading(true)
    setHistoryError(null)

    void (async () => {
      try {
        let orders
        if (!isAuthenticated()) {
          orders = MOCK_SALES_HISTORY_ORDERS
        } else {
          const params = toHistorySearchParams({
            beginTime: filter.start,
            endDate: filter.end,
            distributorId: filter.distributorId,
            branchId: isProcurement ? null : filter.branchId,
          })
          const cacheKey = [
            role,
            filter.start,
            filter.end,
            filter.distributorId ?? '',
            filter.branchId ?? '',
          ].join(':')
          orders = await loadHistoryOrdersDeduped(cacheKey, async () => {
            if (isProcurement) {
              return mapBuyerHistoryToOrders(await getBuyerHistory(params))
            }
            if (isOps) {
              return mapOpsHistoryToOrders(await getOpsHistory(params))
            }
            return mapSalesHistoryToOrders(await getSalesHistory(params))
          })
        }
        if (cancelled) return
        setSalesHistoryOrdersSource(orders)
        setHistoryReloadKey((key) => key + 1)
      } catch {
        if (cancelled) return
        setSalesHistoryOrdersSource(MOCK_SALES_HISTORY_ORDERS)
        setHistoryError(null)
        setHistoryReloadKey((key) => key + 1)
      } finally {
        if (!cancelled) setHistoryLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    shouldLoadHistory,
    role,
    filter.start,
    filter.end,
    filter.distributorId,
    filter.branchId,
  ])

  const customerOptions = useMemo(
    () =>
      customers
        .filter((item) => item.Id)
        .map((item) => ({
          value: item.Id,
          label: getSelectLabel(item),
        })),
    [customers]
  )

  const selectedCustomerNames = useMemo(() => {
    if (!filter.customerId) return undefined
    const selected = customers.find((item) => item.Id === filter.customerId)
    if (!selected) return undefined
    return [selected.ShortName, selected.Name].filter(Boolean)
  }, [customers, filter.customerId])

  const orders = useMemo(
    () => filterHistoryOrders(filter, selectedCustomerNames),
    [filter, historyReloadKey, selectedCustomerNames]
  )
  const hotelGroups = useMemo(() => groupHistoryByHotel(orders), [orders])
  const skuGroups = useMemo(() => groupHistoryBySku(orders), [orders])
  const summary = useMemo(() => summarizeHistoryOrders(orders), [orders])
  const allHotelsExpanded = useMemo(
    () => hotelGroups.length > 0 && hotelGroups.every((h) => expandedHotels.has(h.hotelName)),
    [hotelGroups, expandedHotels],
  )

  useEffect(() => {
    if (hotelGroups.length > 0) {
      setExpandedHotels(new Set(hotelGroups.map((h) => h.hotelName)))
    } else {
      setExpandedHotels(new Set())
    }
  }, [
    hotelGroups.length,
    filter.distributorId,
    filter.branchId,
    filter.customerId,
    filter.start,
    filter.end,
  ])

  const patch = (next: Partial<HistoryOrderFilter>) => setFilter((prev) => ({ ...prev, ...next }))

  const toggleAllHotelsExpanded = () => {
    if (allHotelsExpanded) {
      setExpandedHotels(new Set())
      return
    }
    setExpandedHotels(new Set(hotelGroups.map((h) => h.hotelName)))
  }

  const toggleHotelExpanded = (hotelName: string) => {
    setExpandedHotels((prev) => {
      const next = new Set(prev)
      if (next.has(hotelName)) next.delete(hotelName)
      else next.add(hotelName)
      return next
    })
  }

  const handleOpenSkuDetail = (detail: ActiveDetail) => {
    if (embedded && onFulfillmentItemClick) {
      onFulfillmentItemClick(detail)
      return
    }
    setActiveDetail(detail)
  }

  if (activeDetail) {
    return <SkuPoDetail detail={activeDetail} onBack={() => setActiveDetail(null)} />
  }

  const hasDateFilter = Boolean(filter.start || filter.end)
  const dateChipLabel = hasDateFilter
    ? `${filter.start ? filter.start.slice(5) : '起始'} ~ ${filter.end ? filter.end.slice(5) : '至今'}`
    : '收货日期'

  return (
    <div className="mobile-procurement-page">
      <div className="mobile-procurement-page__body">
        <div className="mobile-procurement-page__intro">
          {showPageHeader ? (
            <button
              type="button"
              className="mobile-workbench-header__back"
              onClick={onBack}
              aria-label="返回"
            >
              ‹
            </button>
          ) : null}
          {!embedded ? <h1 className="mobile-procurement-page__title">{pageTitle}</h1> : null}
        </div>

        {historyError ? (
          <p className="sales-history-summary__tip" role="status">{historyError}</p>
        ) : null}

        <section className="sales-history-filters" aria-label="筛选条件">
          <div
            className={`sales-history-filters__row${
              isProcurement ? ' sales-history-filters__row--procurement' : ''
            }`}
          >
            <select
              className="sales-history-city-select"
              value={filter.distributorId ?? ''}
              onChange={(e) => {
                const distributorId = parseSelectValue(e.target.value)
                const selected = distributorId
                  ? distributors.find((item) => item.Id === distributorId)
                  : null
                patch({
                  distributorId,
                  cityLabel: selected ? getSelectLabel(selected) : null,
                  branchId: null,
                  customerId: null,
                })
              }}
              aria-label="经销商"
            >
              <option value="">全国</option>
              {distributors.filter((item) => item.Id).map((item) => (
                <option key={item.Id} value={item.Id}>
                  {getSelectLabel(item)}
                </option>
              ))}
            </select>
            {isProcurement ? (
              <select
                className="sales-history-city-select"
                value={filter.category ?? ''}
                onChange={(e) =>
                  patch({ category: (e.target.value || null) as ProductCategoryKey | null })
                }
                aria-label="品类"
              >
                <option value="">全部品类</option>
                {PRODUCT_CATEGORY_ORDER.map((key) => (
                  <option key={key} value={key}>
                    {PRODUCT_CATEGORY_LABEL[key]}
                  </option>
                ))}
              </select>
            ) : null}
            <button
              type="button"
              className={`sales-history-chip sales-history-chip--date${
                hasDateFilter || dateOpen ? ' sales-history-chip--active' : ''
              }`}
              onClick={() => setDateOpen((v) => !v)}
              aria-expanded={dateOpen}
            >
              <span aria-hidden>📅</span>
              {dateChipLabel}
            </button>
          </div>

          {!isProcurement && (filter.distributorId !== null || filter.branchId !== null) ? (
            <div
              className={`sales-history-filters__row${
                filter.distributorId !== null && filter.branchId !== null
                  ? ' sales-history-filters__row--branch-hotel'
                  : ''
              }`}
            >
              {filter.distributorId !== null ? (
                <select
                  className="sales-history-city-select"
                  value={filter.branchId ?? ''}
                  onChange={(e) =>
                    patch({
                      branchId: parseSelectValue(e.target.value),
                      customerId: null,
                    })
                  }
                  aria-label="户头"
                >
                  <option value="">全部主体</option>
                  {branches.filter((item) => item.Id).map((item) => (
                    <option key={item.Id} value={item.Id}>
                      {getBranchSelectLabel(item, filter.cityLabel)}
                    </option>
                  ))}
                </select>
              ) : null}
              {filter.branchId !== null ? (
                <SearchableSelect
                  value={filter.customerId}
                  onChange={(customerId) => patch({ customerId })}
                  options={customerOptions}
                  emptyLabel="全部酒店"
                  placeholder="输入酒店名称筛选"
                  ariaLabel="酒店"
                />
              ) : null}
            </div>
          ) : null}
        </section>

        <div className="sales-history-summary-block">
          <SummaryDimensionHeading
            title="商品维度"
            tip="所有酒店的所有 PO 的同一个品计 1 个商品；该品下全部 PO 订单行均已签收才算已履约。履约完成率 = 已履约商品数 ÷ 缺货商品数"
          />
          <section className="sales-history-summary" aria-label="商品维度统计">
            <div className="sales-history-summary__item">
              <strong>
                {summary.skuCount}
                <span className="sales-history-summary__unit">个</span>
              </strong>
              <span>缺货商品数</span>
            </div>
            <div className="sales-history-summary__item">
              <strong>
                {summary.skuFulfilledCount}
                <span className="sales-history-summary__unit">个</span>
              </strong>
              <span>已履约商品数</span>
            </div>
            <div className="sales-history-summary__item">
              <strong>{summary.skuFulfillRate}%</strong>
              <span>履约完成率</span>
            </div>
          </section>
        </div>

        <div className="sales-history-summary-block">
          <SummaryDimensionHeading
            title="订单行维度"
            tip="每个酒店、每个 PO 里的每个品计 1 行；该行已签收即为已履约。履约完成率 = 已履约订单行数 ÷ 缺货订单行数"
          />
          <section className="sales-history-summary" aria-label="订单行维度统计">
            <div className="sales-history-summary__item">
              <strong>{summary.lineCount}</strong>
              <span>缺货订单行</span>
            </div>
            <div className="sales-history-summary__item">
              <strong>{summary.lineFulfilledCount}</strong>
              <span>已履约订单行</span>
            </div>
            <div className="sales-history-summary__item">
              <strong>{summary.lineFulfillRate}%</strong>
              <span>履约完成率</span>
            </div>
          </section>
        </div>

        {isProcurement ? (
          skuGroups.length === 0 && !historyLoading && !historyError ? (
            <p className="sales-history-empty">该筛选条件下暂无缺货品。</p>
          ) : skuGroups.length > 0 ? (
            <MobileSwipePaginatedList
              items={skuGroups}
              resetKey={`${filter.distributorId}:${filter.category}:${filter.start}:${filter.end}:${skuGroups.length}`}
              getItemKey={(group) => group.sku}
              doneLabel={(total) => `已加载全部 ${total} 个品项`}
            >
              {(group) => <SkuOverviewCard group={group} onOpen={handleOpenSkuDetail} />}
            </MobileSwipePaginatedList>
          ) : null
        ) : hotelGroups.length === 0 && !historyLoading && !historyError ? (
          <p className="sales-history-empty">该筛选条件下暂无历史订单。</p>
        ) : hotelGroups.length > 0 ? (
          <>
            <div className="sales-history-list-toolbar">
              <span className="sales-history-list-toolbar__label">
                共 {hotelGroups.length} 家酒店
              </span>
              <div
                className={`sales-history-expand-touch${allHotelsExpanded ? ' sales-history-expand-touch--expanded' : ''}`}
                role="button"
                tabIndex={0}
                aria-expanded={allHotelsExpanded}
                aria-label={allHotelsExpanded ? '全部收起缺货品' : '全部展开缺货品'}
                onClick={toggleAllHotelsExpanded}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    toggleAllHotelsExpanded()
                  }
                }}
              >
                <span className="sales-history-expand-touch__label">
                  {allHotelsExpanded ? '全部收起' : '全部展开'}
                </span>
                <span className="sales-history-expand-touch__chevrons" aria-hidden>
                  <span className="sales-history-expand-touch__chevron" />
                  <span className="sales-history-expand-touch__chevron" />
                </span>
              </div>
            </div>
            <MobileSwipePaginatedList
              items={hotelGroups}
              resetKey={`${filter.distributorId}:${filter.branchId}:${filter.customerId}:${filter.start}:${filter.end}:${hotelGroups.length}`}
              getItemKey={(hotel) => hotel.hotelName}
              doneLabel={(total) => `已加载全部 ${total} 家酒店`}
            >
              {(hotel) => (
                <HotelCard
                  hotel={hotel}
                  expanded={expandedHotels.has(hotel.hotelName)}
                  onToggleExpanded={() => toggleHotelExpanded(hotel.hotelName)}
                  onOpenSku={setActiveDetail}
                />
              )}
            </MobileSwipePaginatedList>
          </>
        ) : null}
      </div>

      {dateOpen ? (
        <SalesHistoryDatePicker
          start={filter.start}
          end={filter.end}
          onClose={() => setDateOpen(false)}
          onConfirm={(start, end) => {
            const { start: nextStart, end: nextEnd } = clampHistoryDateRange(start, end)
            patch({ start: nextStart, end: nextEnd })
            setDateOpen(false)
          }}
        />
      ) : null}
    </div>
  )
}
