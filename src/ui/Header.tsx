import { CARS } from '../content/cars'
import { exitCar, GARAGE_STOPS, prefersReducedMotion, scrollToStop, useStore } from '../store'
import { useScrollStop } from './hooks'

export function Header() {
  const mode = useStore((s) => s.mode)
  const carIndex = useStore((s) => s.carIndex)
  const stop = useScrollStop(GARAGE_STOPS)
  const bay = mode === 'garage' && stop != null && stop >= 1 && stop <= CARS.length ? stop - 1 : null

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex h-20 items-center justify-between px-5 md:px-10">
      <a
        href="./"
        className="pointer-events-auto font-serif text-[30px] italic leading-none text-ink"
        onClick={(e) => {
          e.preventDefault()
          if (mode === 'car') exitCar(0)
          else scrollToStop(0, !prefersReducedMotion())
        }}
      >
        Vanta
      </a>
      {mode === 'garage' ? (
        <nav aria-label="Primary" className="pointer-events-auto flex items-center gap-7">
          <span className="eyebrow hidden tabular-nums sm:inline" aria-live="polite">
            {bay != null ? `${CARS[bay].numeral} / ${CARS[CARS.length - 1].numeral}` : 'The collection'}
          </span>
          <button className="btn-quiet" onClick={() => scrollToStop(GARAGE_STOPS, !prefersReducedMotion())}>
            Private viewing
          </button>
        </nav>
      ) : (
        <div className="pointer-events-auto flex items-center gap-6">
          <span className="eyebrow hidden sm:inline">
            {CARS[carIndex].numeral} · {CARS[carIndex].name}
          </span>
          <button className="btn-quiet" onClick={() => exitCar()}>
            <span aria-hidden="true">← </span>Back to the garage
          </button>
        </div>
      )}
    </header>
  )
}
