import { useLayoutEffect } from 'react'
import { CARS } from '../content/cars'
import { CAR_STOPS, exitCar, GARAGE_STOPS, prefersReducedMotion, scrollToStop, store, useStore } from '../store'
import { useScrollStop } from './hooks'

interface Stop {
  eyebrow: string
  title: string
  body: string
}

export function CarTrack() {
  const index = useStore((s) => s.carIndex)
  const car = CARS[index]
  const stop = useScrollStop(CAR_STOPS)

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [index])

  const stops: Stop[] = [
    {
      eyebrow: `${car.numeral} · ${car.paintName}`,
      title: 'Doors up.',
      body: 'Both doors lift on a single hinge at the front of the frame. Scroll to step inside.',
    },
    {
      eyebrow: 'The cabin',
      title: 'Step in.',
      body: `${car.interiorName} on every surface you touch, and nothing on the ones you don't.`,
    },
    {
      eyebrow: 'The cockpit',
      title: 'One dial, one wheel.',
      body: 'A single round gauge and a short screen. The rest of the dash stays dark until you ask for it.',
    },
    {
      eyebrow: 'The details',
      title: 'Brass where it counts.',
      body: 'Toggles for the things you use every drive. Everything else lives one layer down.',
    },
  ]

  return (
    <div className="track">
      {stops.map((s, k) => (
        <section key={k} data-stop className="h-svh" aria-label={s.title}>
          <div className="panel panel-low" data-active={stop === k} inert={stop !== k}>
            <p className="eyebrow text-brass/90">{s.eyebrow}</p>
            {k === 0 ? (
              <h1 className="mt-3 font-serif text-[56px] leading-[0.95] md:text-[76px]">{car.name}</h1>
            ) : null}
            <h2 className={`font-serif leading-tight ${k === 0 ? 'mt-1 text-2xl italic text-ink-muted' : 'mt-3 text-4xl md:text-5xl'}`}>
              {s.title}
            </h2>
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-muted">{s.body}</p>
            {k === 0 && <p className="scroll-cue eyebrow mt-6">Scroll</p>}
          </div>
        </section>
      ))}
      <section data-stop className="h-svh" aria-label={`${car.name} in numbers`}>
        <div className="panel panel-low" data-active={stop === CAR_STOPS} inert={stop !== CAR_STOPS}>
          <p className="eyebrow text-brass/90">
            {car.numeral} · {car.specs.layout}
          </p>
          <h2 className="mt-3 font-serif text-5xl leading-[0.95] md:text-6xl">
            {car.name}, <em className="text-brass">in numbers.</em>
          </h2>
          <dl className="mt-6 grid grid-cols-2 gap-x-8 gap-y-4 border-t border-line pt-5">
            {[
              ['Power', car.specs.power],
              ['0–100 km/h', car.specs.accel],
              ['Top speed', car.specs.top],
              ['Paint', car.paintName],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="eyebrow">{k}</dt>
                <dd className="mt-1 text-lg tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[11px] uppercase tracking-[0.16em] text-ink-muted/70">Concept, demo figures</p>
          <div className="mt-7 flex flex-wrap items-center gap-5">
            <button
              className="btn-brass"
              onClick={() => {
                store.set({ viewingCar: car.slug })
                exitCar(GARAGE_STOPS)
              }}
            >
              Request a viewing <span className="arrow" aria-hidden="true">→</span>
            </button>
            <button className="btn-quiet" onClick={() => exitCar()}>
              Back to the garage
            </button>
          </div>
        </div>
      </section>
      <nav aria-label="Inside the car" className="fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-3 md:flex">
        {Array.from({ length: CAR_STOPS + 1 }, (_, k) => (
          <button
            key={k}
            aria-label={`Stop ${k + 1} of ${CAR_STOPS + 1}`}
            aria-current={stop === k ? 'true' : undefined}
            onClick={() => scrollToStop(k, !prefersReducedMotion())}
            className="pointer-events-auto grid h-5 w-5 place-items-center"
          >
            <span
              className={`block h-1.5 w-1.5 rounded-full transition-colors duration-[var(--t-base)] ${
                stop === k ? 'bg-brass' : 'bg-ink-muted/40'
              }`}
            />
          </button>
        ))}
      </nav>
    </div>
  )
}
