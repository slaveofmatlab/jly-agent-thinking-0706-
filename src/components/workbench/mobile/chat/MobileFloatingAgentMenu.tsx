import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useSyncRoleFromRoute } from '../../../../routes/useSyncRoleFromRoute'
import { useShortageStore } from '../../../../store/shortageStore'
import { MobileAgentMenuPopover } from './MobileAgentMenuSheet'

const DRAG_THRESHOLD_PX = 6
const FAB_SIZE_PX = 52
/** 对话框 + 快捷语区域高度（不含 safe-area，与 mobile.css 中 calc 一致） */
const SALES_OPS_FOOTER_ABOVE_MENU_PX = 108
const PROCUREMENT_DEFAULT_BOTTOM_PX = 64
const SALES_OPS_MIN_BOTTOM_PX = 96
const PROCUREMENT_MIN_BOTTOM_PX = 52

type MobileFloatingAgentMenuProps = {
  menuOpen: boolean
  onToggleMenu: () => void
  onCloseMenu: () => void
}

/** 悬浮可拖动的功能菜单按钮，展开时在按钮上方显示菜单列表 */
export function MobileFloatingAgentMenu({
  menuOpen,
  onToggleMenu,
  onCloseMenu,
}: MobileFloatingAgentMenuProps) {
  const routeRole = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const role = routeRole ?? storeRole
  const isProcurement = role === 'procurement'
  const isSalesOrOps = role === 'sales' || role === 'ops'
  const defaultBottom = isProcurement
    ? PROCUREMENT_DEFAULT_BOTTOM_PX
    : isSalesOrOps
      ? SALES_OPS_FOOTER_ABOVE_MENU_PX
      : 112
  const minBottom = isProcurement
    ? PROCUREMENT_MIN_BOTTOM_PX
    : isSalesOrOps
      ? SALES_OPS_MIN_BOTTOM_PX
      : 88
  const roleClass = isProcurement
    ? ' mobile-floating-menu--procurement'
    : isSalesOrOps
      ? ' mobile-floating-menu--sales-ops'
      : ''
  const menuRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startY: 0,
    originLeft: 0,
    originBottom: 0,
    moved: false,
  })
  const [position, setPosition] = useState<{ left: number; bottom: number } | null>(null)

  const clampPosition = useCallback((left: number, bottom: number) => {
    const host = menuRef.current?.offsetParent
    const hostWidth = host instanceof HTMLElement ? host.clientWidth : window.innerWidth
    const hostHeight = host instanceof HTMLElement ? host.clientHeight : window.innerHeight
    const maxLeft = Math.max(8, hostWidth - FAB_SIZE_PX - 8)
    const maxBottom = Math.max(minBottom, hostHeight - FAB_SIZE_PX - 8)
    return {
      left: Math.min(Math.max(8, left), maxLeft),
      bottom: Math.min(Math.max(minBottom, bottom), maxBottom),
    }
  }, [minBottom])

  useEffect(() => {
    if (!menuOpen) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (menuRef.current?.contains(target)) return
      onCloseMenu()
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [menuOpen, onCloseMenu])

  const onFabPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const host = menuRef.current
    if (!host) return
    const rect = host.getBoundingClientRect()
    const hostEl = host.offsetParent
    const hostRect = hostEl instanceof HTMLElement ? hostEl.getBoundingClientRect() : null
    const currentLeft = position?.left ?? rect.left - (hostRect?.left ?? 0)
    const currentBottom = position?.bottom ?? (hostRect ? hostRect.bottom - rect.bottom : defaultBottom)

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originLeft: currentLeft,
      originBottom: currentBottom,
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onFabPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (drag.pointerId !== event.pointerId) return
    const dx = event.clientX - drag.startX
    const dy = event.clientY - drag.startY
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    drag.moved = true
    if (menuOpen) onCloseMenu()
    setPosition(clampPosition(drag.originLeft + dx, drag.originBottom - dy))
  }

  const finishFabPointer = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (drag.pointerId !== event.pointerId) return
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    if (!drag.moved) onToggleMenu()
    drag.pointerId = -1
    drag.moved = false
  }

  return (
    <div
      ref={menuRef}
      className={`mobile-floating-menu${roleClass}`}
      style={
        position
          ? { left: position.left, bottom: position.bottom, right: 'auto' }
          : undefined
      }
    >
      {menuOpen ? (
        <div className="mobile-floating-menu__popover">
          <MobileAgentMenuPopover onClose={onCloseMenu} />
        </div>
      ) : null}
      <button
        type="button"
        className={`mobile-floating-menu__fab${menuOpen ? ' mobile-floating-menu__fab--active' : ''}`}
        aria-expanded={menuOpen}
        aria-haspopup="menu"
        aria-label="菜单"
        onPointerDown={onFabPointerDown}
        onPointerMove={onFabPointerMove}
        onPointerUp={finishFabPointer}
        onPointerCancel={finishFabPointer}
      >
        菜单
      </button>
    </div>
  )
}
