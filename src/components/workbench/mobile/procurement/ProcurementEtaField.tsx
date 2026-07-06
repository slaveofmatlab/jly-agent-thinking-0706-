import { useState } from 'react'
import { MobileSingleDatePicker } from '../shared/MobileSingleDatePicker'

function formatEtaDisplay(iso: string): string {
  const key = iso.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return '请选择日期'
  const [y, m, d] = key.split('-').map((n) => Number(n))
  return `${y}年${m}月${d}日`
}

type ProcurementEtaFieldProps = {
  value: string
  onChange: (eta: string) => void
  readOnly?: boolean
}

/** 预计交货日期：自定义触发器 + 日历弹层，避免原生 date 输入在移动端溢出 */
export function ProcurementEtaField({ value, onChange, readOnly = false }: ProcurementEtaFieldProps) {
  const [open, setOpen] = useState(false)
  const dateKey = value.slice(0, 10)
  const display = formatEtaDisplay(dateKey)

  if (readOnly) {
    return (
      <div className="procurement-po-row__date-trigger procurement-po-row__date-trigger--readonly">
        {display}
      </div>
    )
  }

  return (
    <>
      <button
        type="button"
        className="procurement-po-row__date-trigger"
        onClick={() => setOpen(true)}
        aria-label="选择预计交货日期"
      >
        {display}
      </button>
      {open ? (
        <MobileSingleDatePicker
          value={dateKey}
          title="预计交货日期"
          onClose={() => setOpen(false)}
          onConfirm={(next) => {
            onChange(next)
            setOpen(false)
          }}
        />
      ) : null}
    </>
  )
}
