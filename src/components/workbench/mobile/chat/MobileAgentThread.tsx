import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useShortageStore } from '../../../../store/shortageStore'
import { sendMobileAgentMessage } from '../../../../utils/mobileAgentDialogue'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import {
  getRoleOpeningPanelHint,
  getSecondaryViewCardHint,
} from '../../../../utils/mobileSecondaryViews'
import { ChatMessageRow } from '../../shared/ChatMessageRow'
import { StreamingText } from '../../shared/StreamingText'
import { MobileChatMessageGrid } from './MobileChatMessageGrid'
import { MobileProcurementModuleCard } from './MobileProcurementModuleCard'
import { MobileAgentStatsCard, MobileOpeningHomePanel } from './MobileAgentStatsCard'
import { MobileQuickPhraseChips } from './MobileQuickPhraseChips'
import { MobileOrderInfoCard } from './MobileOrderInfoCard'
import { MobileFulfillmentDataPanel } from '../fulfillment/MobileFulfillmentDataPanel'
import { MobileProcurementCardList } from '../procurement/MobileProcurementCardList'
import { MobileSalesHotelDataPanel } from '../sales/MobileSalesHotelDataPanel'
import { MobileAgentThinking } from './MobileAgentThinking'

function scrollThreadToBottom(el: HTMLElement) {
  const scroll = () => {
    el.scrollTop = el.scrollHeight
  }
  scroll()
  requestAnimationFrame(scroll)
}

function shouldKeepChatThreadAtTop(messages: ReturnType<typeof useShortageStore.getState>['mobileChatMessages']) {
  return (
    messages.length === 1 &&
    messages[0]?.side === 'agent' &&
    messages[0]?.kind === 'opening_greeting'
  )
}

export function MobileAgentThread() {
  const messages = useShortageStore((s) => s.mobileChatMessages)
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const scrollToTopNonce = useShortageStore((s) => s.mobileChatScrollToTopNonce)
  const addMobileFavoriteQuickPhrase = useShortageStore((s) => s.addMobileFavoriteQuickPhrase)
  const threadRef = useRef<HTMLDivElement>(null)
  const [streamingId, setStreamingId] = useState<string | null>(null)
  const prevCountRef = useRef(0)
  const prevScrollToTopNonceRef = useRef(scrollToTopNonce)
  const setMobileChatScrollTop = useShortageStore((s) => s.setMobileChatScrollTop)

  useLayoutEffect(() => {
    const el = threadRef.current
    if (!el) return
    const { mobileChatRestoreScrollOnNextMount, mobileChatScrollTop } =
      useShortageStore.getState()
    if (!mobileChatRestoreScrollOnNextMount) return
    const restore = () => {
      el.scrollTop = mobileChatScrollTop
    }
    restore()
    requestAnimationFrame(restore)
    useShortageStore.setState({ mobileChatRestoreScrollOnNextMount: false })
  }, [])

  useEffect(() => {
    const el = threadRef.current
    if (!el) return
    const onScroll = () => setMobileChatScrollTop(el.scrollTop)
    el.addEventListener('scroll', onScroll, { passive: true })
    return () => el.removeEventListener('scroll', onScroll)
  }, [setMobileChatScrollTop])

  useLayoutEffect(() => {
    const el = threadRef.current
    if (!el) return
    if (useShortageStore.getState().mobileChatRestoreScrollOnNextMount) return
    if (shouldKeepChatThreadAtTop(messages)) {
      el.scrollTop = 0
      return
    }
    scrollThreadToBottom(el)
  }, [messages, streamingId])

  useEffect(() => {
    const el = threadRef.current
    if (!el || !streamingId) return
    if (shouldKeepChatThreadAtTop(messages)) return

    const observer = new ResizeObserver(() => {
      scrollThreadToBottom(el)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [messages, streamingId])

  useEffect(() => {
    if (scrollToTopNonce === prevScrollToTopNonceRef.current) return
    prevScrollToTopNonceRef.current = scrollToTopNonce
    const el = threadRef.current
    if (!el || scrollToTopNonce === 0) return
    el.scrollTo({ top: 0, behavior: 'smooth' })
  }, [scrollToTopNonce])

  useEffect(() => {
    if (messages.length <= prevCountRef.current) {
      prevCountRef.current = messages.length
      return
    }
    const added = messages.slice(prevCountRef.current)
    prevCountRef.current = messages.length
    const lastAgent = [...added].reverse().find((m) => m.side === 'agent')
    if (lastAgent) setStreamingId(lastAgent.id)
  }, [messages])

  return (
    <div className="mobile-chat-thread" ref={threadRef}>
      {messages.map((msg) => {
        if (msg.kind === 'procurement_module_card' && msg.side === 'agent') {
          const cardView = msg.meta?.secondaryView
          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card">
                {cardView ? (
                  <MobileAgentStatsCard view={cardView} />
                ) : (
                  <MobileProcurementModuleCard activeView={msg.meta?.secondaryView} />
                )}
                {cardView ? (
                  <p className="mobile-agent-card-hint">
                    {getSecondaryViewCardHint(cardView, role)}
                  </p>
                ) : null}
              </div>
            </MobileChatMessageGrid>
          )
        }

        if (msg.kind === 'function_card' && msg.side === 'agent' && msg.meta?.secondaryView) {
          const cardView = msg.meta.secondaryView
          const replyText = msg.content.trim()
          const showCardHint =
            role !== 'procurement' ||
            cardView === 'procurement_shortage' ||
            cardView === 'fulfillment_overview'
          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card">
                {replyText ? (
                  <p className="mobile-agent-card-reply">{replyText}</p>
                ) : null}
                <MobileAgentStatsCard
                  view={cardView}
                  salesHotelPanel={msg.meta.salesHotelPanel}
                />
                {showCardHint ? (
                  <p className="mobile-agent-card-hint">
                    {getSecondaryViewCardHint(cardView, role)}
                  </p>
                ) : null}
              </div>
            </MobileChatMessageGrid>
          )
        }

        if (msg.kind === 'opening_greeting' && msg.side === 'agent') {
          const lines = msg.content.split('\n')
          const greetingLine = lines[0] ?? ''
          const introLine = lines.slice(1).join('\n')
          const openingPanelHint = getRoleOpeningPanelHint(role)

          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <div className="mobile-opening-greeting">
                <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card mobile-opening-greeting__bubble">
                  <div className="mobile-opening-greeting__header">
                    <span className="mobile-opening-greeting__avatar" aria-hidden>
                      ✦
                    </span>
                    <p className="mobile-opening-greeting__title">
                      <StreamingText
                        text={greetingLine}
                        active={msg.id === streamingId}
                        onComplete={() => {
                          if (msg.id === streamingId) setStreamingId(null)
                        }}
                      />
                    </p>
                  </div>
                  {introLine ? (
                    <p className="mobile-opening-greeting__intro">{introLine}</p>
                  ) : null}
                  <MobileOpeningHomePanel role={role} variant="opening" />
                  {openingPanelHint ? (
                    <p className="mobile-opening-greeting__hint">{openingPanelHint}</p>
                  ) : null}
                </div>
                <MobileQuickPhraseChips />
              </div>
            </MobileChatMessageGrid>
          )
        }

        if (msg.kind === 'welcome_card' && msg.side === 'agent') {
          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card">
                <MobileProcurementCardList />
              </div>
            </MobileChatMessageGrid>
          )
        }

        if (msg.kind === 'sales_hotel_data_panel' && msg.side === 'agent' && msg.meta?.salesHotelPanel) {
          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card">
                {msg.content ? (
                  <p className="mobile-sales-hotel-panel__intro">
                    <StreamingText
                      text={msg.content}
                      active={msg.id === streamingId}
                      onComplete={() => {
                        if (msg.id === streamingId) setStreamingId(null)
                      }}
                    />
                  </p>
                ) : null}
                <MobileSalesHotelDataPanel panel={msg.meta.salesHotelPanel} />
              </div>
            </MobileChatMessageGrid>
          )
        }

        if (
          msg.kind === 'procurement_task_list_panel' &&
          msg.side === 'agent' &&
          msg.meta?.procurementListSort
        ) {
          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card">
                {msg.content ? (
                  <p className="mobile-procurement-task-panel__intro">
                    <StreamingText
                      text={msg.content}
                      active={msg.id === streamingId}
                      onComplete={() => {
                        if (msg.id === streamingId) setStreamingId(null)
                      }}
                    />
                  </p>
                ) : null}
                <MobileProcurementCardList sortOverride={msg.meta.procurementListSort} />
              </div>
            </MobileChatMessageGrid>
          )
        }

        if (msg.kind === 'fulfillment_data_panel' && msg.side === 'agent' && msg.meta?.fulfillmentPanel) {
          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <div className="chat-message__bubble chat-message__bubble--agent chat-message__bubble--card">
                {msg.content ? (
                  <p className="mobile-fulfillment-panel__intro">
                    <StreamingText
                      text={msg.content}
                      active={msg.id === streamingId}
                      onComplete={() => {
                        if (msg.id === streamingId) setStreamingId(null)
                      }}
                    />
                  </p>
                ) : null}
                <MobileFulfillmentDataPanel panel={msg.meta.fulfillmentPanel} />
              </div>
            </MobileChatMessageGrid>
          )
        }

        if (msg.kind === 'order_info' && msg.side === 'agent') {
          return (
            <MobileChatMessageGrid key={msg.id} side="agent">
              <MobileOrderInfoCard
                details={msg.meta?.orderDetails ?? []}
                progress={msg.meta?.taskProgress}
                taskIndex={msg.meta?.taskIndex}
                fulfillmentMethodLabel={msg.meta?.fulfillmentMethodLabel}
                fulfillmentFieldLabel={msg.meta?.fulfillmentFieldLabel}
                fulfillmentDetail={msg.meta?.fulfillmentDetail}
                completed={msg.meta?.orderStatus === 'completed'}
              />
            </MobileChatMessageGrid>
          )
        }

        if (msg.kind === 'agent_thinking' && msg.side === 'agent') {
          return (
            <MobileChatMessageGrid key={msg.id} side="agent" time={msg.timestamp}>
              <MobileAgentThinking />
            </MobileChatMessageGrid>
          )
        }

        const isUser = msg.side === 'user'
        return (
          <ChatMessageRow
            key={msg.id}
            side={isUser ? 'user' : 'agent'}
            name=""
            showName={false}
            time={msg.timestamp}
            content={msg.content}
            onFavorite={
              isUser && msg.content.trim()
                ? () => {
                    addMobileFavoriteQuickPhrase(msg.content)
                  }
                : undefined
            }
            actions={!isUser ? msg.meta?.actions : undefined}
            onAction={sendMobileAgentMessage}
            stream={
              !isUser &&
              msg.id === streamingId &&
              msg.kind !== 'welcome_card' &&
              msg.kind !== 'opening_greeting' &&
              msg.kind !== 'procurement_module_card' &&
              msg.kind !== 'function_card' &&
              msg.kind !== 'order_info' &&
              msg.kind !== 'fulfillment_data_panel' &&
              msg.kind !== 'sales_hotel_data_panel' &&
              msg.kind !== 'procurement_task_list_panel'
            }
            onStreamComplete={() => {
              if (msg.id === streamingId) setStreamingId(null)
            }}
          />
        )
      })}
    </div>
  )
}
