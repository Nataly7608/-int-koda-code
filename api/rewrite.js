// POST /api/rewrite — переписывание текста описания.
// Вход: { text, style, platform }
// Выход: { result, length }
// Ошибки: {"error": "..."} + HTTP-код, сообщения на русском.

import { handlePreflight, requirePost, readJsonBody, sendError, sendJson, getClientIp } from './utils/http.js'
import { checkRateLimit } from './utils/rateLimit.js'
import { getSystemPrompt, buildUserMessage, isValidStyle, isValidPlatform, STYLES } from './utils/prompts.js'
import { normalizeAiOutput, validateResultLength, lengthErrorMessage } from './utils/text.js'
import { requestCompletion } from './utils/gigachat.js'

const MIN_LENGTH = 100
const MAX_LENGTH = 5000

// Температура по стилям: деловой — суше, тёплый — живее.
const TEMPERATURE = {
  natural: 0.75,
  simple: 0.6,
  warm: 0.8,
  business: 0.5,
}

const clampTemperature = (style) => TEMPERATURE[style] ?? 0.7

export default async function handler(req, res) {
  const startedAt = Date.now()

  if (handlePreflight(req, res)) return
  if (!requirePost(req, res)) return

  try {
    // 1. Тело запроса (≤10 КБ)
    let body
    try {
      body = await readJsonBody(req)
    } catch (err) {
      if (err.status === 413) {
        sendError(res, 413, 'Запрос слишком большой. Максимум 10 КБ.')
        return
      }
      sendError(res, 400, 'Некорректный запрос.')
      return
    }

    const { text, style, platform } = body || {}

    // 2. Серверная валидация — фронтенду не доверяем (ТЗ 8.2, п.3)
    if (typeof text !== 'string') {
      sendError(res, 400, 'Добавьте текст описания.')
      return
    }
    // Считаем длину по символам (не по байтам), обрезки нет — только блокировка
    const length = text.length
    if (length < MIN_LENGTH) {
      sendError(res, 400, 'Текст слишком короткий. Минимум 100 символов.')
      return
    }
    if (length > MAX_LENGTH) {
      sendError(res, 400, 'Текст слишком длинный. Сократите до 5000 символов.')
      return
    }

    if (!isValidStyle(style)) {
      sendError(res, 400, `Выберите стиль: ${STYLES.join(', ')}.`)
      return
    }

    const normalizedPlatform = platform === undefined ? null : platform
    if (!isValidPlatform(normalizedPlatform)) {
      sendError(res, 400, 'Площадка должна быть wb, ozon или не выбрана.')
      return
    }
    const platformValue = normalizedPlatform === null ? null : normalizedPlatform

    // 3. Rate limit: 3/час на IP, 30/сутки глобально, интервал 20 сек (ТЗ 8.2, п.6–7)
    const limit = checkRateLimit(getClientIp(req))
    if (!limit.allowed) {
      res.setHeader('Retry-After', String(limit.retryAfterSec))
      sendError(res, 429, limit.message, { retryAfter: limit.retryAfterSec, reason: limit.reason })
      return
    }

    // 4. GigaChat: системный промпт + текст как данные в <text>...</text>
    const systemPrompt = getSystemPrompt(style, platformValue, length)
    const userMessage = buildUserMessage(text)

    let rawOutput
    try {
      rawOutput = await requestCompletion({
        systemPrompt,
        userMessage,
        temperature: clampTemperature(style),
        maxTokens: platformValue === 'ozon' ? 3000 : 1500,
      })
    } catch (err) {
      // Логируем только технические метаданные — без текста и ПД (ТЗ 8.2, п.11)
      console.error('[rewrite] ai_error', {
        code: err.message,
        status: err.status || 502,
        durationMs: Date.now() - startedAt,
      })
      if (err.status === 429) {
        sendError(res, 429, err.userMessage || 'Лимит исчерпан. Попробуйте через час')
        return
      }
      if (err.status === 504) {
        sendError(res, 504, 'Превышено время ожидания. Попробуйте ещё раз.')
        return
      }
      sendError(res, err.status || 502, err.userMessage || 'Не получилось обработать текст. Попробуйте ещё раз.')
      return
    }

    // 5. Нормализация: markdown, кавычки, пустые строки (ТЗ 5.4)
    const result = normalizeAiOutput(rawOutput)

    if (!result) {
      console.error('[rewrite] empty_result', { durationMs: Date.now() - startedAt })
      sendError(res, 502, 'GigaChat вернул пустой ответ. Попробуйте ещё раз.')
      return
    }

    // 6. Проверка лимита площадки
    const lengthCheck = validateResultLength(result, platformValue, length)
    if (!lengthCheck.ok) {
      console.info('[rewrite] length_violation', {
        platform: platformValue,
        limit: lengthCheck.limit,
        length: lengthCheck.length,
        durationMs: Date.now() - startedAt,
      })
      sendError(res, 422, lengthErrorMessage(lengthCheck, platformValue), {
        length: lengthCheck.length,
        limit: lengthCheck.limit,
      })
      return
    }

    console.info('[rewrite] ok', {
      style,
      platform: platformValue,
      sourceLength: length,
      resultLength: result.length,
      durationMs: Date.now() - startedAt,
    })

    sendJson(res, 200, { result, length: result.length })
  } catch (err) {
    console.error('[rewrite] unhandled', {
      code: err?.message,
      durationMs: Date.now() - startedAt,
    })
    sendError(res, 500, 'Что-то пошло не так. Попробуйте ещё раз.')
  }
}
