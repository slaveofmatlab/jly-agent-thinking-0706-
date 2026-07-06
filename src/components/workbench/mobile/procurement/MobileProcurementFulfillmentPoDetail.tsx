import { useMemo, useState } from 'react'
import type { HistoryFulfillmentKind, ProcurementFulfillmentDetail } from '../../../../types/shortage'
import { formatSkuProductTitle } from '../../../../utils/productDisplay'
import {
  countSignedPoLines,
  HISTORY_KIND_LABEL,
} from '../../../../utils/salesHistory'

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

type MobileProcurementFulfillmentPoDetailProps = {
  detail: ProcurementFulfillmentDetail
  onBack: () => void
  fullPage?: boolean
}

export function MobileProcurementFulfillmentPoDetail({
  detail,
  onBack,
  fullPage = false,
}: MobileProcurementFulfillmentPoDetailProps) {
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
    <div
      className={`mobile-procurement-page mobile-procurement-page--po-detail procurement-fulfillment-overview${
        fullPage ? ' mobile-procurement-page--full' : ''
      }`}
    >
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
