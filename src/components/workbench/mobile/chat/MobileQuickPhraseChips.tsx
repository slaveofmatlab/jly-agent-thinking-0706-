import { sendMobileAgentMessage } from '../../../../utils/mobileAgentDialogue'
import { MOBILE_SUGGESTED_QUESTIONS } from '../../../../utils/mobileAgentSummary'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'

const QUICK_PHRASE_ROWS = 3

/** 开场白下方 / 对话内快捷问法 */
export function MobileQuickPhraseChips() {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const phrases = MOBILE_SUGGESTED_QUESTIONS[role].slice(0, QUICK_PHRASE_ROWS)

  if (phrases.length === 0) return null

  return (
    <div className="mobile-inline-quick-phrases" role="group" aria-label="快捷问法">
      {phrases.map((phrase, index) => (
        <button
          key={phrase}
          type="button"
          className="mobile-inline-quick-phrases__chip"
          onClick={() => sendMobileAgentMessage(phrase)}
        >
          <span className="mobile-inline-quick-phrases__index" aria-hidden>
            {index + 1}
          </span>
          <span className="mobile-inline-quick-phrases__text">{phrase}</span>
          <span className="mobile-inline-quick-phrases__arrow" aria-hidden>
            ›
          </span>
        </button>
      ))}
    </div>
  )
}

/** @deprecated 快捷语已移至开场白下方 */
export const MobileFooterQuickPhrases = MobileQuickPhraseChips
