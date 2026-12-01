import { CARS } from '../content/cars'

/** Shown when the browser has no WebGL 2: the same collection as plain HTML. */
export function Fallback() {
  return (
    <main className="mx-auto max-w-6xl px-5 pb-20 pt-28 md:px-10">
      <p className="eyebrow">A private collection · by appointment</p>
      <h1 className="mt-4 font-serif text-[52px] leading-[0.98] md:text-[80px]">
        Seven machines. <em className="text-brass">One quiet room.</em>
      </h1>
      <p className="mt-5 max-w-lg text-ink-muted">
        This browser can't show the 3D garage, so here is the collection as a list.
      </p>
      <ul className="mt-14 grid gap-px bg-line md:grid-cols-2">
        {CARS.map((car) => (
          <li key={car.slug} className="flex gap-5 bg-bg-deep p-6">
            <span className="mt-1 h-14 w-14 shrink-0 rounded-full border border-line" style={{ background: car.paint }} />
            <div>
              <p className="eyebrow text-brass">
                {car.numeral} · {car.paintName}
              </p>
              <h2 className="mt-1 font-serif text-4xl">{car.name}</h2>
              <p className="font-serif text-lg italic text-ink-muted">{car.tagline}</p>
              <p className="mt-3 text-sm tabular-nums text-ink-muted">
                {car.specs.layout} · {car.specs.power} · {car.specs.accel} · {car.specs.top} (demo figures)
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-16 text-[13px] text-ink-muted">
        Vanta is a fictional design concept. The cars, names and figures are invented for the demo.
      </p>
    </main>
  )
}
