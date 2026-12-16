import { MAX_TEXT_LENGTH } from '../utils/constants.js'

// Универсальная панель текста: textarea + счётчик символов.
// Используется и для исходника, и для результата.
export default function TextPanel({
  id,
  label,
  value,
  onChange,
  placeholder,
  counterLabel,
  readOnly = false,
  maxLength,
  hint,
  className = '',
}) {
  const length = value.length
  const tooLong = maxLength != null && length > maxLength
  const tooShort = hint === 'short'

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-2 block text-[14px] text-ink-2">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        readOnly={readOnly}
        aria-describedby={`${id}-counter`}
        className={`min-h-[200px] w-full resize-y rounded-md border bg-surface p-4 text-[16px] leading-[1.65] outline-none transition-[border-color,box-shadow] duration-fast placeholder:text-ink-3 focus:border-iris focus:shadow-[var(--ring)] md:min-h-[260px] ${
          tooLong ? 'border-bad' : 'border-line'
        }`}
      />
      <div className="mt-2 flex items-center justify-between">
        <span
          id={`${id}-counter`}
          aria-live="polite"
          className={`text-[13px] ${tooLong ? 'font-medium text-bad-text' : 'text-ink-3'}`}
        >
          {tooLong
            ? `Текст слишком длинный. Сократите до ${MAX_TEXT_LENGTH} символов.`
            : tooShort
              ? 'Текст слишком короткий. Минимум 100 символов.'
              : `${counterLabel}: ${length}${maxLength ? ` / ${maxLength}` : ''}`}
        </span>
      </div>
    </div>
  )
}
