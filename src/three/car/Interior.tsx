import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { merge, type CabinInfo } from './buildCar'
import { shared, type CarMaterials } from './materials'
import type { CarSpec } from '../../content/cars'

/** Two bucket seats, always mounted (they read through the tinted canopy). */
export function seatGeometry(c: CabinInfo) {
  const parts: THREE.BufferGeometry[] = []
  for (const z of [c.driverZ, -c.driverZ]) {
    const cushion = new RoundedBoxGeometry(0.52, 0.12, 0.48, 3, 0.05)
    cushion.translate(c.seatX + 0.02, c.floorY + 0.13, z)
    parts.push(cushion)
    for (const side of [1, -1]) {
      const bolster = new RoundedBoxGeometry(0.44, 0.1, 0.07, 2, 0.03)
      bolster.translate(c.seatX + 0.02, c.floorY + 0.2, z + side * 0.23)
      parts.push(bolster)
    }
    const back = new THREE.Group()
    back.position.set(c.seatX - 0.26, c.floorY + 0.5, z)
    back.rotation.z = 0.34
    back.updateMatrixWorld()
    const rest = new RoundedBoxGeometry(0.13, 0.74, 0.48, 3, 0.05)
    rest.applyMatrix4(back.matrixWorld)
    parts.push(rest)
    for (const side of [1, -1]) {
      const wing = new RoundedBoxGeometry(0.16, 0.56, 0.07, 2, 0.03)
      wing.translate(0.03, -0.06, side * 0.23)
      wing.applyMatrix4(back.matrixWorld)
      parts.push(wing)
    }
  }
  return merge(parts)
}

function screenTexture(draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const paint = () => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    draw(ctx, w, h)
    tex.needsUpdate = true
  }
  paint()
  return { tex, repaint: paint }
}

function clusterDraw(spec: CarSpec) {
  return (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.fillStyle = '#07090a'
    ctx.fillRect(0, 0, w, h)
    const cx = h * 0.55
    const cy = h * 0.52
    const r = h * 0.38
    ctx.lineCap = 'round'
    ctx.strokeStyle = 'rgba(201,164,92,0.25)'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25)
    ctx.stroke()
    ctx.strokeStyle = '#d9b56c'
    ctx.beginPath()
    ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 1.05)
    ctx.stroke()
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI * 0.75 + (k / 10) * Math.PI * 1.5
      ctx.strokeStyle = k > 7 ? '#e0533d' : 'rgba(237,230,218,0.6)'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(cx + Math.cos(a) * (r - 14), cy + Math.sin(a) * (r - 14))
      ctx.lineTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4))
      ctx.stroke()
    }
    ctx.fillStyle = '#ede6da'
    ctx.textAlign = 'center'
    ctx.font = `${Math.round(h * 0.3)}px "Instrument Serif", Georgia, serif`
    ctx.fillText('0', cx, cy + h * 0.1)
    ctx.font = `600 ${Math.round(h * 0.07)}px "Inter Tight Variable", system-ui, sans-serif`
    ctx.fillStyle = 'rgba(237,230,218,0.55)'
    ctx.fillText('KM/H', cx, cy + h * 0.22)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ede6da'
    ctx.font = `italic ${Math.round(h * 0.2)}px "Instrument Serif", Georgia, serif`
    ctx.fillText(spec.name, h * 1.15, h * 0.42)
    ctx.font = `500 ${Math.round(h * 0.075)}px "Inter Tight Variable", system-ui, sans-serif`
    ctx.fillStyle = 'rgba(201,164,92,0.9)'
    ctx.fillText(spec.specs.layout.toUpperCase(), h * 1.15, h * 0.58)
    ctx.fillStyle = 'rgba(237,230,218,0.45)'
    ctx.fillText('READY  ·  P', h * 1.15, h * 0.74)
  }
}

function centreDraw(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#07090a'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(201,164,92,0.5)'
  ctx.lineWidth = 3
  ctx.beginPath()
  // an abstract circuit outline
  const pts = [
    [0.2, 0.75],
    [0.25, 0.35],
    [0.45, 0.2],
    [0.7, 0.28],
    [0.78, 0.5],
    [0.6, 0.58],
    [0.72, 0.8],
    [0.4, 0.84],
  ]
  pts.forEach(([x, y], k) => (k ? ctx.lineTo(x * w, y * h * 0.75) : ctx.moveTo(x * w, y * h * 0.75)))
  ctx.closePath()
  ctx.stroke()
  ctx.fillStyle = '#ede6da'
  ctx.font = `italic ${Math.round(w * 0.16)}px "Instrument Serif", Georgia, serif`
  ctx.textAlign = 'center'
  ctx.fillText('Vanta', w / 2, h * 0.8)
  ctx.font = `500 ${Math.round(w * 0.055)}px "Inter Tight Variable", system-ui, sans-serif`
  ctx.fillStyle = 'rgba(237,230,218,0.5)'
  ctx.fillText('PRIVATE COLLECTION', w / 2, h * 0.88)
}

/** Dashboard, wheel, screens and console — mounted only for the open car. */
export function Interior({ spec, cabin: c, mats }: { spec: CarSpec; cabin: CabinInfo; mats: CarMaterials }) {
  const invalidate = useThree((s) => s.invalidate)

  // `r` is the dash's rear face (towards the driver); everything below hangs off it.
  const r = c.dashRearX - 0.06

  const geo = useMemo(() => {
    const width = 2 * c.innerHalfWidth - 0.06
    const dashLen = Math.max(0.3, c.dashFrontX - r)
    const dash = new RoundedBoxGeometry(dashLen, 0.22, width, 4, 0.07)
    dash.translate((c.dashFrontX + r) / 2, c.dashTopY - 0.11, 0)
    const console_ = new RoundedBoxGeometry(0.95, 0.2, 0.22, 3, 0.05)
    console_.translate(r - 0.42, c.floorY + 0.12, 0)
    const wheelGroup = new THREE.Group()
    wheelGroup.position.set(r - 0.24, c.floorY + 0.45, c.driverZ)
    wheelGroup.rotation.set(0, Math.PI / 2, 0)
    wheelGroup.rotateX(0.32)
    wheelGroup.updateMatrixWorld()
    const rim = new THREE.TorusGeometry(0.165, 0.022, 12, 44)
    rim.applyMatrix4(wheelGroup.matrixWorld)
    const leather = merge([dash, console_, rim])

    const metal: THREE.BufferGeometry[] = []
    const hub = new THREE.CylinderGeometry(0.05, 0.055, 0.05, 24)
    hub.rotateX(Math.PI / 2)
    hub.applyMatrix4(wheelGroup.matrixWorld)
    metal.push(hub)
    for (const a of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const spoke = new THREE.BoxGeometry(0.03, 0.13, 0.014)
      spoke.translate(0, -0.08, 0)
      spoke.rotateZ(a + Math.PI)
      spoke.applyMatrix4(wheelGroup.matrixWorld)
      metal.push(spoke)
    }
    const column = new THREE.CylinderGeometry(0.03, 0.035, 0.3, 16)
    column.rotateZ(Math.PI / 2)
    column.translate(r - 0.1, c.floorY + 0.47, c.driverZ)
    metal.push(column)

    const brass: THREE.BufferGeometry[] = []
    const inlay = new THREE.BoxGeometry(0.012, 0.012, width * 0.96)
    inlay.translate(r - 0.004, c.dashTopY - 0.07, 0)
    brass.push(inlay)
    const ring = new THREE.TorusGeometry(0.052, 0.006, 8, 32)
    ring.applyMatrix4(wheelGroup.matrixWorld)
    brass.push(ring)
    for (const side of [1, -1]) {
      const paddle = new THREE.BoxGeometry(0.01, 0.09, 0.05)
      paddle.translate(r - 0.21, c.floorY + 0.47, c.driverZ + side * 0.16)
      brass.push(paddle)
    }
    for (let k = 0; k < 5; k++) {
      const toggle = new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8)
      toggle.rotateZ(0.5)
      toggle.translate(r - 0.08, c.floorY + 0.24, -0.07 + k * 0.035)
      brass.push(toggle)
    }
    const start = new THREE.CylinderGeometry(0.018, 0.018, 0.012, 20)
    start.translate(r - 0.26, c.floorY + 0.225, 0)
    brass.push(start)

    const floor = new THREE.PlaneGeometry(1.6, width)
    floor.rotateX(-Math.PI / 2)
    floor.translate(c.seatX + 0.2, c.floorY + 0.005, 0)

    return { leather, metal: merge(metal), brass: merge(brass), floor }
  }, [c, r])

  const screens = useMemo(() => {
    const cluster = screenTexture(clusterDraw(spec), 768, 256)
    const centre = screenTexture(centreDraw, 256, 360)
    return { cluster, centre }
  }, [spec])

  useEffect(() => {
    // redraw once the web fonts are available
    document.fonts.ready.then(() => {
      screens.cluster.repaint()
      screens.centre.repaint()
      invalidate()
    })
  }, [screens, invalidate])

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose())
      screens.cluster.tex.dispose()
      screens.centre.tex.dispose()
    },
    [geo, screens],
  )

  return (
    <group>
      <mesh geometry={geo.leather} material={mats.leather} />
      <mesh geometry={geo.metal} material={shared.darkMetal} />
      <mesh geometry={geo.brass} material={shared.brass} />
      <mesh geometry={geo.floor} material={shared.carpet} />
      <group position={[r + 0.02, c.dashTopY + 0.045, c.driverZ]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh rotation-x={-0.35}>
          <planeGeometry args={[0.36, 0.12]} />
          <meshBasicMaterial map={screens.cluster.tex} toneMapped={false} />
        </mesh>
      </group>
      <group position={[r - 0.012, c.dashTopY - 0.15, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh rotation-x={-0.45}>
          <planeGeometry args={[0.16, 0.225]} />
          <meshBasicMaterial map={screens.centre.tex} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}
