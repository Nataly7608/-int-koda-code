import { PLATFORMS } from '../utils/constants.js'

// Выбор площадки: сегмент. Подсказка о лимите под переключателем.
export default function PlatformSelector({ value, onChange }) {
  const activeHint = PLATFORMS.find((p) => p.code === value)?.hint

  return (
    <div>
      <h2 className="mb-4 font-display text-[18px] font-bold">Площадка</h2>
      <div role="radiogroup" aria-label="Площадка" className="flex flex-wrap gap-3">
        {PLATFORMS.map((platform) => {
          const active = value === platform.code
          return (
            <button
              key={String(platform.code)}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(platform.code)}
              className={`min-h-[44px] rounded-sm px-5 font-display text-[14px] font-bold tracking-[0.01em] transition-[background-color,border-color] duration-fast ${
                active
                  ? 'border-2 border-iris bg-iris-soft text-iris'
                  : 'border border-line bg-surface text-ink hover:border-iris-line'
              }`}
            >
              {platform.title}
            </button>
          )
        })}
      </div>
      {activeHint && <p className="mt-3 text-[13px] text-ink-3">{activeHint}</p>}
    </div>
  )
}
