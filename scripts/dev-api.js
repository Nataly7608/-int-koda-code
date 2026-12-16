// Локальный dev-сервер API для `npm run dev`.
// Vite проксирует /api → http://localhost:3001 (см. vite.config.js).
// На Vercel этот файл не используется: там api/*.js запускаются как функции.
// Запускать: node scripts/dev-api.js (параллельно с vite — npm run dev запускает оба).

import http from 'node:http'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const PORT = Number(process.env.API_PORT || 3001)

// Роутинг: URL → файл обработчика
const routes = {
  '/api/rewrite': 'api/rewrite.js',
  '/api/lead': 'api/lead.js',
}

// Загрузка переменных окружения из .env без extra-зависимостей
const loadEnv = () => {
  const envPath = path.resolve('.env')
  if (!fs.existsSync(envPath)) return
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (!(key in process.env)) process.env[key] = value
  }
}

// Эмуляция минимального API Vercel (req/res)
const decorateResponse = (res) => {
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (payload) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(payload))
    return res
  }
  res.send = (payload) => {
    if (typeof payload === 'string') {
      res.end(payload)
    } else {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify(payload))
    }
    return res
  }
}

const readBody = (req) =>
  new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    let overflow = false
    req.on('data', (chunk) => {
      if (overflow) return
      size += chunk.length
      if (size > 10 * 1024) {
        overflow = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (overflow) {
        reject(new Error('too_large'))
        return
      }
      resolve(Buffer.concat(chunks).toString('utf8'))
    })
    req.on('error', reject)
  })

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`)
  const file = routes[url.pathname]

  if (!file) {
    res.statusCode = 404
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.end(JSON.stringify({ error: 'Не найдено' }))
    return
  }

  decorateResponse(res)

  // Парсим JSON-тело до вызова обработчика (как Vercel)
  if (req.method === 'POST') {
    try {
      const raw = await readBody(req)
      req.body = raw ? JSON.parse(raw) : {}
    } catch (err) {
      req.body = null
      if (err.message === 'too_large') {
        res.status(413).json({ error: 'Запрос слишком большой. Максимум 10 КБ.' })
        return
      }
      res.status(400).json({ error: 'Некорректный JSON.' })
      return
    }
  }

  try {
    const moduleUrl = pathToFileURL(path.resolve(file)).href
    // Перезагрузка модуля при каждом запросе — чтобы правки подхватывались без рестарта
    const mod = await import(`${moduleUrl}?t=${Date.now()}`)
    await mod.default(req, res)
  } catch (err) {
    console.error('[dev-api]', err?.message)
    if (!res.headersSent) {
      res.status(500).json({ error: 'Внутренняя ошибка сервера.' })
    }
  }
})

loadEnv()
server.listen(PORT, () => {
  console.log(`[dev-api] http://localhost:${PORT} — /api/rewrite, /api/lead`)
})
