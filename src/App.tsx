import { lazy, Suspense, useEffect, useMemo } from 'react'
import { exitCar, initRouting, useStore } from './store'
import { Header } from './ui/Header'
import { Preloader } from './ui/Preloader'
import { GarageTrack } from './ui/GarageTrack'
import { CarTrack } from './ui/CarTrack'
import { Fallback } from './ui/Fallback'

// three.js and the scene load in their own chunk, after the first paint
const Experience = lazy(() => import('./three/Experience'))

function hasWebGL2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

export default function App() {
  const webgl = useMemo(hasWebGL2, [])
  const mode = useStore((s) => s.mode)

  useEffect(() => initRouting(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exitCar()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!webgl) {
    return (
      <>
        <header className="fixed inset-x-0 top-0 z-30 flex h-20 items-center px-5 md:px-10">
          <span className="font-serif text-[30px] italic">Vanta</span>
        </header>
        <Fallback />
      </>
    )
  }

  return (
    <>
      <div className="stage" aria-hidden="true">
        <Suspense fallback={null}>
          <Experience />
        </Suspense>
      </div>
      <div className={`scrim ${mode === 'car' ? 'scrim-car' : 'scrim-garage'}`} aria-hidden="true" />
      <Header />
      <main>{mode === 'garage' ? <GarageTrack /> : <CarTrack />}</main>
      <Preloader />
    </>
  )
}
