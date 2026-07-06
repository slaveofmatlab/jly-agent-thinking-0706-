import { Navigate, useParams } from 'react-router-dom'
import { MobileKpiDetailBody } from '../components/workbench/mobile/kpi/MobileKpiDetailBody'
import { isMobileKpiKind, workbenchPaths } from '../routes/paths'
import { useSyncRoleFromRoute } from '../routes/useSyncRoleFromRoute'
import { useWorkbenchNavigation } from '../routes/useWorkbenchNavigation'
import { useShortageStore } from '../store/shortageStore'
import type { MobileKpiKind } from '../types/shortage'

const KPI_TITLES: Record<MobileKpiKind, string> = {
  shortage: '今日缺货品明细',
  submitted: '采购已提交明细',
  logistics: '物流已闭环明细',
}

export function KpiDetailPage() {
  const { kind: kindParam } = useParams()
  const role = useSyncRoleFromRoute()
  const storeRole = useShortageStore((s) => s.role)
  const activeRole = role ?? storeRole
  const { goBack } = useWorkbenchNavigation(activeRole)

  if (!isMobileKpiKind(kindParam)) {
    return <Navigate to={role ? workbenchPaths.home(role) : workbenchPaths.home('procurement')} replace />
  }

  const kind = kindParam

  return (
    <div className="mobile-route-page mobile-kpi-detail-page">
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
        <h1 className="mobile-route-page__title">{KPI_TITLES[kind]}</h1>
      </header>
      <div className="mobile-route-page__body">
        <MobileKpiDetailBody kind={kind} role={activeRole} />
      </div>
    </div>
  )
}
