import { AlertCircle } from 'lucide-react'
import { formatPhone, isValidName, isValidPhone } from '../utils/validation.js'

// Форма контактов: имя, телефон с маской +7, чекбокс согласия (не предустановлен).
export default function LeadForm({ name, phone, consent, onName, onPhone, onConsent, submitted }) {
  const nameError = submitted && !isValidName(name)
  const phoneError = submitted && !isValidPhone(phone)

  return (
    <div className="rounded-md bg-surface p-6 shadow-1">
      <h3 className="mb-4 font-display text-[18px] font-bold">Ваши контакты</h3>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="lead-name" className="mb-2 block text-[14px] text-ink-2">
            Имя
          </label>
          <input
            id="lead-name"
            type="text"
            value={name}
            onChange={(e) => onName(e.target.value)}
            placeholder="Как к вам обращаться"
            autoComplete="given-name"
            aria-invalid={nameError || undefined}
            aria-describedby={nameError ? 'lead-name-error' : undefined}
            className={`h-[52px] w-full rounded-sm border bg-surface px-4 text-[16px] outline-none transition-[border-color,box-shadow] duration-fast placeholder:text-ink-3 focus:border-iris focus:shadow-[var(--ring)] ${
              nameError ? 'border-bad' : 'border-line'
            }`}
          />
          {nameError && (
            <p id="lead-name-error" className="mt-2 flex items-center gap-1 text-[14px] text-bad-text">
              <AlertCircle size={14} aria-hidden="true" /> Укажите имя
            </p>
          )}
        </div>

        <div>
          <label htmlFor="lead-phone" className="mb-2 block text-[14px] text-ink-2">
            Телефон
          </label>
          <input
            id="lead-phone"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => onPhone(formatPhone(e.target.value))}
            placeholder="+7 900 123-45-67"
            autoComplete="tel"
            aria-invalid={phoneError || undefined}
            aria-describedby={phoneError ? 'lead-phone-error' : undefined}
            className={`h-[52px] w-full rounded-sm border bg-surface px-4 text-[16px] outline-none transition-[border-color,box-shadow] duration-fast placeholder:text-ink-3 focus:border-iris focus:shadow-[var(--ring)] ${
              phoneError ? 'border-bad' : 'border-line'
            }`}
          />
          {phoneError && (
            <p id="lead-phone-error" className="mt-2 flex items-center gap-1 text-[14px] text-bad-text">
              <AlertCircle size={14} aria-hidden="true" /> Проверьте номер телефона
            </p>
          )}
        </div>
      </div>

      <label className="mt-4 flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => onConsent(e.target.checked)}
          className="mt-1 h-[20px] w-[20px] shrink-0 accent-[var(--iris)]"
        />
        <span className="text-[14px] leading-[1.5] text-ink-2">
          Согласен(на) на обработку персональных данных ·{' '}
          <a href="/privacy-policy.html" className="text-iris underline" target="_blank" rel="noreferrer">
            Политика обработки ПД
          </a>
        </span>
      </label>
    </div>
  )
}
