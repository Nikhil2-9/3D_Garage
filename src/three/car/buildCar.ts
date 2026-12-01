import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Procedural concept-car generator.
 *
 * The body is one lofted surface: ~170 cross-sections from nose (u = 0) to
 * tail (u = 1), each a closed ring of points (underbody, wheel-well notch,
 * side, top). Normals are computed on the complete closed surface first, then
 * faces are split into body / doors / cabin opening, so a closed door sits
 * flush with no lighting seam.
 *
 * Car-local axes: +X forward, +Y up, +Z to the car's right. Ground at y = 0.
 */

export interface WingSpec {
  u: number
  height: number
  chord: number
  spanFrac: number
}

export interface CarShape {
  length: number
  width: number
  wheelR: number
  /** metres from the nose to the front axle */
  frontAxle: number
  wheelbase: number
  noseH: number
  hoodH: number
  fenderF: number
  fenderR: number
  deckH: number
  tailH: number
  roofH: number
  /** u positions (0 nose → 1 tail) of windscreen base, roof peak and canopy end */
  cabinStart: number
  roofPeak: number
  cabinEnd: number
  doorLen: number
  /** fractions of the half width */
  noseW: number
  tailW: number
  waist: number
  /** top width / side width — how much the sides lean in (tumblehome) */
  tumble: number
  /** canopy cross-section exponent: ~2 bubble, ~3.5 boxy */
  canopyRound: number
  paintedRoof: boolean
  intake: boolean
  wing?: WingSpec
  fin?: boolean
}

export interface DoorBuild {
  side: 1 | -1
  hinge: THREE.Vector3
  panel: THREE.BufferGeometry
  glass: THREE.BufferGeometry
  mirror: THREE.BufferGeometry
}

export interface CabinInfo {
  seatX: number
  floorY: number
  dashFrontX: number
  dashRearX: number
  dashTopY: number
  driverZ: number
  innerHalfWidth: number
  doorX: number
  beltY: number
  roofY: number
  eyeY: number
}

export interface CarBuild {
  body: THREE.BufferGeometry
  caps: THREE.BufferGeometry
  bulkheads: THREE.BufferGeometry
  canopyGlass: THREE.BufferGeometry
  roof: THREE.BufferGeometry | null
  doors: DoorBuild[]
  wheels: { position: THREE.Vector3; side: 1 | -1; width: number }[]
  headLights: THREE.BufferGeometry
  headLens: THREE.BufferGeometry
  tailLights: THREE.BufferGeometry
  carbon: THREE.BufferGeometry
  paintedParts: THREE.BufferGeometry | null
  cabin: CabinInfo
  length: number
  width: number
}

type Pt = [number, number]

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** Monotone cubic (Fritsch–Carlson) through points sorted by x. No overshoot. */
export function monotone(input: Pt[]): (x: number) => number {
  const pts = [...input].sort((a, b) => a[0] - b[0]).filter((p, i, arr) => i === 0 || p[0] - arr[i - 1][0] > 1e-4)
  const n = pts.length
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  if (n === 1) return () => ys[0]
  const d: number[] = []
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  const m: number[] = new Array(n)
  m[0] = d[0]
  m[n - 1] = d[n - 2]
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0
      m[i + 1] = 0
      continue
    }
    const a = m[i] / d[i]
    const b = m[i + 1] / d[i]
    const s = a * a + b * b
    if (s > 9) {
      const t = 3 / Math.sqrt(s)
      m[i] = t * a * d[i]
      m[i + 1] = t * b * d[i]
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]
    let i = 0
    while (x > xs[i + 1]) i++
    const h = xs[i + 1] - xs[i]
    const t = (x - xs[i]) / h
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * h * m[i + 1]
    )
  }
}

function geometryFrom(
  pos: ArrayLike<number>,
  nor: ArrayLike<number> | null,
  col: ArrayLike<number> | null,
  idx: number[],
  offset?: THREE.Vector3,
): THREE.BufferGeometry {
  // Compact copy holding only the vertices the index uses.
  const map = new Map<number, number>()
  const P: number[] = []
  const N: number[] = []
  const C: number[] = []
  const I: number[] = []
  const ox = offset?.x ?? 0
  const oy = offset?.y ?? 0
  const oz = offset?.z ?? 0
  for (const v of idx) {
    let m = map.get(v)
    if (m === undefined) {
      m = P.length / 3
      map.set(v, m)
      P.push(pos[v * 3] - ox, pos[v * 3 + 1] - oy, pos[v * 3 + 2] - oz)
      if (nor) N.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2])
      if (col) C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2])
    }
    I.push(m)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
  g.setIndex(I)
  if (!nor) g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

function smoothNormals(pos: Float32Array, idx: number[]): Float32Array {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const n = (g.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array
  g.dispose()
  return n
}

/** Triangle fan over a ring (closing an end, or a bulkhead). */
function fan(points: THREE.Vector3[], facing: THREE.Vector3): THREE.BufferGeometry {
  const c = new THREE.Vector3()
  points.forEach((p) => c.add(p))
  c.divideScalar(points.length)
  const P: number[] = [c.x, c.y, c.z]
  points.forEach((p) => P.push(p.x, p.y, p.z))
  const I: number[] = []
  const n = points.length
  for (let k = 0; k < n; k++) I.push(0, 1 + k, 1 + ((k + 1) % n))
  // orient towards `facing`
  const a = points[0].clone().sub(c)
  const b = points[Math.floor(n / 4)].clone().sub(c)
  if (a.cross(b).dot(facing) < 0) {
    for (let t = 0; t < I.length; t += 3) [I[t + 1], I[t + 2]] = [I[t + 2], I[t + 1]]
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setIndex(I)
  g.computeVertexNormals()
  return g
}

function stripUv(g: THREE.BufferGeometry) {
  const out = g.index ? g.toNonIndexed() : g
  out.deleteAttribute('uv')
  if (!out.getAttribute('normal')) out.computeVertexNormals()
  return out
}

export function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const ready = parts.map(stripUv)
  const g = mergeGeometries(ready, false)
  if (!g) throw new Error('merge failed')
  g.computeBoundingSphere()
  return g
}

function tube(points: THREE.Vector3[], radius: number) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal')
  return new THREE.TubeGeometry(curve, Math.max(12, points.length * 6), radius, 6, false)
}

export function buildCar(s: CarShape): CarBuild {
  const L = s.length
  const HW = s.width / 2
  const xOf = (u: number) => L / 2 - u * L

  const uFA = s.frontAxle / L
  const uRA = (s.frontAxle + s.wheelbase) / L
  const archR = s.wheelR + 0.045
  const archU = archR / L
  const uD0 = uFA + archU + 0.012
  const uD1 = uD0 + s.doorLen / L
  const intake0 = uD1 + 0.008
  const intake1 = uRA - archU - 0.018

  const yb = monotone([
    [0, 0.2],
    [0.045, 0.125],
    [0.88, 0.125],
    [1, 0.27],
  ])
  const yc = monotone([
    [0, s.noseH],
    [0.07, s.noseH + 0.07],
    [s.cabinStart, s.hoodH],
    [s.cabinEnd, s.deckH],
    [0.93, s.tailH],
    [1, s.tailH - 0.05],
  ])
  const beltMid = Math.min(s.fenderF, s.fenderR) - 0.1
  const ys = monotone([
    [0, s.noseH - 0.01],
    [uFA - 0.05, s.fenderF - 0.03],
    [uFA, s.fenderF],
    [uD0 + 0.03, s.fenderF - 0.06],
    [(uD0 + uD1) / 2, beltMid],
    [uRA, s.fenderR],
    [0.955, s.tailH + 0.01],
    [1, s.tailH - 0.05],
  ])
  const wf = monotone([
    [0, s.noseW],
    [0.05, s.noseW + 0.11],
    [uFA, 0.965],
    [uD0 + 0.03, s.waist],
    [uD1, s.waist + 0.01],
    [uRA, 1],
    [0.94, s.tailW + 0.05],
    [1, s.tailW],
  ])
  const w = (u: number) => HW * wf(u)
  const wTop = (u: number) => w(u) * s.tumble
  /** height of the body's top surface at width fraction r (0 centre → 1 shoulder) */
  const topY = (u: number, r: number) => yc(u) + (ys(u) - yc(u)) * Math.pow(clamp(r, 0, 1), 2.4)

  const archTop = (u: number) => {
    for (const ua of [uFA, uRA]) {
      const dx = (u - ua) * L
      if (Math.abs(dx) < archR) return s.wheelR + Math.sqrt(archR * archR - dx * dx)
    }
    return -1
  }

  // ---- cross-section (right half, z ≥ 0), bottom centre → top centre ----
  const nA = 5
  const nB = 4
  const nC = 4
  const nD = 18
  const nE = 12
  const H = nA + (nB - 1) + (nC - 1) + (nD - 1) + (nE - 1)
  const dBase = nA + (nB - 1) + (nC - 1) - 1 // index of the last C point
  const kS = dBase + (nD - 1) // shoulder (last D point)
  const kDoorLow = dBase + Math.round(0.2 * (nD - 1))
  const R = 2 * H - 2

  function half(u: number) {
    const b = yb(u)
    const top = yc(u)
    const sh = ys(u)
    const ww = w(u)
    const wt = wTop(u)
    const at = archTop(u)
    const inArch = at > 0
    const yN = inArch ? Math.max(at, b) : b
    const zIn = Math.max(ww - 0.44, 0.15)
    const zOut = inArch ? ww * 0.985 : ww * 0.95
    const z: number[] = []
    const y: number[] = []
    const seg: number[] = []
    const sv: number[] = []
    const push = (zz: number, yy: number, sg: number, t = 0) => {
      z.push(zz)
      y.push(yy)
      seg.push(sg)
      sv.push(t)
    }
    for (let k = 0; k < nA; k++) push((zIn * k) / (nA - 1), b, 0)
    for (let k = 1; k < nB; k++) push(zIn, b + ((yN - b) * k) / (nB - 1), 1)
    for (let k = 1; k < nC; k++) push(zIn + ((zOut - zIn) * k) / (nC - 1), yN, 2)
    for (let k = 1; k < nD; k++) {
      const t = k / (nD - 1)
      const yy = yN + (sh - yN) * t
      let zz: number
      if (t < 0.4) {
        const e = t / 0.4
        zz = zOut + (ww - zOut) * (1 - (1 - e) * (1 - e))
      } else {
        const e = (t - 0.4) / 0.6
        zz = ww + (wt - ww) * Math.pow(e, 1.6)
      }
      push(zz, yy, 3, t)
    }
    for (let k = 1; k < nE; k++) {
      const t = k / (nE - 1)
      const r = 1 - Math.pow(t, 1.25)
      push(wt * r, top + (sh - top) * Math.pow(r, 2.4), 4, t)
    }
    return { z, y, seg, sv, inArch, b }
  }

  // ---- body grid ----
  const NS = 170
  const pos = new Float32Array(NS * R * 3)
  const col = new Float32Array(NS * R * 3)
  const rings: THREE.Vector3[][] = []
  for (let i = 0; i < NS; i++) {
    const u = i / (NS - 1)
    const x = xOf(u)
    const h = half(u)
    // round the nose and tail: pull the end rings toward their centre
    const shrink = u < 0.04 ? 0.38 * Math.pow(1 - u / 0.04, 2) : u > 0.975 ? 0.22 * Math.pow((u - 0.975) / 0.025, 2) : 0
    let cy = 0
    for (let k = 0; k < H; k++) cy += h.y[k]
    cy /= H
    const ring: THREE.Vector3[] = []
    for (let j = 0; j < R; j++) {
      const k = j < H ? j : R - j
      const side = j < H ? 1 : -1
      const zz = h.z[k] * side * (1 - shrink)
      const yy = cy + (h.y[k] - cy) * (1 - shrink)
      const o = (i * R + j) * 3
      pos[o] = x
      pos[o + 1] = yy
      pos[o + 2] = zz
      let c = 1
      const sg = h.seg[k]
      if (sg <= 2) c = 0.04
      else if (sg === 3) {
        // by ring index, not height, so the colour edge runs straight along the car
        if (!h.inArch && h.sv[k] <= 0.12) c = 0.07
        if (s.intake && u > intake0 && u < intake1 && h.sv[k] > 0.3 && h.sv[k] < 0.78) c = 0.035
      }
      col[o] = col[o + 1] = col[o + 2] = c
      ring.push(new THREE.Vector3(x, yy, zz))
    }
    rings.push(ring)
  }

  const iOf = (u: number) => Math.round(clamp(u, 0, 1) * (NS - 1))
  const iA = iOf(s.cabinStart)
  const iC = iOf(s.cabinEnd)
  const iD0 = iOf(uD0)
  const iD1 = iOf(uD1)

  // winding: make faces point outward (check a top face near the nose)
  const probe = (() => {
    const i = iOf(0.12)
    const j = H - 2
    const a = new THREE.Vector3().fromArray(pos, (i * R + j) * 3)
    const b = new THREE.Vector3().fromArray(pos, (i * R + j + 1) * 3)
    const c = new THREE.Vector3().fromArray(pos, ((i + 1) * R + j) * 3)
    return c.sub(a).cross(b.sub(a)).y
  })()
  const flip = probe < 0

  const all: number[] = []
  const bodyIdx: number[] = []
  const doorIdx: Record<string, number[]> = { '1': [], '-1': [] }
  const quad = (out: number[], a: number, b: number, c: number, d: number) => {
    if (flip) out.push(a, b, c, b, d, c)
    else out.push(a, c, b, b, c, d)
  }
  for (let i = 0; i < NS - 1; i++) {
    for (let j = 0; j < R; j++) {
      const j1 = (j + 1) % R
      const a = i * R + j
      const b = i * R + j1
      const c = (i + 1) * R + j
      const d = (i + 1) * R + j1
      quad(all, a, b, c, d)
      if (i >= iA && i < iC && j >= kS && j < R - kS) continue // cabin opening
      if (i >= iD0 && i < iD1 && j >= kDoorLow && j < kS) quad(doorIdx['1'], a, b, c, d)
      else if (i >= iD0 && i < iD1 && j >= R - kS && j < R - kDoorLow) quad(doorIdx['-1'], a, b, c, d)
      else quad(bodyIdx, a, b, c, d)
    }
  }
  const nor = smoothNormals(pos, all)

  const body = new THREE.BufferGeometry()
  body.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  body.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  body.setAttribute('color', new THREE.BufferAttribute(col, 3))
  body.setIndex(bodyIdx)
  body.computeBoundingSphere()

  const caps = merge([fan(rings[0], new THREE.Vector3(1, 0, 0)), fan(rings[NS - 1], new THREE.Vector3(-1, 0, 0))])
  const bulkheads = merge([fan(rings[iA], new THREE.Vector3(-1, 0, 0)), fan(rings[iC], new THREE.Vector3(1, 0, 0))])

  // ---- canopy (glass bubble sitting on the shoulder line) ----
  const roofLine = monotone([
    [s.cabinStart, yc(s.cabinStart)],
    [s.cabinStart + 0.62 * (s.roofPeak - s.cabinStart), s.roofH - 0.06],
    [s.roofPeak, s.roofH],
    [s.roofPeak + 0.55 * (s.cabinEnd - s.roofPeak), s.roofH - 0.09],
    [s.cabinEnd, yc(s.cabinEnd)],
  ])
  const canopyH = (u: number) => Math.max(0, roofLine(u) - yc(u))
  const K = 28
  const cStations = iC - iA + 1
  const cpos = new Float32Array(cStations * (K + 1) * 3)
  for (let ii = 0; ii < cStations; ii++) {
    const u = (iA + ii) / (NS - 1)
    const x = xOf(u)
    const wt = wTop(u)
    const hc = canopyH(u)
    for (let k = 0; k <= K; k++) {
      const phi = (Math.PI * k) / K
      const cz = Math.cos(phi)
      const r = Math.abs(cz)
      const y = topY(u, r) + hc * Math.pow(Math.max(0, 1 - Math.pow(r, s.canopyRound)), 0.6)
      const o = (ii * (K + 1) + k) * 3
      cpos[o] = x
      cpos[o + 1] = y
      cpos[o + 2] = wt * cz
    }
  }
  const cAll: number[] = []
  const glassIdx: number[] = []
  const roofIdx: number[] = []
  const doorGlass: Record<string, number[]> = { '1': [], '-1': [] }
  const kG = Math.round(K * 0.3)
  const uRoof0 = s.cabinStart + 0.8 * (s.roofPeak - s.cabinStart)
  const uRoof1 = s.roofPeak + 0.62 * (s.cabinEnd - s.roofPeak)
  // canopy winding probe: face at the roof centre should point up
  const cflip = (() => {
    const ii = Math.floor(cStations / 2)
    const k = Math.floor(K / 2)
    const a = new THREE.Vector3().fromArray(cpos, (ii * (K + 1) + k) * 3)
    const b = new THREE.Vector3().fromArray(cpos, (ii * (K + 1) + k + 1) * 3)
    const c = new THREE.Vector3().fromArray(cpos, ((ii + 1) * (K + 1) + k) * 3)
    return c.sub(a).cross(b.sub(a)).y < 0
  })()
  const cquad = (out: number[], a: number, b: number, c: number, d: number) => {
    if (cflip) out.push(a, b, c, b, d, c)
    else out.push(a, c, b, b, c, d)
  }
  for (let ii = 0; ii < cStations - 1; ii++) {
    const i = iA + ii
    const u = i / (NS - 1)
    for (let k = 0; k < K; k++) {
      const a = ii * (K + 1) + k
      const b = a + 1
      const c = a + (K + 1)
      const d = c + 1
      cquad(cAll, a, b, c, d)
      const inDoor = i >= iD0 && i < iD1
      if (inDoor && k < kG) cquad(doorGlass['1'], a, b, c, d)
      else if (inDoor && k >= K - kG) cquad(doorGlass['-1'], a, b, c, d)
      else if (s.paintedRoof && u >= uRoof0 && u < uRoof1 && k >= kG && k < K - kG) cquad(roofIdx, a, b, c, d)
      else cquad(glassIdx, a, b, c, d)
    }
  }
  const cnor = smoothNormals(cpos, cAll)
  const ones = new Float32Array(cpos.length).fill(1)
  const canopyGlass = geometryFrom(cpos, cnor, null, glassIdx)
  const roof = roofIdx.length ? geometryFrom(cpos, cnor, ones, roofIdx) : null

  // ---- doors (pivot at the front-top corner, scissor style) ----
  const doors: DoorBuild[] = ([1, -1] as const).map((side) => {
    const hinge = new THREE.Vector3(xOf(uD0) + 0.02, ys(uD0) - 0.02, side * wTop(uD0) * 0.98)
    const panel = geometryFrom(pos, nor, col, doorIdx[String(side)], hinge)
    const glass = geometryFrom(cpos, cnor, null, doorGlass[String(side)], hinge)
    // wing mirror on a short stalk off the door's leading edge
    const mx = xOf(uD0) - 0.14
    const my = ys(uD0) - 0.01
    const mz = side * (w(uD0) + 0.07)
    const stalk = new THREE.BoxGeometry(0.06, 0.018, 0.13)
    stalk.translate(mx + 0.02 - hinge.x, my - 0.025 - hinge.y, side * (w(uD0) - 0.01) - hinge.z)
    const head = new THREE.SphereGeometry(0.06, 18, 10)
    head.scale(1.5, 0.6, 0.75)
    head.translate(mx - hinge.x, my - hinge.y, mz - hinge.z)
    const mirror = merge([stalk, head])
    return { side, hinge, panel, glass, mirror }
  })

  // ---- wheels ----
  const wheels: CarBuild['wheels'] = []
  for (const [ua, tw] of [
    [uFA, 0.27],
    [uRA, 0.32],
  ] as const) {
    for (const side of [1, -1] as const) {
      wheels.push({
        position: new THREE.Vector3(xOf(ua), s.wheelR, side * (w(ua) - tw / 2 - 0.02)),
        side,
        width: tw,
      })
    }
  }

  // ---- lights ----
  // headlights: a dark glass pod with a thin light blade inside it
  const heads: THREE.BufferGeometry[] = []
  const lenses: THREE.BufferGeometry[] = []
  for (const side of [1, -1]) {
    const blade: THREE.Vector3[] = []
    const pod: THREE.Vector3[] = []
    for (let t = 0; t <= 6; t++) {
      const u = 0.045 + t * 0.013
      const r = 0.93 - t * 0.06
      const y = topY(u, r)
      pod.push(new THREE.Vector3(xOf(u), y - 0.004, side * wTop(u) * r))
      blade.push(new THREE.Vector3(xOf(u) + 0.004, y + 0.013, side * wTop(u) * r))
    }
    lenses.push(tube(pod, 0.024))
    heads.push(tube(blade.slice(1, 6), 0.0075))
  }
  const headLights = merge(heads)
  const headLens = merge(lenses)
  const tailPts: THREE.Vector3[] = []
  const uT = 0.988
  for (let t = 0; t <= 12; t++) {
    const r = -0.94 + (t / 12) * 1.88
    tailPts.push(new THREE.Vector3(xOf(uT) - 0.006, topY(uT, Math.abs(r)) - 0.035, r * wTop(uT)))
  }
  const tailLights = merge([tube(tailPts, 0.011)])

  // ---- carbon aero: splitter, diffuser, wing ----
  const carbonParts: THREE.BufferGeometry[] = []
  const splitter = new THREE.BoxGeometry(0.32, 0.018, w(0.03) * 1.9)
  splitter.translate(xOf(0.03), 0.1, 0)
  carbonParts.push(splitter)
  for (let f = -2; f <= 2; f++) {
    const fin = new THREE.BoxGeometry(0.34, 0.12, 0.012)
    fin.translate(xOf(0.965), 0.17, f * 0.26)
    carbonParts.push(fin)
  }
  const sideSkirt = (side: number) => {
    const g = new THREE.BoxGeometry((uRA - uFA - 2 * archU) * L - 0.06, 0.03, 0.06)
    g.translate(xOf((uFA + uRA) / 2), 0.13, side * w((uFA + uRA) / 2) * 0.93)
    return g
  }
  carbonParts.push(sideSkirt(1), sideSkirt(-1))

  const paintParts: THREE.BufferGeometry[] = []
  if (s.wing) {
    const { u, height, chord, spanFrac } = s.wing
    const deck = topY(u, 0)
    const wy = deck + height
    const span = 2 * wTop(u) * spanFrac
    const shape = new THREE.Shape()
    const steps = 14
    shape.moveTo(chord / 2, 0)
    for (let t = 1; t <= steps; t++) {
      const f = t / steps
      shape.lineTo(chord / 2 - f * chord, 0.1 * chord * Math.pow(Math.sin(Math.PI * f), 0.7) * (1 - 0.35 * f))
    }
    for (let t = steps - 1; t >= 1; t--) {
      const f = t / steps
      shape.lineTo(chord / 2 - f * chord, -0.035 * chord * Math.sin(Math.PI * f))
    }
    const foil = new THREE.ExtrudeGeometry(shape, { depth: span, bevelEnabled: false })
    foil.translate(0, 0, -span / 2)
    foil.rotateZ(-0.07)
    foil.translate(xOf(u), wy, 0)
    carbonParts.push(foil)
    for (const side of [1, -1]) {
      const plate = new THREE.BoxGeometry(chord * 1.12, Math.min(0.22, height + 0.06), 0.012)
      plate.translate(xOf(u), wy - 0.03, (side * span) / 2)
      carbonParts.push(plate)
      if (height > 0.08) {
        const strut = new THREE.BoxGeometry(0.09, height + 0.04, 0.022)
        strut.translate(xOf(u) + 0.02, deck + height / 2 - 0.01, side * span * 0.26)
        carbonParts.push(strut)
      }
    }
  }
  if (s.fin) {
    const u0 = s.roofPeak + 0.5 * (s.cabinEnd - s.roofPeak)
    const u1 = 0.955
    const shape = new THREE.Shape()
    shape.moveTo(xOf(u0), roofLine(u0) - 0.02)
    shape.lineTo(xOf(u1), yc(u1) + 0.17)
    shape.lineTo(xOf(u1), yc(u1) - 0.02)
    for (let t = 1; t <= 10; t++) {
      const u = u1 - (t / 10) * (u1 - u0)
      const top = u < s.cabinEnd ? roofLine(u) : yc(u)
      shape.lineTo(xOf(u), top - 0.02)
    }
    const fin = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: false })
    fin.translate(0, 0, -0.007)
    paintParts.push(fin)
  }

  const uMid = (uD0 + uD1) / 2
  const roofMid = roofLine(clamp(uMid + 0.03, s.cabinStart, s.cabinEnd))
  const cabin: CabinInfo = {
    seatX: xOf(uMid + 0.035),
    floorY: yb(0.5) + 0.06,
    dashFrontX: xOf(s.cabinStart) - 0.02,
    dashRearX: xOf(uD0) - 0.04,
    dashTopY: Math.min(ys(uD0) - 0.04, yc(s.cabinStart) + 0.04),
    driverZ: -0.36,
    innerHalfWidth: wTop(uMid) - 0.05,
    doorX: xOf(uMid),
    beltY: ys(uMid),
    roofY: roofMid,
    eyeY: Math.min(roofMid - 0.17, 0.98),
  }

  return {
    body,
    caps,
    bulkheads,
    canopyGlass,
    roof,
    doors,
    wheels,
    headLights,
    headLens,
    tailLights,
    carbon: merge(carbonParts),
    paintedParts: paintParts.length ? merge(paintParts) : null,
    cabin,
    length: L,
    width: s.width,
  }
}

/** Wheel parts with the axle along +Z and the outer face at +Z. */
export function buildWheel(radius: number, width: number, spokes: number) {
  const ri = radius * 0.66
  const tw = width
  const prof = [
    [ri, -tw / 2 + 0.006],
    [radius - 0.045, -tw / 2],
    [radius - 0.012, -tw / 2 + 0.02],
    [radius, -tw / 2 + 0.05],
    [radius, tw / 2 - 0.05],
    [radius - 0.012, tw / 2 - 0.02],
    [radius - 0.045, tw / 2],
    [ri, tw / 2 - 0.006],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const tire = new THREE.LatheGeometry(prof, 40)
  tire.rotateX(Math.PI / 2)

  const shape = new THREE.Shape()
  shape.absarc(0, 0, ri * 0.99, 0, Math.PI * 2, false)
  const gap = 0.16
  for (let k = 0; k < spokes; k++) {
    const a0 = (Math.PI * 2 * k) / spokes + gap
    const a1 = (Math.PI * 2 * (k + 1)) / spokes - gap
    const ai0 = (Math.PI * 2 * k) / spokes + gap * 2.4
    const ai1 = (Math.PI * 2 * (k + 1)) / spokes - gap * 2.4
    const rOut = ri * 0.86
    const rIn = ri * 0.32
    const hole = new THREE.Path()
    hole.absarc(0, 0, rOut, a0, a1, false)
    hole.lineTo(rIn * Math.cos(ai1), rIn * Math.sin(ai1))
    hole.absarc(0, 0, rIn, ai1, ai0, true)
    hole.closePath()
    shape.holes.push(hole)
  }
  const rim = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 28,
  })
  rim.translate(0, 0, tw / 2 - 0.07)
  const barrel = new THREE.CylinderGeometry(ri * 0.985, ri * 0.985, tw * 0.82, 32, 1, true)
  barrel.rotateX(Math.PI / 2)
  const disc = new THREE.CylinderGeometry(ri * 0.8, ri * 0.8, 0.028, 32)
  disc.rotateX(Math.PI / 2)
  disc.translate(0, 0, tw / 2 - 0.15)
  const inner = merge([barrel, disc])
  const caliper = new THREE.BoxGeometry(0.075, ri * 0.55, 0.075)
  caliper.translate(-ri * 0.56, ri * 0.22, tw / 2 - 0.13)
  return { tire, rim: merge([rim]), inner, caliper: merge([caliper]) }
}
