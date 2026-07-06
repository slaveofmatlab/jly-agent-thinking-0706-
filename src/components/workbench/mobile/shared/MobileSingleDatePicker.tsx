import { useEffect, useMemo, useRef, useState } from 'react'

const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六']

const pad2 = (n: number) => String(n).padStart(2, '0')
const toDateKey = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`

function buildMonths(monthsBack: number) {
  const today = new Date()
  const list: { year: number; month: number }[] = []
  for (let i = monthsBack; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1)
    list.push({ year: d.getFullYear(), month: d.getMonth() })
  }
  return list
}

type MobileSingleDatePickerProps = {
  value: string
  onClose: () => void
  onConfirm: (value: string) => void
  title?: string
}

/** 移动端单日选择器（复用 sales-date-picker 样式，避免原生 date 输入框溢出） */
export function MobileSingleDatePicker({
  value,
  onClose,
  onConfirm,
  title = '选择日期',
}: MobileSingleDatePickerProps) {
  const [draftDate, setDraftDate] = useState(value.slice(0, 10))
  const scrollRef = useRef<HTMLDivElement>(null)
  const anchorDayRef = useRef<HTMLButtonElement>(null)
  const anchorDateKey = value.slice(0, 10)
  const months = useMemo(() => buildMonths(11), [])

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

  const formatSummary = (key: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return '--'
    const [y, m, d] = key.split('-').map(Number)
    return `${y}年${m}月${d}日`
  }

  return (
    <div className="sales-date-picker" role="dialog" aria-modal="true" aria-label={title}>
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
                    const isSelected = key === draftDate
                    const isFuture = key > todayKey
                    const classNames = ['sales-date-picker__cell', 'sales-date-picker__day']
                    if (isSelected) {
                      classNames.push('sales-date-picker__day--start', 'sales-date-picker__day--end')
                    }
                    if (isFuture) classNames.push('sales-date-picker__day--disabled')
                    return (
                      <button
                        key={key}
                        ref={key === anchorDateKey ? anchorDayRef : undefined}
                        type="button"
                        className={classNames.join(' ')}
                        disabled={isFuture}
                        onClick={() => setDraftDate(key)}
                      >
                        <span className="sales-date-picker__day-num">{day}</span>
                      </button>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>

        <footer className="sales-date-picker__footer">
          <div className="sales-date-picker__footer-actions">
            <div className="sales-date-picker__summary">
              <span>{formatSummary(draftDate)}</span>
            </div>
            <button
              type="button"
              className="sales-date-picker__confirm"
              disabled={!draftDate}
              onClick={() => onConfirm(draftDate)}
            >
              确定
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}
