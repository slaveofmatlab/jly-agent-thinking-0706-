import type { WorkbenchSplashPhase } from '../../../../hooks/useWorkbenchSplash'

type WorkbenchSplashProps = {
  phase: Exclude<WorkbenchSplashPhase, 'hidden'>
}

/** 进入对话体前的品牌过场动画 */
export function WorkbenchSplash({ phase }: WorkbenchSplashProps) {
  return (
    <div
      className={`workbench-splash${
        phase === 'exiting' ? ' workbench-splash--exiting' : ''
      }`}
      role="status"
      aria-busy={phase === 'visible'}
      aria-label="正在进入智能履约助手"
    >
      <div className="workbench-splash__backdrop" aria-hidden />
      <div className="workbench-splash__content">
        <div className="workbench-splash__logo" aria-hidden>
          <span className="workbench-splash__logo-ring workbench-splash__logo-ring--outer" />
          <span className="workbench-splash__logo-ring workbench-splash__logo-ring--inner" />
          <span className="workbench-splash__logo-core">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden>
              <path
                d="M6 18c2.2-6.4 7.2-10 14-10 2.2 0 4.2.4 6 1.2-2.4 1.2-5.2 1.8-8 1.8-4.2 0-8-1.6-10.4-4.2C7.2 8.2 9.8 6.8 12.8 6.8c2.4 0 4.6.8 6.2 2.2"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
        </div>
        <h2 className="workbench-splash__title">智能履约助手</h2>
        <p className="workbench-splash__subtitle">正在为您准备工作台…</p>
        <div className="workbench-splash__progress" aria-hidden>
          <span className="workbench-splash__progress-bar" />
        </div>
      </div>
    </div>
  )
}
