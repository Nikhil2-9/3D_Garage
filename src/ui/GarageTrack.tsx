import { useLayoutEffect, useState, type FormEvent } from 'react'
import { CARS, type CarSpec } from '../content/cars'
import { enterCar, GARAGE_STOPS, prefersReducedMotion, scrollToStop, store, useStore } from '../store'
import { useScrollStop } from './hooks'

function Specs({ car }: { car: CarSpec }) {
  const items = [
    ['Power', car.specs.power],
    ['0–100 km/h', car.specs.accel],
    ['Top speed', car.specs.top],
  ]
  return (
    <dl className="mt-7 grid grid-cols-3 gap-4 border-t border-line pt-5">
      {items.map(([k, v]) => (
        <div key={k}>
          <dt className="eyebrow">{k}</dt>
          <dd className="mt-1.5 text-lg tabular-nums text-ink md:text-xl">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function BayCard({ car, index, active }: { car: CarSpec; index: number; active: boolean }) {
  return (
    <div className="panel" data-active={active} inert={!active}>
      <div className="flex items-center gap-4 text-brass">
        <span className="font-serif text-2xl">{car.numeral}</span>
        <span className="h-px flex-1 bg-brass/40" />
        <span className="eyebrow text-brass/80">{car.paintName}</span>
      </div>
      <h2 className="mt-4 overflow-hidden pb-1 font-serif text-[56px] leading-[0.95] md:text-[84px]">
        <span className="reveal-name block">{car.name}</span>
      </h2>
      <p className="mt-2 font-serif text-xl italic text-ink-muted md:text-2xl">{car.tagline}</p>
      <Specs car={car} />
      <p className="mt-3 text-[11px] uppercase tracking-[0.16em] text-ink-muted/70">
        {car.specs.layout} · Concept, demo figures
      </p>
      <div className="mt-7 flex items-center gap-5">
        <button className="btn-brass" onClick={() => enterCar(index)}>
          Open the door <span className="arrow" aria-hidden="true">→</span>
        </button>
        <span className="hidden text-[12px] text-ink-muted md:inline">or click the car</span>
      </div>
    </div>
  )
}

function Rail({ stop }: { stop: number | null }) {
  const smooth = !prefersReducedMotion()
  return (
    <nav aria-label="Bays" className="fixed right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-1 md:flex">
      {CARS.map((car, i) => {
        const on = stop === i + 1
        return (
          <button
            key={car.slug}
            onClick={() => scrollToStop(i + 1, smooth)}
            aria-label={`Bay ${car.numeral}, ${car.name}`}
            aria-current={on ? 'true' : undefined}
            className={`pointer-events-auto flex h-9 items-center justify-end gap-3 font-serif text-lg transition-colors duration-[var(--t-base)] ${
              on ? 'text-brass' : 'text-ink-muted/50 hover:text-ink'
            }`}
          >
            <span className={`h-px bg-current transition-[width] duration-[var(--t-slow)] ${on ? 'w-8' : 'w-3'}`} />
            <span className="w-8 text-right">{car.numeral}</span>
          </button>
        )
      })}
    </nav>
  )
}

function Intro({ active }: { active: boolean }) {
  return (
    <div className="intro" data-active={active}>
      <p className="eyebrow line">A private collection · by appointment</p>
      <h1 id="intro-title" className="line mt-5 font-serif text-[52px] leading-[0.98] md:text-[92px]">
        Seven machines.
        <br />
        <em className="text-brass">One quiet room.</em>
      </h1>
      <p className="line scroll-cue mt-7 max-w-md text-[15px] leading-relaxed text-ink-muted">
        Walk the floor, open any door, and sit inside. Scroll to begin.
      </p>
    </div>
  )
}

function ViewingForm() {
  const viewingCar = useStore((s) => s.viewingCar)
  const [sent, setSent] = useState(false)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    setSent(true)
  }
  return (
    <form onSubmit={submit} className="mt-12 grid gap-5 md:grid-cols-2" aria-describedby="demo-note">
      <label className="grid gap-2">
        <span className="eyebrow">Name</span>
        <input className="field" name="name" autoComplete="name" required />
      </label>
      <label className="grid gap-2">
        <span className="eyebrow">Email or phone</span>
        <input className="field" name="contact" autoComplete="email" required />
      </label>
      <label className="grid gap-2 md:col-span-2">
        <span className="eyebrow">The car you'd like to see</span>
        <select
          className="field"
          name="car"
          value={viewingCar}
          onChange={(e) => store.set({ viewingCar: e.target.value })}
        >
          {CARS.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.numeral} · {c.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-5 md:col-span-2">
        <button className="btn-brass" type="submit">
          Request a viewing <span className="arrow" aria-hidden="true">→</span>
        </button>
        <p id="demo-note" className="text-[13px] text-ink-muted" role="status">
          {sent ? 'Thank you. This is a demo, so nothing was sent.' : 'Demo form: nothing is sent anywhere.'}
        </p>
      </div>
    </form>
  )
}

export function GarageTrack() {
  const stop = useScrollStop(GARAGE_STOPS)
  const ready = useStore((s) => s.ready)

  // coming back from a car: land on its bay (or wherever exitCar asked for)
  useLayoutEffect(() => {
    const rb = store.get().restoreBay
    if (rb != null) {
      scrollToStop(rb, false)
      store.set({ restoreBay: null })
    }
  }, [])

  return (
    <div className="track">
      <section data-stop className="h-svh" aria-labelledby="intro-title">
        <Intro active={stop === 0} />
      </section>
      {CARS.map((car, i) => (
        <section key={car.slug} data-stop className="h-svh" aria-label={`${car.numeral}: ${car.name}`}>
          <BayCard car={car} index={i} active={ready && stop === i + 1} />
        </section>
      ))}
      <section data-stop id="viewing" className="flex h-svh items-end px-5 pb-[12vh] md:px-[6vw]">
        <div className="max-w-2xl">
          <p className="eyebrow">Private viewings</p>
          <h2 className="mt-4 font-serif text-[48px] leading-[0.98] md:text-[80px]">
            Come and sit in one.
            <br />
            <em className="text-brass">We'll leave the lights on.</em>
          </h2>
          <p className="mt-6 max-w-md text-[15px] leading-relaxed text-ink-muted">
            Viewings are one party at a time, about an hour, and nothing is for sale on the day.
          </p>
        </div>
      </section>
      <div className="relative bg-bg-deep px-5 pb-16 pt-4 md:px-[6vw]">
        <div className="absolute inset-x-0 -top-40 h-40 bg-gradient-to-b from-transparent to-bg-deep" aria-hidden="true" />
        <div className="relative max-w-3xl">
          <ViewingForm />
        </div>
        <footer className="relative mt-24 flex flex-col gap-3 border-t border-line pt-8 text-[13px] text-ink-muted md:flex-row md:justify-between">
          <p>
            <span className="font-serif text-lg italic text-ink">Vanta</span> is a fictional design concept. The
            cars, names and figures on this page are invented for the demo.
          </p>
          <p>Built with three.js, by code. No 3D models were harmed.</p>
        </footer>
      </div>
      <Rail stop={stop} />
    </div>
  )
}
