import { useRef, useState } from 'react'
import { StreamingText } from './StreamingText'
import { MobileChatMessageGrid } from '../mobile/chat/MobileChatMessageGrid'
import type { MobileChatAction } from '../../../types/shortage'

type ChatMessageRowProps = {
  side: 'agent' | 'user'
  name: string
  time?: string
  content: string
  stream?: boolean
  showName?: boolean
  actions?: MobileChatAction[]
  onAction?: (message: string) => void
  onStreamComplete?: () => void
  onFavorite?: () => void
}

const FAVORITE_LONG_PRESS_MS = 520

export function ChatMessageRow({
  side,
  name,
  time,
  content,
  stream = false,
  showName = true,
  actions,
  onAction,
  onStreamComplete,
  onFavorite,
}: ChatMessageRowProps) {
  const isUser = side === 'user'
  const timeOnly = !showName
  const [pressing, setPressing] = useState(false)
  const longPressTimerRef = useRef<number | undefined>(undefined)
  const startPointRef = useRef({ x: 0, y: 0 })

  const clearFavoriteTimer = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = undefined
    }
  }

  const favoriteHandlers =
    isUser && onFavorite
      ? {
          onPointerDown: (event: React.PointerEvent) => {
            startPointRef.current = { x: event.clientX, y: event.clientY }
            setPressing(true)
            clearFavoriteTimer()
            longPressTimerRef.current = window.setTimeout(() => {
              setPressing(false)
              onFavorite()
            }, FAVORITE_LONG_PRESS_MS)
          },
          onPointerMove: (event: React.PointerEvent) => {
            const dx = Math.abs(event.clientX - startPointRef.current.x)
            const dy = Math.abs(event.clientY - startPointRef.current.y)
            if (dx > 10 || dy > 10) {
              clearFavoriteTimer()
              setPressing(false)
            }
          },
          onPointerUp: () => {
            clearFavoriteTimer()
            setPressing(false)
          },
          onPointerCancel: () => {
            clearFavoriteTimer()
            setPressing(false)
          },
          onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
        }
      : undefined

  const bubbleBody = (
    <>
      <p>
        <StreamingText text={content} active={stream} onComplete={onStreamComplete} />
      </p>
      {actions && actions.length > 0 && onAction ? (
        <div className="chat-message__actions">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className="chat-message__action-btn"
              onClick={() => onAction(action.message)}
            >
              {action.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  )

  const bubbleClassName = [
    `chat-message__bubble chat-message__bubble--${side}`,
    pressing ? 'chat-message__bubble--favorite-hold' : '',
  ]
    .filter(Boolean)
    .join(' ')

  if (timeOnly) {
    return (
      <MobileChatMessageGrid side={side} time={time}>
        <div className={bubbleClassName} {...favoriteHandlers}>
          {bubbleBody}
        </div>
      </MobileChatMessageGrid>
    )
  }

  return (
    <div className={`chat-message chat-message--${side}`}>
      <div className="chat-message__row">
        <div
          className={`chat-message__avatar chat-message__avatar--${side}`}
          aria-hidden
        >
          {isUser ? '我' : 'AI'}
        </div>
        <div className="chat-message__body">
          {showName ? (
            <div className="chat-message__meta">
              <span className="chat-message__name">{name}</span>
              {time ? <span className="chat-message__time">{time}</span> : null}
            </div>
          ) : null}
          <div className={bubbleClassName} {...favoriteHandlers}>
            {bubbleBody}
          </div>
        </div>
      </div>
    </div>
  )
}
