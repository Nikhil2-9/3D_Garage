import { useSyncExternalStore } from 'react'
import { CARS } from './content/cars'

export type Mode = 'garage' | 'car'

export interface AppState {
  mode: Mode
  carIndex: number
  /** 3D scene built, shaders compiled, first frame drawn */
  ready: boolean
  hovered: number | null
  /** garage bay to scroll back to after leaving a car (null = keep position) */
  restoreBay: number | null
  /** car pre-selected in the viewing form */
  viewingCar: string
}

let state: AppState = {
  mode: 'garage',
  carIndex: 0,
  ready: false,
  hovered: null,
  restoreBay: null,
  viewingCar: CARS[0].slug,
}

const listeners = new Set<() => void>()

export const store = {
  get: () => state,
  set(patch: Partial<AppState>) {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => {
      listeners.delete(l)
    }
  },
}

/** Select a primitive from the store. Selectors must not build new objects. */
export function useStore<T>(select: (s: AppState) => T): T {
  return useSyncExternalStore(store.subscribe, () => select(state))
}

export const GARAGE_STOPS = CARS.length + 1 // intro (0) … bays (1..7) … viewing (8)
export const CAR_STOPS = 4 // door (0) … top view (4)

/** Height of one scroll stop: every `[data-stop]` section is one screen tall. */
export function stopUnit() {
  const el = document.querySelector<HTMLElement>('[data-stop]')
  return el?.offsetHeight || window.innerHeight
}

/** Scroll position in stops, clamped to 0 … `stops`. Content after the last stop scrolls normally. */
export function scrollStops(stops: number) {
  return Math.min(Math.max(window.scrollY / stopUnit(), 0), stops)
}

export function scrollToStop(stop: number, smooth: boolean) {
  window.scrollTo({ top: stop * stopUnit(), behavior: smooth ? 'smooth' : 'auto' })
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---- routing: #/car/<slug> opens a car, no hash is the garage ----

function routeFromHash() {
  const m = location.hash.match(/^#\/car\/([\w-]+)/)
  const idx = m ? CARS.findIndex((c) => c.slug === m[1]) : -1
  return idx
}

let enteredInSession = false
let pendingStop: number | null = null

export function applyRoute() {
  const idx = routeFromHash()
  const s = store.get()
  if (idx >= 0) {
    if (s.mode !== 'car' || s.carIndex !== idx) store.set({ mode: 'car', carIndex: idx, hovered: null })
  } else if (s.mode === 'car') {
    store.set({ mode: 'garage', restoreBay: pendingStop ?? s.carIndex + 1 })
    pendingStop = null
  }
}

export function enterCar(index: number) {
  if (store.get().mode === 'car') return
  enteredInSession = true
  history.pushState({ car: CARS[index].slug }, '', `#/car/${CARS[index].slug}`)
  applyRoute()
}

/** Leave the car. `toStop` picks the garage stop to land on (default: that car's bay). */
export function exitCar(toStop?: number) {
  if (store.get().mode !== 'car') return
  pendingStop = toStop ?? null
  if (enteredInSession && history.state?.car) {
    history.back()
  } else {
    history.replaceState(null, '', location.pathname + location.search)
    applyRoute()
  }
}

export function initRouting() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  window.addEventListener('popstate', applyRoute)
  window.addEventListener('hashchange', applyRoute)
  applyRoute()
  return () => {
    window.removeEventListener('popstate', applyRoute)
    window.removeEventListener('hashchange', applyRoute)
  }
}
