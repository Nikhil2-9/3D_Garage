import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CARS } from '../content/cars'
import { CAR_YAW, CEIL_Y, FRONT_Z, HALL_END, SHUTTER_X, WALL_Z, carPosition, getBuild } from './layout'
import { prefersReducedMotion, scrollStops, GARAGE_STOPS, store } from '../store'

const BRASS = '#c9a45c'
const WARM = '#ffd9a6'

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  draw(ctx)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return { tex, canvas, ctx }
}

function radial(stops: [number, string][], size = 256) {
  return canvasTexture(size, size, (ctx) => {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    stops.forEach(([o, c]) => g.addColorStop(o, c))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }).tex
}

function floorTexture() {
  const { tex } = canvasTexture(1024, 1024, (ctx) => {
    ctx.fillStyle = '#1a1511'
    ctx.fillRect(0, 0, 1024, 1024)
    // faint stone grain
    for (let k = 0; k < 9000; k++) {
      const a = Math.random() * 0.035
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,236,210,${a})` : `rgba(0,0,0,${a * 1.4})`
      const r = 0.6 + Math.random() * 2.4
      ctx.beginPath()
      ctx.arc(Math.random() * 1024, Math.random() * 1024, r, 0, Math.PI * 2)
      ctx.fill()
    }
    // tile seams, 2 × 2 m tiles at 4 tiles per texture
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'
    ctx.lineWidth = 3
    for (let k = 0; k <= 4; k++) {
      ctx.beginPath()
      ctx.moveTo(k * 256, 0)
      ctx.lineTo(k * 256, 1024)
      ctx.moveTo(0, k * 256)
      ctx.lineTo(1024, k * 256)
      ctx.stroke()
    }
  })
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

function plaqueTexture(numeral: string, name: string) {
  const t = canvasTexture(512, 256, () => {})
  const draw = () => {
    const { ctx } = t
    ctx.clearRect(0, 0, 512, 256)
    ctx.textAlign = 'center'
    ctx.fillStyle = BRASS
    ctx.font = '140px "Instrument Serif", Georgia, serif'
    ctx.fillText(numeral, 256, 150)
    ctx.font = '600 22px "Inter Tight Variable", system-ui, sans-serif'
    ctx.fillStyle = 'rgba(237,230,218,0.62)'
    const label = name.toUpperCase().split('').join(' ')
    ctx.fillText(label, 256, 214)
    t.tex.needsUpdate = true
  }
  draw()
  return { tex: t.tex, draw }
}

function wordmarkTexture() {
  const t = canvasTexture(1024, 256, () => {})
  const draw = () => {
    const { ctx } = t
    ctx.clearRect(0, 0, 1024, 256)
    ctx.textAlign = 'center'
    ctx.fillStyle = BRASS
    ctx.font = 'italic 170px "Instrument Serif", Georgia, serif'
    ctx.fillText('Vanta', 512, 170)
    ctx.font = '600 20px "Inter Tight Variable", system-ui, sans-serif'
    ctx.fillStyle = 'rgba(237,230,218,0.55)'
    ctx.fillText('P R I V A T E   C O L L E C T I O N', 512, 226)
    t.tex.needsUpdate = true
  }
  draw()
  return { tex: t.tex, draw }
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

function Shutter() {
  const group = useRef<THREE.Group>(null)
  const leak = useRef<THREE.Mesh>(null)
  const progress = useRef(0)
  const delay = useRef(0.35)
  const invalidate = useThree((s) => s.invalidate)
  const reduce = useMemo(prefersReducedMotion, [])
  const width = FRONT_Z - WALL_Z
  const slats = 16
  const slatH = CEIL_Y / slats
  const mats = useMemo(
    () => ({
      slat: new THREE.MeshStandardMaterial({ color: '#2b241c', metalness: 0.75, roughness: 0.42 }),
      groove: new THREE.MeshStandardMaterial({ color: '#0d0b09', roughness: 0.7 }),
      brass: new THREE.MeshStandardMaterial({ color: BRASS, metalness: 1, roughness: 0.3 }),
      leak: new THREE.MeshBasicMaterial({
        color: new THREE.Color(WARM).multiplyScalar(1.3),
        toneMapped: false,
        transparent: true,
        depthWrite: false,
      }),
    }),
    [],
  )
  const mark = useMemo(wordmarkTexture, [])
  useEffect(() => {
    document.fonts.ready.then(() => {
      mark.draw()
      invalidate()
    })
  }, [mark, invalidate])

  useFrame((_, dt) => {
    const g = group.current
    if (!g || progress.current >= 1) return
    if (!store.get().ready) return
    const skip = reduce || scrollStops(GARAGE_STOPS) > 0.35 || store.get().mode === 'car'
    if (skip) progress.current = 1
    else if (delay.current > 0) delay.current -= dt
    else progress.current = Math.min(1, progress.current + Math.min(dt, 0.05) / 1.9)
    g.position.y = easeInOut(progress.current) * (CEIL_Y + 0.4)
    mats.leak.opacity = 1 - Math.min(1, progress.current * 3)
    if (progress.current >= 1) {
      g.visible = false
      if (leak.current) leak.current.visible = false
    }
    invalidate()
  })

  return (
    <group position={[SHUTTER_X, 0, (FRONT_Z + WALL_Z) / 2]}>
      <group ref={group}>
        {Array.from({ length: slats }, (_, k) => (
          <group key={k} position={[0, slatH * (k + 0.5), 0]}>
            <mesh material={mats.slat}>
              <boxGeometry args={[0.06, slatH - 0.025, width]} />
            </mesh>
            <mesh material={mats.groove} position={[-0.01, slatH / 2 - 0.006, 0]}>
              <boxGeometry args={[0.05, 0.014, width]} />
            </mesh>
          </group>
        ))}
        <mesh material={mats.brass} position={[-0.04, 0.05, 0]}>
          <boxGeometry args={[0.05, 0.1, width]} />
        </mesh>
        <mesh position={[-0.045, 2.35, -1.2]} rotation-y={-Math.PI / 2}>
          <planeGeometry args={[4.4, 1.1]} />
          <meshBasicMaterial map={mark.tex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      {/* warm light leaking under the door */}
      <mesh ref={leak} material={mats.leak} position={[0.4, 0.004, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.5, width]} />
      </mesh>
      {/* portal frame */}
      <mesh material={mats.brass} position={[-0.08, CEIL_Y + 0.05, 0]}>
        <boxGeometry args={[0.12, 0.1, width + 0.24]} />
      </mesh>
    </group>
  )
}

function Bay({ index }: { index: number }) {
  const pos = carPosition(index)
  const build = getBuild(index)
  const invalidate = useThree((s) => s.invalidate)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const plaque = useMemo(() => plaqueTexture(CARS[index].numeral, CARS[index].name), [index])
  useEffect(() => {
    document.fonts.ready.then(() => {
      plaque.draw()
      invalidate()
    })
  }, [plaque, invalidate])

  // brighten the turntable ring while the car is hovered
  useEffect(
    () =>
      store.subscribe(() => {
        const m = ringMat.current
        if (!m) return
        const on = store.get().hovered === index
        const target = on ? 2.4 : 1.1
        if (m.userData.level !== target) {
          m.userData.level = target
          m.color.set(BRASS).multiplyScalar(target)
          invalidate()
        }
      }),
    [index, invalidate],
  )

  const shared = useBayShared()
  return (
    <group position={[pos.x, 0, pos.z]}>
      {/* turntable */}
      <mesh material={shared.plinth} position={[0, 0.025, 0]}>
        <cylinderGeometry args={[3.05, 3.1, 0.05, 72]} />
      </mesh>
      <mesh position={[0, 0.052, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[3.0, 3.06, 96]} />
        <meshBasicMaterial ref={ringMat} color={new THREE.Color(BRASS).multiplyScalar(1.1)} toneMapped={false} />
      </mesh>
      {/* pool of light on the floor */}
      <mesh material={shared.pool} position={[0, 0.006, 0.6]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[9.5, 8]} />
      </mesh>
      {/* contact shadow under the car */}
      <mesh material={shared.shadow} position={[0, 0.056, 0]} rotation={[-Math.PI / 2, 0, CAR_YAW]}>
        <planeGeometry args={[build.length + 0.9, build.width + 0.7]} />
      </mesh>
      {/* wall: wash of light and the bay numeral */}
      <mesh material={shared.wash} position={[0, 2.1, WALL_Z + 0.02]}>
        <planeGeometry args={[7.5, 4.6]} />
      </mesh>
      <mesh position={[0, 3.05, WALL_Z + 0.03]}>
        <planeGeometry args={[1.3, 0.65]} />
        <meshBasicMaterial map={plaque.tex} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {/* brass light column on each side of the bay */}
      {(index === CARS.length - 1 ? [-1, 1] : [-1]).map((s) => (
        <group key={s} position={[(s * 8) / 2, 0, WALL_Z + 0.06]}>
          <mesh material={shared.column} position={[0, CEIL_Y / 2, 0]}>
            <boxGeometry args={[0.045, CEIL_Y - 0.7, 0.03]} />
          </mesh>
          <mesh material={shared.columnGlow} position={[0, CEIL_Y / 2, 0.01]}>
            <planeGeometry args={[1.1, CEIL_Y]} />
          </mesh>
        </group>
      ))}
      {/* ceiling light frame above the car */}
      <mesh material={shared.ceilingLight} position={[0, CEIL_Y - 0.02, 0.2]} rotation-x={Math.PI / 2}>
        <ringGeometry args={[2.4, 2.46, 64]} />
      </mesh>
    </group>
  )
}

let bayShared: ReturnType<typeof makeBayShared> | null = null
function makeBayShared() {
  return {
    plinth: new THREE.MeshStandardMaterial({ color: '#1d1814', roughness: 0.25, metalness: 0.1, envMapIntensity: 0.7 }),
    pool: new THREE.MeshBasicMaterial({
      map: radial([
        [0, 'rgba(255,214,160,0.55)'],
        [0.45, 'rgba(255,196,130,0.16)'],
        [1, 'rgba(255,190,120,0)'],
      ]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.55,
    }),
    shadow: new THREE.MeshBasicMaterial({
      map: radial([
        [0, 'rgba(0,0,0,0.92)'],
        [0.55, 'rgba(0,0,0,0.6)'],
        [1, 'rgba(0,0,0,0)'],
      ]),
      transparent: true,
      depthWrite: false,
    }),
    wash: new THREE.MeshBasicMaterial({
      map: radial([
        [0, 'rgba(255,205,150,0.42)'],
        [0.5, 'rgba(201,164,92,0.12)'],
        [1, 'rgba(201,164,92,0)'],
      ]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    column: new THREE.MeshBasicMaterial({ color: new THREE.Color(WARM).multiplyScalar(1.1), toneMapped: false }),
    columnGlow: new THREE.MeshBasicMaterial({
      map: radial([
        [0, 'rgba(255,210,150,0.32)'],
        [0.3, 'rgba(255,200,140,0.12)'],
        [1, 'rgba(255,200,140,0)'],
      ]),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    ceilingLight: new THREE.MeshBasicMaterial({ color: new THREE.Color(WARM).multiplyScalar(0.65), toneMapped: false, side: THREE.DoubleSide }),
  }
}
function useBayShared() {
  if (!bayShared) bayShared = makeBayShared()
  return bayShared
}

export function Garage() {
  const floorMap = useMemo(() => {
    const t = floorTexture()
    t.repeat.set((HALL_END - SHUTTER_X + 30) / 8, (FRONT_Z - WALL_Z + 6) / 8)
    return t
  }, [])
  const length = HALL_END - SHUTTER_X
  const midX = (HALL_END + SHUTTER_X) / 2
  const depth = FRONT_Z - WALL_Z
  const midZ = (FRONT_Z + WALL_Z) / 2

  return (
    <group>
      <mesh position={[midX - 5, 0, midZ]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[length + 30, depth + 6]} />
        <meshStandardMaterial map={floorMap} roughness={0.3} metalness={0.05} envMapIntensity={0.6} />
      </mesh>
      {/* back wall */}
      <mesh position={[midX, CEIL_Y / 2, WALL_Z]}>
        <planeGeometry args={[length, CEIL_Y]} />
        <meshStandardMaterial color="#201b16" roughness={0.95} />
      </mesh>
      {/* brass rail along the back wall */}
      <mesh position={[midX, 1.05, WALL_Z + 0.04]}>
        <boxGeometry args={[length, 0.025, 0.04]} />
        <meshStandardMaterial color={BRASS} metalness={1} roughness={0.3} />
      </mesh>
      {/* ceiling */}
      <mesh position={[midX, CEIL_Y, midZ]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[length, depth]} />
        <meshStandardMaterial color="#0f0d0b" roughness={1} />
      </mesh>
      {/* linear light troughs */}
      {[-1.6, 4.2].map((z) => (
        <mesh key={z} position={[midX, CEIL_Y - 0.015, z]}>
          <boxGeometry args={[length - 0.5, 0.02, 0.09]} />
          <meshBasicMaterial color={new THREE.Color(WARM).multiplyScalar(1.4)} toneMapped={false} />
        </mesh>
      ))}
      {/* front and end walls close the room */}
      <mesh position={[midX, CEIL_Y / 2, FRONT_Z]} rotation-y={Math.PI}>
        <planeGeometry args={[length, CEIL_Y]} />
        <meshStandardMaterial color="#181410" roughness={0.95} />
      </mesh>
      <mesh position={[HALL_END, CEIL_Y / 2, midZ]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[depth, CEIL_Y]} />
        <meshStandardMaterial color="#1b1612" roughness={0.95} />
      </mesh>
      <Shutter />
      {CARS.map((c, i) => (
        <Bay key={c.slug} index={i} />
      ))}
    </group>
  )
}
