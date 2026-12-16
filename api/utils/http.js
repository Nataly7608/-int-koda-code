// Общие HTTP-утилиты для Vercel Functions: CORS, чтение тела запроса,
// JSON-ответы, определение IP клиента.
// Персональные данные и текст пользователя сюда не логируются.

const MAX_BODY_BYTES = 10 * 1024 // 10 КБ — ограничение из ТЗ 8.2 (п.8)

// Разрешённые источники. На проде домен задаётся в vercel.json и APP_ORIGIN.
const allowedOrigins = () => {
  const list = []
  if (process.env.APP_ORIGIN) list.push(process.env.APP_ORIGIN)
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    list.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  }
  if (process.env.VERCEL_URL) list.push(`https://${process.env.VERCEL_URL}`)
  // Локальная разработка
  list.push('http://localhost:5173', 'http://127.0.0.1:5173')
  return list
}

export const applyCors = (req, res) => {
  const origin = req.headers?.origin
  if (origin && allowedOrigins().includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin)
    res.setHeader('Vary', 'Origin')
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    res.setHeader('Access-Control-Max-Age', '600')
  }
  res.setHeader('Cache-Control', 'no-store')
}

// Для OPTIONS-запроса (preflight). Возвращает true, если это он.
export const handlePreflight = (req, res) => {
  applyCors(req, res)
  if (req.method === 'OPTIONS') {
    res.status(204).end()
    return true
  }
  return false
}

export const sendJson = (res, status, payload) => {
  res.status(status)
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.send(typeof payload === 'string' ? payload : JSON.stringify(payload))
}

// Ошибка пользователю: единый формат {"error": "..."}
export const sendError = (res, status, error, extra = {}) => {
  sendJson(res, status, { error, ...extra })
}

// IP клиента. Для rate limit. За x-forwarded-for можно подделать,
// но для MVP (без авторизации) это принятый риск — ТЗ 14, п.2.
export const getClientIp = (req) => {
  const fwd = req.headers?.['x-forwarded-for']
  if (typeof fwd === 'string' && fwd.length) {
    return fwd.split(',')[0].trim()
  }
  return req.headers?.['x-real-ip'] || req.socket?.remoteAddress || 'unknown'
}

// Чтение JSON-тела с ограничением размера.
// На Vercel тело уже распарсено в req.body — тогда возвращаем его как есть.
export const readJsonBody = async (req) => {
  if (req.body && typeof req.body === 'object') return req.body

  const declared = Number(req.headers?.['content-length'] || 0)
  if (declared > MAX_BODY_BYTES) {
    throw Object.assign(new Error('payload_too_large'), { status: 413 })
  }

  const chunks = []
  let size = 0
  let overflow = false

  // Тело дочитываем до конца, но не копим — иначе соединение обрывается
  // и клиент не получает ответ 413.
  await new Promise((resolve, reject) => {
    req.on('data', (chunk) => {
      if (overflow) return
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        overflow = true
        chunks.length = 0
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (overflow) {
        reject(Object.assign(new Error('payload_too_large'), { status: 413 }))
        return
      }
      resolve()
    })
    req.on('error', reject)
  })

  const raw = Buffer.concat(chunks).toString('utf8')
  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    throw Object.assign(new Error('invalid_json'), { status: 400 })
  }
}

// Только POST
export const requirePost = (req, res) => {
  if (req.method !== 'POST') {
    sendError(res, 405, 'Метод не поддерживается. Используйте POST.')
    return false
  }
  return true
}
