// Оркестратор dev-окружения: поднимает API (порт 3001) и Vite (5173) одной командой.
// Кроссплатформенно, без дополнительных зависимостей (concurrently не нужен).
// Ctrl+C останавливает оба процесса.

import { spawn } from 'node:child_process'

const isWindows = process.platform === 'win32'
const npmCmd = isWindows ? 'npm.cmd' : 'npm'

const children = []

const run = (args) => {
  const child = spawn(npmCmd, args, {
    stdio: 'inherit',
    shell: isWindows,
  })
  children.push(child)
  child.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      shutdown(code)
    }
  })
  return child
}

const shutdown = (code = 0) => {
  for (const child of children) {
    if (!child.killed) {
      child.kill()
    }
  }
  process.exit(code)
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

run(['run', 'dev:api'])
run(['run', 'dev:web'])
