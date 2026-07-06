import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { bootstrapAuthFromToken } from '@/api/auth'
import { getUrlAccessToken, workbenchPaths } from '../routes/paths'
import { useShortageStore } from '../store/shortageStore'
import { clearAccessToken } from '../utils/authStorage'
import { mapRoleNamesToWorkbenchRole } from '../utils/mapApiRole'

export type AuthBootstrapStatus = 'idle' | 'loading' | 'done' | 'error'

/** 从 URL 读取 token，换取用户信息并按 RoleNames 跳转 */
export function useAuthFromUrl() {
  const location = useLocation()
  const navigate = useNavigate()
  const setRole = useShortageStore((s) => s.setRole)
  const activateWorkbenchHome = useShortageStore((s) => s.activateWorkbenchHome)
  const [status, setStatus] = useState<AuthBootstrapStatus>('idle')

  useEffect(() => {
    const urlToken = getUrlAccessToken(location.search)
    if (!urlToken) {
      setStatus('idle')
      return
    }

    let cancelled = false
    setStatus('loading')

    bootstrapAuthFromToken(urlToken)
      .then(async (user) => {
        if (cancelled) return

        const role = mapRoleNamesToWorkbenchRole(user.RoleNames)
        const nextSearch = stripTokenFromSearch(location.search)

        if (role) {
          setRole(role)
          await activateWorkbenchHome()
          if (cancelled) return
          navigate(
            {
              pathname: workbenchPaths.home(role),
              search: nextSearch,
            },
            { replace: true },
          )
          setStatus('done')
          return
        }

        setStatus('error')
        navigate(
          {
            pathname: workbenchPaths.home('procurement'),
            search: nextSearch,
          },
          { replace: true },
        )
      })
      .catch(() => {
        if (cancelled) return
        clearAccessToken()
        setStatus('error')
        navigate(
          {
            pathname: workbenchPaths.home('procurement'),
            search: stripTokenFromSearch(location.search),
          },
          { replace: true },
        )
      })

    return () => {
      cancelled = true
    }
  }, [location.search, navigate, setRole, activateWorkbenchHome])

  const urlToken = getUrlAccessToken(location.search)
  // 有 token 且尚未完成鉴权时显示加载；避免 StrictMode 二次挂载后因 ref 锁死导致永久 loading
  const isBootstrapping =
    status === 'loading' ||
    (Boolean(urlToken) && status !== 'done' && status !== 'error')

  return {
    status,
    isBootstrapping,
  }
}

/** 从查询串中移除 token，避免留在地址栏 */
function stripTokenFromSearch(search: string): string {
  const params = new URLSearchParams(search)
  params.delete('token')
  params.delete('tokenPlus')
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}
