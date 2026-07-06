import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { MobileAgentComposer } from '../components/workbench/mobile/chat/MobileAgentComposer'
import { MobileAgentThread } from '../components/workbench/mobile/chat/MobileAgentThread'
import { MobileFunctionModuleChips } from '../components/workbench/mobile/chat/MobileFunctionModuleChips'
import { MobileSecondaryPage } from '../components/workbench/mobile/layout/MobileSecondaryPage'
import { ProcurementSkuPage } from './ProcurementSkuPage'
import { workbenchPaths } from '../routes/paths'
import { useSyncRoleFromRoute } from '../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../store/shortageStore'

export function AgentHomePage() {
  const role = useSyncRoleFromRoute()
  const procurementActiveSku = useShortageStore((s) => s.procurementActiveSku)
  const mobileSecondaryView = useShortageStore((s) => s.mobileSecondaryView)
  const setMobileOnboardingPhase = useShortageStore((s) => s.setMobileOnboardingPhase)
  const activateWorkbenchHome = useShortageStore((s) => s.activateWorkbenchHome)
  const skuDetailOpen = Boolean(procurementActiveSku)
  const showChatFooter = !mobileSecondaryView && !skuDetailOpen

  useEffect(() => {
    if (!role) return
    setMobileOnboardingPhase('ready')
    if (useShortageStore.getState().mobileChatMessages.length === 0) {
      void activateWorkbenchHome()
    }
  }, [role, setMobileOnboardingPhase, activateWorkbenchHome])

  if (!role) {
    return <Navigate to={workbenchPaths.home('procurement')} replace />
  }

  return (
    <div
      className={`mobile-chat-page${
        role === 'procurement' ? ' mobile-chat-page--procurement' : ''
      }${role === 'sales' || role === 'ops' ? ' mobile-chat-page--sales-ops' : ''}${
        mobileSecondaryView ? ' mobile-chat-page--secondary-open' : ''
      }${skuDetailOpen ? ' mobile-chat-page--sku-detail' : ''}${
        !showChatFooter ? ' mobile-chat-page--no-footer' : ''
      }`}
    >
      <div className="mobile-chat-main">
        {skuDetailOpen ? (
          <ProcurementSkuPage />
        ) : mobileSecondaryView ? (
          <MobileSecondaryPage />
        ) : (
          <MobileAgentThread />
        )}
      </div>
      {showChatFooter ? (
        <footer className="mobile-chat-footer">
          <MobileFunctionModuleChips placement="footer" />
          <MobileAgentComposer />
        </footer>
      ) : null}
    </div>
  )
}
