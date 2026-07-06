import { useMemo, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { workbenchPaths } from '../routes/paths'
import { useSyncRoleFromRoute } from '../routes/useSyncRoleFromRoute'
import { useWorkbenchNavigation } from '../routes/useWorkbenchNavigation'
import { useShortageStore } from '../store/shortageStore'
import type { RoleTaskItem } from '../types/shortage'
import {
  getMobileTaskListHotels,
  getMobileTaskListItems,
  type MobileTaskListTab,
} from '../utils/mobileAgentSummary'

export function TaskListPage() {
  const role = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const activeRole = role ?? storeRole
  const { goBack } = useWorkbenchNavigation(activeRole)
  const orders = useShortageStore((s) => s.orders)

  const [tab, setTab] = useState<MobileTaskListTab>('pending')
  const [hotel, setHotel] = useState<string | null>(null)
  const [sortAsc, setSortAsc] = useState(true)

  const hotels = useMemo(() => getMobileTaskListHotels(orders, activeRole), [orders, activeRole])
  const items = useMemo(
    () => getMobileTaskListItems(orders, activeRole, tab, hotel, sortAsc),
    [orders, activeRole, tab, hotel, sortAsc]
  )

  if (!role) {
    return <Navigate to={workbenchPaths.home('procurement')} replace />
  }

  const pickTask = (_task: RoleTaskItem) => {
    goBack()
  }

  return (
    <div className="mobile-route-page mobile-task-list-page">
      <header className="mobile-route-page__header">
        <button
          type="button"
          className="mobile-workbench-header__back"
          onClick={goBack}
          aria-label="返回"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M15 6l-6 6 6 6"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        <h1 className="mobile-route-page__title">任务清单</h1>
      </header>

      <div className="mobile-route-page__body mobile-task-list-page__body">
        <div className="mobile-task-list-sheet__tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pending'}
            className={`mobile-task-list-sheet__tab ${tab === 'pending' ? 'mobile-task-list-sheet__tab--active' : ''}`}
            onClick={() => setTab('pending')}
          >
            未完成
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'done'}
            className={`mobile-task-list-sheet__tab ${tab === 'done' ? 'mobile-task-list-sheet__tab--active' : ''}`}
            onClick={() => setTab('done')}
          >
            已完成
          </button>
        </div>

        <div className="mobile-task-list-sheet__filters">
          <label className="mobile-task-list-sheet__filter">
            <span className="sr-only">筛选酒店</span>
            <select
              value={hotel ?? ''}
              onChange={(e) => setHotel(e.target.value || null)}
              className="mobile-task-list-sheet__select"
            >
              <option value="">全部酒店</option>
              {hotels.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="mobile-task-list-sheet__sort"
            onClick={() => setSortAsc((v) => !v)}
          >
            交期 {sortAsc ? '↑' : '↓'}
          </button>
        </div>

        <div className="mobile-task-list-sheet__list">
          {items.length === 0 ? (
            <p className="mobile-task-list-sheet__empty">暂无任务</p>
          ) : (
            <ol className="mobile-home-task-list">
              {items.map((task, index) => (
                <li key={task.id}>
                  <button
                    type="button"
                    className="mobile-home-task-list__item"
                    onClick={() => tab === 'pending' && pickTask(task)}
                    disabled={tab === 'done'}
                  >
                    <span className="mobile-home-task-list__index" aria-hidden>
                      {index + 1}
                    </span>
                    <span className="mobile-home-task-list__body">
                      <span className="mobile-home-task-list__title">{task.title}</span>
                      <span className="mobile-home-task-list__sub">{task.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  )
}
