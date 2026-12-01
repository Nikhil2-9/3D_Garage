import { useEffect, useState } from 'react'
import { scrollStops } from '../store'

/**
 * The scroll stop the page is resting near (within `tolerance`), or null
 * while travelling between stops. Re-renders only when the answer changes.
 */
export function useScrollStop(stops: number, tolerance = 0.36) {
  const read = () => {
    const p = scrollStops(stops)
    const n = Math.round(p)
    return Math.abs(p - n) <= tolerance ? n : null
  }
  const [stop, setStop] = useState<number | null>(0)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      setStop(read())
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops])
  return stop
}
