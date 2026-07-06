type MobileSuggestedQuestionChipProps = {
  label: string
  onSend: () => void
  favorite?: boolean
}

/** 快捷用语 chip：点击发送 */
export function MobileSuggestedQuestionChip({ label, onSend, favorite = false }: MobileSuggestedQuestionChipProps) {
  return (
    <button
      type="button"
      className={`mobile-suggested-q__chip${favorite ? ' mobile-suggested-q__chip--favorite' : ''}`}
      onClick={onSend}
    >
      {favorite ? <span className="mobile-suggested-q__chip-star" aria-hidden>★</span> : null}
      {label}
    </button>
  )
}
