import { sendMobileAgentMessage } from '../../../../utils/mobileAgentDialogue'
import { MOBILE_SUGGESTED_QUESTIONS } from '../../../../utils/mobileAgentSummary'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import { MobileSuggestedQuestionChip } from './MobileSuggestedQuestionChip'

/** 对话框上方快捷用语（采购端无快捷用语时不渲染） */
export function MobileQuickActions() {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const suggestedQuestions = MOBILE_SUGGESTED_QUESTIONS[role]
  const favoriteQuickPhrases = useShortageStore((s) => s.mobileFavoriteQuickPhrases[role])

  if (role === 'procurement') return null

  return (
    <div className="mobile-suggested-q" role="group" aria-label="快捷用语">
      <div className="mobile-suggested-q__scroll">
        {suggestedQuestions.map((question) => (
          <MobileSuggestedQuestionChip
            key={question}
            label={question}
            onSend={() => sendMobileAgentMessage(question)}
          />
        ))}
        {favoriteQuickPhrases.map((phrase) => (
          <MobileSuggestedQuestionChip
            key={phrase.id}
            label={phrase.label}
            favorite
            onSend={() => sendMobileAgentMessage(phrase.message)}
          />
        ))}
      </div>
    </div>
  )
}
