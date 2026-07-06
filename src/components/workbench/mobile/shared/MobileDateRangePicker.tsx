import { useEffect, useMemo, useRef, useState } from 'react'
import { BUYER_OA_MAX_DATE_RANGE_DAYS, clampBuyerOaDateRange } from '@/utils/buyerOa'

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

type MobileDateRangePickerProps = {
  start: string
  end: string
  onClose: () => void
  onConfirm: (start: string, end: string) => void
  /** 可选最长区间（含首尾），默认与 OA 列表一致 */
  maxRangeDays?: number
  title?: string
}

export function MobileDateRangePicker({
  start,
  end,
  onClose,
  onConfirm,
  maxRangeDays = BUYER_OA_MAX_DATE_RANGE_DAYS,
  title = '选择日期',
}: MobileDateRangePickerProps) {
  const [draftStart, setDraftStart] = useState(start)
  const [draftEnd, setDraftEnd] = useState(end)
  const scrollRef = useRef<HTMLDivElement>(null)
  const anchorDayRef = useRef<HTMLButtonElement>(null)
  const anchorDateKey = start || end
  const months = useMemo(() => buildMonths(11), [])

  // 打开时滚动到当前选中的起始日期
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
    () => (draftStart ? addDaysToKey(draftStart, maxRangeDays - 1) : null),
    [draftStart, maxRangeDays],
  )

  const handleDayTap = (key: string) => {
    if (!draftStart || (draftStart && draftEnd)) {
      setDraftStart(key)
      setDraftEnd('')
    } else if (key < draftStart) {
      setDraftStart(key)
      setDraftEnd('')
    } else {
      const { endDate: nextEnd } = clampBuyerOaDateRange(draftStart, key)
      setDraftEnd(nextEnd)
    }
  }

  return (
    <div className="sales-date-picker" role="dialog" aria-modal="true" aria-label="选择日期段">
      <button type="button" className="sales-date-picker__scrim" aria-label="关闭" onClick={onClose} />
      <div className="sales-date-picker__sheet">
        <header className="sales-date-picker__header">
          <span className="sales-date-picker__title">{title}</span>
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
            日期区间最长不超过 {maxRangeDays} 天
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
                const { startDate: nextStart, endDate: nextEnd } = clampBuyerOaDateRange(
                  draftStart,
                  draftEnd,
                )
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
