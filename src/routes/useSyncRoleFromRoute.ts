import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { useShortageStore } from '../store/shortageStore'
import { isWorkbenchRole } from './paths'

/** 将 URL 中的角色同步到全局 store */
export function useSyncRoleFromRoute() {
  const { role: roleParam } = useParams()
  const setRole = useShortageStore((s) => s.setRole)

  useEffect(() => {
    if (!isWorkbenchRole(roleParam)) return
    if (useShortageStore.getState().role === roleParam) return
    setRole(roleParam)
  }, [roleParam, setRole])

  return isWorkbenchRole(roleParam) ? roleParam : null
}
