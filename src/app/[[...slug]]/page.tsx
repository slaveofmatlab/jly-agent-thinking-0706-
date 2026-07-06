'use client'

import dynamic from 'next/dynamic'

/** BrowserRouter 依赖 document，需在客户端挂载后再渲染 */
const App = dynamic(() => import('@/App'), { ssr: false })

export default function SpaPage() {
  return <App />
}
