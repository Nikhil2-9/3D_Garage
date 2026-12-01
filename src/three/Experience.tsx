import { useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { CARS } from '../content/cars'
import { Car } from './car/Car'
import { Garage } from './Garage'
import { CameraRig } from './CameraRig'
import { CAR_YAW, carPosition, getBuild } from './layout'
import { store } from '../store'

/** Warm studio lighting. The environment map is rendered once (frames=1) and gives the paint its reflections. */
function Lighting() {
  return (
    <>
      <ambientLight intensity={0.16} color="#ffe8cf" />
      <hemisphereLight args={['#ffe2bf', '#140f0b', 0.42]} />
      <directionalLight position={[6, 9, 7]} intensity={1.05} color="#ffe4c2" />
      <Environment resolution={256} frames={1}>
        {[-1, 0, 1].map((k) => (
          <Lightformer
            key={k}
            form="rect"
            intensity={2.4}
            color="#ffe2c0"
            position={[0, 6, k * 2.6]}
            rotation-x={Math.PI / 2}
            scale={[18, 0.55, 1]}
          />
        ))}
        <Lightformer form="rect" intensity={1.1} color="#ffd8ae" position={[0, 2.4, 10]} scale={[16, 3, 1]} />
        <Lightformer form="rect" intensity={1.7} color="#ffcf96" position={[-10, 2, 0]} scale={[10, 1.2, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#c9a45c" position={[10, 1.2, -2]} scale={[8, 0.6, 1]} />
        <Lightformer form="ring" intensity={1.3} color="#fff0dc" position={[3, 4, -9]} scale={2.6} />
      </Environment>
    </>
  )
}

/**
 * A warm light that fades up inside whichever car is open. It is always in
 * the scene (intensity 0 when idle) so the light count never changes and no
 * shader has to recompile when a door opens.
 */
function CabinLight() {
  const light = useRef<THREE.PointLight>(null)
  const invalidate = useThree((s) => s.invalidate)
  const world = useRef(new THREE.Vector3())
  useFrame((_, dt) => {
    const l = light.current
    if (!l) return
    const s = store.get()
    const on = s.mode === 'car'
    if (on) {
      const c = getBuild(s.carIndex).cabin
      world.current
        .set(c.seatX + 0.25, c.roofY - 0.1, 0)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), CAR_YAW)
        .add(carPosition(s.carIndex))
      l.position.copy(world.current)
    }
    const target = on ? 2.6 : 0
    if (Math.abs(l.intensity - target) < 0.01) return
    l.intensity += (target - l.intensity) * (1 - Math.exp(-3 * Math.min(dt, 0.05)))
    invalidate()
  })
  // short range: lights the cabin, fades out before it reaches the floor (there are no shadows)
  return <pointLight ref={light} intensity={0} distance={1.15} decay={1.2} color="#ffd9a8" />
}

/** Compile every shader up front, then tell the UI the scene is ready. */
function Ready() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    let cancelled = false
    const done = () => {
      if (cancelled) return
      invalidate()
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!cancelled) store.set({ ready: true })
        }),
      )
    }
    gl.compileAsync(scene, camera).then(done, done)
    return () => {
      cancelled = true
    }
  }, [gl, scene, camera, invalidate])
  return null
}

/**
 * Lowers the render resolution when frames run slow. Frames are only drawn
 * while something moves, so only back-to-back frames are measured.
 */
function AdaptiveResolution({ dpr, onChange }: { dpr: number; onChange: (d: number) => void }) {
  const last = useRef(0)
  const samples = useRef<number[]>([])
  useFrame(() => {
    const now = performance.now()
    const d = now - last.current
    last.current = now
    if (d > 150 || dpr <= 0.75) return
    samples.current.push(d)
    if (samples.current.length < 50) return
    const sorted = [...samples.current].sort((a, b) => a - b)
    samples.current = []
    const median = sorted[Math.floor(sorted.length / 2)]
    if (median > 30) onChange(Math.max(0.75, Math.round((dpr - 0.25) * 100) / 100))
  })
  return null
}

export default function Experience() {
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5))
  return (
    <Canvas
      dpr={dpr}
      frameloop="demand"
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      camera={{ fov: 36, near: 0.05, far: 90, position: [-12.8, 1.6, 2.4] }}
      style={{ touchAction: 'pan-y' }}
    >
      <color attach="background" args={['#0f0c0a']} />
      <fog attach="fog" args={['#0f0c0a', 20, 56]} />
      <Lighting />
      <CabinLight />
      <Garage />
      {CARS.map((c, i) => (
        <Car key={c.slug} index={i} />
      ))}
      <CameraRig />
      <Ready />
      <AdaptiveResolution dpr={dpr} onChange={setDpr} />
    </Canvas>
  )
}
