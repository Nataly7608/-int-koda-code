import { AlertTriangle } from 'lucide-react'

// Блок ошибки: понятное сообщение + кнопка «Попробовать ещё раз».
export default function ErrorMessage({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-md border border-[rgba(220,38,38,0.25)] bg-bad-bg p-6"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle size={20} className="mt-0.5 shrink-0 text-bad" aria-hidden="true" />
        <div>
          <h3 className="font-display text-[16px] font-bold text-bad-text">Не получилось</h3>
          <p className="mt-1 text-[14px] leading-[1.55] text-bad-text">{message}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-4 min-h-[44px] rounded-pill border border-[rgba(23,23,28,0.16)] bg-surface px-5 font-display text-[14px] font-bold tracking-[0.01em] text-ink transition-[background-color] duration-base hover:bg-hover"
            >
              Попробовать ещё раз
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
