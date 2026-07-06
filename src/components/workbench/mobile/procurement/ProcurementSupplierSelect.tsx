import { useEffect, useRef, useState } from 'react'
import type { SupplierCandidate } from '@/types/shortage'
import { fetchSuppliersByKeyword, resolveCandidateBackendSupplierId } from '@/utils/procurementSupplierLookup'

type SupplierSelection = {
  supplierId: number
  selectedSupplierId: string
  supplierName: string
}

type ProcurementSupplierSelectProps = {
  supplierId: number
  supplierName: string
  options: SupplierCandidate[]
  loading?: boolean
  readOnly?: boolean
  onChange: (next: SupplierSelection) => void
}

const KEYWORD_DEBOUNCE_MS = 300

/** byProduct 无结果时：可输入关键词，实时调用 /api/buyer/suppliers/byKeyword */
function ProcurementSupplierKeywordSelect({
  supplierId,
  supplierName,
  onChange,
}: Pick<ProcurementSupplierSelectProps, 'supplierId' | 'supplierName' | 'onChange'>) {
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const requestSeqRef = useRef(0)
  const [open, setOpen] = useState(false)
  const [keyword, setKeyword] = useState('')
  const [closedDisplay, setClosedDisplay] = useState('')
  const [results, setResults] = useState<SupplierCandidate[]>([])
  const [searching, setSearching] = useState(false)

  const selectedLabel =
    supplierName.trim() || (supplierId > 0 ? `供应商 ${supplierId}` : '')

  useEffect(() => {
    if (!open) {
      setClosedDisplay(selectedLabel)
    }
  }, [open, selectedLabel])

  const closeDropdown = () => {
    setOpen(false)
    setKeyword('')
    setResults([])
    setSearching(false)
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

  useEffect(() => {
    if (!open) return

    if (debounceRef.current) clearTimeout(debounceRef.current)

    const seq = ++requestSeqRef.current
    setSearching(true)

    debounceRef.current = setTimeout(() => {
      fetchSuppliersByKeyword(keyword)
        .then((items) => {
          if (seq !== requestSeqRef.current) return
          setResults(items)
        })
        .catch(() => {
          if (seq !== requestSeqRef.current) return
          setResults([])
        })
        .finally(() => {
          if (seq !== requestSeqRef.current) return
          setSearching(false)
        })
    }, KEYWORD_DEBOUNCE_MS)

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [keyword, open])

  const handleSelect = (candidate: SupplierCandidate) => {
    const name = candidate.name.trim() || `供应商 ${candidate.supplierId ?? ''}`
    const backendId = resolveCandidateBackendSupplierId(candidate)
    onChange({
      supplierId: candidate.supplierId ?? 0,
      selectedSupplierId: backendId,
      supplierName: name,
    })
    setClosedDisplay(name)
    setOpen(false)
    setKeyword('')
    setResults([])
    setSearching(false)
    inputRef.current?.blur()
  }

  const showEmptyHint = !searching && results.length === 0

  return (
    <div ref={rootRef} className="procurement-supplier-keyword-select">
      <input
        ref={inputRef}
        type="search"
        className="procurement-supplier-keyword-select__input"
        value={displayValue}
        placeholder={!displayValue && !open ? '输入供应商名称或代码搜索' : undefined}
        onFocus={() => {
          setOpen(true)
          setKeyword(closedDisplay || selectedLabel)
        }}
        onBlur={() => {
          // 延迟关闭，避免点击下拉项时 blur 先于 click 导致选不中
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
        aria-label="供应商"
        aria-expanded={open}
        aria-haspopup="listbox"
        role="combobox"
        autoComplete="off"
      />
      {open ? (
        <ul
          className="procurement-supplier-keyword-select__dropdown"
          role="listbox"
          aria-label="供应商搜索结果"
        >
          {searching ? (
            <li className="procurement-supplier-keyword-select__hint" role="presentation">
              搜索中…
            </li>
          ) : null}
          {results.map((option) => (
            <li key={option.supplierId ?? option.id} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={option.supplierId === supplierId}
                className={`procurement-supplier-keyword-select__option${
                  option.supplierId === supplierId
                    ? ' procurement-supplier-keyword-select__option--active'
                    : ''
                }`}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => handleSelect(option)}
              >
                {option.name.trim() || `供应商 ${option.supplierId ?? ''}`}
              </button>
            </li>
          ))}
          {showEmptyHint ? (
            <li className="procurement-supplier-keyword-select__hint" role="presentation">
              未找到匹配供应商
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  )
}

/** 缺货处理页：供应商下拉（数据来自 /api/buyer/suppliers/byProduct；无结果时可关键词搜索） */
export function ProcurementSupplierSelect({
  supplierId,
  supplierName,
  options,
  loading = false,
  readOnly = false,
  onChange,
}: ProcurementSupplierSelectProps) {
  const selectValue = supplierId > 0 ? String(supplierId) : ''

  if (readOnly) {
    return (
      <input
        type="text"
        readOnly
        value={supplierName.trim() || (supplierId > 0 ? `供应商 ${supplierId}` : '—')}
        aria-label="供应商"
      />
    )
  }

  if (loading) {
    return (
      <select disabled aria-label="供应商">
        <option value="">供应商加载中…</option>
      </select>
    )
  }

  if (options.length === 0) {
    return (
      <ProcurementSupplierKeywordSelect
        supplierId={supplierId}
        supplierName={supplierName}
        onChange={onChange}
      />
    )
  }

  return (
    <select
      aria-label="供应商"
      value={selectValue}
      onChange={(e) => {
        const id = Number(e.target.value)
        const matched = options.find((o) => o.supplierId === id)
        const backendId = matched ? resolveCandidateBackendSupplierId(matched) : ''
        onChange({
          supplierId: matched?.supplierId ?? 0,
          selectedSupplierId: backendId,
          supplierName: matched?.name ?? '',
        })
      }}
    >
      <option value="">请选择供应商</option>
      {options.map((option) => (
        <option key={option.supplierId ?? option.id} value={String(option.supplierId)}>
          {option.name.trim() || `供应商 ${option.supplierId ?? ''}`}
        </option>
      ))}
    </select>
  )
}
