import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { setUnauthorizedHandler } from '@/api/client'
import { useShortageStore } from '../store/shortageStore'

/** 认证失效时退回进入工作台之前的页面（与选角页「返回」一致） */
export function useAuthExpiredRedirect() {
  const navigate = useNavigate()

  useEffect(() => {
    setUnauthorizedHandler(() => {
      useShortageStore.getState().closeWorkbench()
      navigate(-1)
    })

    return () => setUnauthorizedHandler(null)
  }, [navigate])
}
