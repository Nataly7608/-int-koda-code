// Валидация формы на клиенте. Сервер проверяет ещё раз — фронтенду не доверяем.

import { MIN_TEXT_LENGTH, MAX_TEXT_LENGTH, STYLES, PHONE_DIGITS } from './constants.js'

export const validateText = (text) => {
  const length = text.length
  if (length === 0) return { valid: false, reason: null }
  if (length < MIN_TEXT_LENGTH) return { valid: false, reason: 'short' }
  if (length > MAX_TEXT_LENGTH) return { valid: false, reason: 'long' }
  return { valid: true, reason: null }
}

export const isValidName = (name) => {
  const trimmed = name.trim()
  return trimmed.length >= 1 && trimmed.length <= 100
}

export const phoneDigits = (phone) => phone.replace(/\D/g, '')

export const isValidPhone = (phone) => {
  const digits = phoneDigits(phone)
  // Принимаем +7/8 и 10 цифр (без кода страны) или 11 цифр (с кодом)
  if (digits.length === PHONE_DIGITS) return true
  if (digits.length === 10) return true
  return false
}

export const isValidStyle = (style) => STYLES.some((s) => s.code === style)

// Общая готовность к отправке
export const canSubmit = ({ text, name, phone, consent }) =>
  validateText(text).valid && isValidName(name) && isValidPhone(phone) && consent === true

// Форматирование телефона в +7 XXX XXX-XX-XX
export const formatPhone = (input) => {
  let digits = phoneDigits(input)
  if (!digits) return ''

  // Нормализуем код страны к 7
  if (digits[0] === '8') digits = '7' + digits.slice(1)
  if (digits[0] !== '7') digits = '7' + digits

  digits = digits.slice(0, PHONE_DIGITS)

  let out = '+7'
  if (digits.length > 1) out += ' ' + digits.slice(1, 4)
  if (digits.length > 4) out += ' ' + digits.slice(4, 7)
  if (digits.length > 7) out += '-' + digits.slice(7, 9)
  if (digits.length > 9) out += '-' + digits.slice(9, 11)
  return out
}
