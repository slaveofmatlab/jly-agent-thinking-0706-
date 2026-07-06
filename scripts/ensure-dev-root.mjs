import { existsSync } from 'node:fs'
import { spawn } from 'node:child_process'

/** 开发服务器必须在含 src/app 的项目根目录启动 */
if (!existsSync('src/app')) {
  console.error('')
  console.error('[dev] 当前目录不是项目根目录，找不到 src/app。')
  console.error('[dev] 请切换到 jly-agreement 根目录后再执行 npm run dev。')
  console.error('[dev] 不要在 .next/standalone 目录下启动开发服务器。')
  console.error('')
  process.exit(1)
}

const child = spawn('next', ['dev'], {
  stdio: 'inherit',
  shell: true,
})

child.on('exit', (code) => {
  process.exit(code ?? 0)
})
