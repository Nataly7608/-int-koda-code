// Клиент GigaChat Chat Completions (REST).
// Токен получаем из token.js, при 401 — принудительно обновляем и повторяем один раз.
// Используем node:https, чтобы подложить корневой сертификат Минцифры (gigachatCa.js).

import https from 'node:https'
import { getGigaChatToken, invalidateGigaChatToken } from './token.js'
import { RUSSIAN_TRUSTED_ROOT_CA } from './gigachatCa.js'

const API_HOST = 'gigachat.devices.sberbank.ru'
const API_PORT = 443
const API_PATH = '/api/v1/chat/completions'

const MODEL = process.env.GIGACHAT_MODEL || 'GigaChat'
const REQUEST_TIMEOUT_MS = 14 * 1000

const httpsAgent = new https.Agent({
  keepAlive: true,
  ca: [RUSSIAN_TRUSTED_ROOT_CA],
})

const callApi = ({ token, systemPrompt, userMessage, temperature, maxTokens }) =>
  new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      model: MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
      temperature,
      max_tokens: maxTokens,
      stream: false,
      repetition_penalty: 1.0,
    })

    const req = https.request(
      {
        host: API_HOST,
        port: API_PORT,
        path: API_PATH,
        method: 'POST',
        agent: httpsAgent,
        timeout: REQUEST_TIMEOUT_MS,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8')
          let data = null
          try {
            data = JSON.parse(raw)
          } catch {
            data = null
          }
          resolve({ statusCode: res.statusCode, data, raw })
        })
      },
    )

    req.on('timeout', () => {
      req.destroy(Object.assign(new Error('gigachat_timeout'), { status: 504 }))
    })
    req.on('error', (err) => reject(err))

    req.write(payload)
    req.end()
  })

const extractChoice = (data) => {
  const choice = data?.choices?.[0]
  return {
    content: typeof choice?.message?.content === 'string' ? choice.message.content : '',
    finishReason: choice?.finish_reason || null,
  }
}

/**
 * Запрос к GigaChat с автоматической ротацией токена при 401.
 * @param {{systemPrompt: string, userMessage: string, temperature?: number, maxTokens?: number}} params
 * @returns {Promise<string>} сырой текст ответа
 */
export const requestCompletion = async ({
  systemPrompt,
  userMessage,
  temperature = 0.7,
  maxTokens = 2000,
}) => {
  let token = await getGigaChatToken()
  let attempt = await callApi({ token, systemPrompt, userMessage, temperature, maxTokens })

  // Автоматическая ротация при 401 (ТЗ 8.2, п.2)
  if (attempt.statusCode === 401) {
    invalidateGigaChatToken()
    token = await getGigaChatToken({ force: true })
    attempt = await callApi({ token, systemPrompt, userMessage, temperature, maxTokens })
  }

  // Один ретрай при 429 от GigaChat (ТЗ 8.3)
  if (attempt.statusCode === 429) {
    await new Promise((r) => setTimeout(r, 2000))
    attempt = await callApi({ token, systemPrompt, userMessage, temperature, maxTokens })
  }

  if (attempt.statusCode !== 200) {
    throw Object.assign(new Error(`gigachat_${attempt.statusCode}`), {
      status: attempt.statusCode === 429 ? 429 : 502,
      userMessage:
        attempt.statusCode === 429
          ? 'GigaChat перегружен. Попробуйте через минуту.'
          : 'Не получилось обработать текст. Попробуйте ещё раз.',
    })
  }

  let { content, finishReason } = extractChoice(attempt.data)

  // Обрезка по max_tokens: один повтор с увеличенным лимитом.
  // Если текст всё равно обрезан — считаем ответ неполным и сообщаем пользователю.
  if (finishReason === 'length' && maxTokens < 6000) {
    attempt = await callApi({
      token,
      systemPrompt,
      userMessage,
      temperature,
      maxTokens: Math.min(6000, maxTokens * 2),
    })
    if (attempt.statusCode === 200) {
      ;({ content, finishReason } = extractChoice(attempt.data))
    }
  }

  if (!content.trim()) {
    throw Object.assign(new Error('gigachat_empty'), {
      status: 502,
      userMessage: 'GigaChat вернул пустой ответ. Попробуйте ещё раз.',
    })
  }

  if (finishReason === 'length') {
    throw Object.assign(new Error('gigachat_truncated'), {
      status: 422,
      userMessage:
        'Текст получился слишком длинным и обрезался. Сократите исходное описание и попробуйте ещё раз.',
    })
  }

  return content
}
