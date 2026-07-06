'use client'

import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { syncPlatformMobileClass } from './hooks/useIsMobile'
import { AppRoutes } from './routes/AppRoutes'

/** SPA 挂载在站点根路径，React Router 不再使用 /workbench 前缀 */
function App() {
  useEffect(() => {
    syncPlatformMobileClass(true)
  }, [])

  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}

export default App
