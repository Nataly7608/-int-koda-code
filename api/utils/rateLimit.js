// Rate limiting для MVP (ТЗ 8.2, п.6–7; ТЗ 14, п.2).
//
// Правила:
//   - 3 запроса в час с одного IP;
//   - минимальный интервал 20 секунд между запросами с одного IP;
//   - 30 запросов в сутки глобально (экономия квоты GigaChat).
//
// Для MVP используется in-memory хранилище. Внимание: Vercel Functions могут
// работать в нескольких независимых инстансах, поэтому лимит не абсолютный.
// Для коммерческой версии — Upstash Redis / Vercel KV. Это осознанное
// ограничение учебного MVP, зафиксированное в ТЗ.

const PER_IP_LIMIT = 3
const PER_IP_WINDOW_MS = 60 * 60 * 1000 // 1 час
const MIN_INTERVAL_MS = 20 * 1000 // 20 секунд
const GLOBAL_LIMIT = 30
const GLOBAL_WINDOW_MS = 24 * 60 * 60 * 1000 // 24 часа

// ip -> { requests: number[](таймстемпы) }
const ipBuckets = new Map()
// Глобальное окно: массив таймстемпов
let globalRequests = []

// Периодическая очистка, чтобы Map не рос бесконечно в тёплом инстансе.
const prune = (now) => {
  for (const [ip, bucket] of ipBuckets) {
    bucket.requests = bucket.requests.filter((ts) => now - ts < PER_IP_WINDOW_MS)
    if (bucket.requests.length === 0) ipBuckets.delete(ip)
  }
  globalRequests = globalRequests.filter((ts) => now - ts < GLOBAL_WINDOW_MS)
}

/**
 * Проверяет лимит и, если можно, регистрирует запрос.
 * @returns {{allowed: true} | {allowed: false, reason: 'interval'|'ip_limit'|'global_limit', retryAfterSec: number, message: string}}
 */
export const checkRateLimit = (ip) => {
  const now = Date.now()
  prune(now)

  // Глобальный суточный лимит
  if (globalRequests.length >= GLOBAL_LIMIT) {
    const oldest = globalRequests[0]
    const retryAfterSec = Math.max(1, Math.ceil((oldest + GLOBAL_WINDOW_MS - now) / 1000))
    return {
      allowed: false,
      reason: 'global_limit',
      retryAfterSec,
      message: 'Лимит исчерпан. Попробуйте через час',
    }
  }

  const key = ip || 'unknown'
  const bucket = ipBuckets.get(key)

  if (bucket && bucket.requests.length > 0) {
    const last = bucket.requests[bucket.requests.length - 1]
    const sinceLast = now - last
    if (sinceLast < MIN_INTERVAL_MS) {
      return {
        allowed: false,
        reason: 'interval',
        retryAfterSec: Math.ceil((MIN_INTERVAL_MS - sinceLast) / 1000),
        message: 'Слишком часто. Подождите 20 секунд и попробуйте снова',
      }
    }
    if (bucket.requests.length >= PER_IP_LIMIT) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((bucket.requests[0] + PER_IP_WINDOW_MS - now) / 1000),
      )
      return {
        allowed: false,
        reason: 'ip_limit',
        retryAfterSec,
        message: 'Лимит исчерпан. Попробуйте через час',
      }
    }
  }

  // Регистрируем запрос
  if (bucket) {
    bucket.requests.push(now)
  } else {
    ipBuckets.set(key, { requests: [now] })
  }
  globalRequests.push(now)

  return { allowed: true }
}

// Для тестов и локальной отладки.
export const __testing = {
  reset: () => {
    ipBuckets.clear()
    globalRequests = []
  },
  limits: { PER_IP_LIMIT, MIN_INTERVAL_MS, GLOBAL_LIMIT },
}
