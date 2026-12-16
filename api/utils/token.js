// OAuth2 client_credentials для GigaChat API (ТЗ 8.2, п.2 и риск №1).
// Токен живёт 30 минут. Кэшируем в памяти процесса и обновляем:
//   - заранее, за 60 секунд до истечения;
//   - принудительно по запросу (force), если API вернул 401.
// Модуль не импортирует Vercel SDK — это чистая утилита.

import https from 'node:https'
import { randomUUID } from 'node:crypto'
import { RUSSIAN_TRUSTED_ROOT_CA } from './gigachatCa.js'

const OAUTH_HOST = 'ngw.devices.sberbank.ru'
const OAUTH_PORT = 9443
const OAUTH_PATH = '/api/v2/oauth'

const DEFAULT_SCOPE = process.env.GIGACHAT_SCOPE || 'GIGACHAT_API_PERS'
const EXPIRY_SAFETY_MS = 60 * 1000
const REQUEST_TIMEOUT_MS = 12 * 1000

// Кэш токена в памяти. В serverless живёт в пределах тёплого инстанса.
let cache = { token: null, expiresAt: 0 }
// Дедупликация параллельных запросов токена: одна сетевая попытка вместо N.
let inFlight = null

const httpsAgent = new https.Agent({
  keepAlive: true,
  ca: [RUSSIAN_TRUSTED_ROOT_CA],
})

const requestToken = () =>
  new Promise((resolve, reject) => {
    const clientId = process.env.GIGACHAT_CLIENT_ID
    const clientSecret = process.env.GIGACHAT_CLIENT_SECRET

    if (!clientId || !clientSecret) {
      reject(
        Object.assign(new Error('gigachat_credentials_missing'), {
          status: 500,
          userMessage: 'Сервис временно недоступен. Попробуйте позже.',
        }),
      )
      return
    }

    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
    const body = `scope=${encodeURIComponent(DEFAULT_SCOPE)}`

    const req = https.request(
      {
        host: OAUTH_HOST,
        port: OAUTH_PORT,
        path: OAUTH_PATH,
        method: 'POST',
        agent: httpsAgent,
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          RqUID: randomUUID(),
          Authorization: `Basic ${credentials}`,
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8')
          if (res.statusCode !== 200) {
            reject(
              Object.assign(new Error(`gigachat_oauth_${res.statusCode}`), {
                status: 502,
                userMessage: 'Не получилось подключиться к GigaChat. Попробуйте ещё раз.',
              }),
            )
            return
          }
          try {
            const data = JSON.parse(raw)
            if (!data.access_token) throw new Error('no_access_token')
            // expires_at приходит в миллисекундах Unix. Если нет — считаем 30 минут.
            const expiresAt =
              typeof data.expires_at === 'number' && data.expires_at > Date.now()
                ? data.expires_at
                : Date.now() + 29 * 60 * 1000
            resolve({ token: data.access_token, expiresAt })
          } catch {
            reject(
              Object.assign(new Error('gigachat_oauth_parse'), {
                status: 502,
                userMessage: 'Не получилось подключиться к GigaChat. Попробуйте ещё раз.',
              }),
            )
          }
        })
      },
    )

    req.on('timeout', () => {
      req.destroy(Object.assign(new Error('gigachat_oauth_timeout'), { status: 504 }))
    })
    req.on('error', (err) => {
      reject(
        Object.assign(err, {
          status: err.status || 502,
          userMessage:
            err.userMessage || 'Не получилось подключиться к GigaChat. Попробуйте ещё раз.',
        }),
      )
    })

    req.write(body)
    req.end()
  })

/**
 * Возвращает действующий access_token.
 * @param {{ force?: boolean }} options force — принудительно обновить (после 401).
 */
export const getGigaChatToken = async ({ force = false } = {}) => {
  const now = Date.now()

  if (!force && cache.token && now < cache.expiresAt - EXPIRY_SAFETY_MS) {
    return cache.token
  }

  if (!inFlight) {
    inFlight = requestToken()
      .then(({ token, expiresAt }) => {
        cache = { token, expiresAt }
        return token
      })
      .finally(() => {
        inFlight = null
      })
  }

  return inFlight
}

// Сброс кэша (для 401 и для тестов).
export const invalidateGigaChatToken = () => {
  cache = { token: null, expiresAt: 0 }
}

export const __testing = {
  getCache: () => ({ ...cache }),
  setCache: (token, expiresAt) => {
    cache = { token, expiresAt }
  },
}
