import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion, useStore } from '../store'

/**
 * Covers the real wait: the 3D chunk downloading, the scene being built and
 * its shaders compiling. The count eases toward 88 until the scene reports
 * ready, then finishes.
 */
export function Preloader() {
  const ready = useStore((s) => s.ready)
  const [count, setCount] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const [gone, setGone] = useState(false)
  const readyRef = useRef(ready)
  readyRef.current = ready

  useEffect(() => {
    const reduce = prefersReducedMotion()
    const start = performance.now()
    let value = 0
    let last = start
    let raf = 0
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const done = readyRef.current && now - start > 900
      const target = done ? 100 : 88
      value += (target - value) * (1 - Math.exp(-dt * (done ? 7 : 1.1)))
      if (reduce && done) value = 100
      setCount(value)
      if (done && value > 99.5) {
        setCount(100)
        setLeaving(true)
        window.setTimeout(() => setGone(true), 760)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('is-ready', leaving)
  }, [leaving])

  if (gone) return null
  const shown = Math.round(count)
  return (
    <div className="preloader" data-leaving={leaving} role="status" aria-live="polite">
      <div className="flex w-[min(320px,70vw)] flex-col items-center">
        <span className="font-serif text-5xl italic text-ink">Vanta</span>
        <span className="eyebrow mt-3">Private collection</span>
        <div className="mt-12 flex w-full items-end justify-between">
          <span className="eyebrow">Opening the garage</span>
          <span className="font-serif text-3xl tabular-nums text-brass" aria-hidden="true">
            {String(shown).padStart(3, '0')}
          </span>
        </div>
        <div className="mt-3 h-px w-full bg-line">
          <div className="h-px origin-left bg-brass" style={{ transform: `scaleX(${count / 100})` }} />
        </div>
        <span className="sr-only">{ready ? 'Garage ready' : 'Loading the garage'}</span>
      </div>
    </div>
  )
}
