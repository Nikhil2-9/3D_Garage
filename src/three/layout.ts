import * as THREE from 'three'
import { CARS } from '../content/cars'
import { buildCar, type CarBuild } from './car/buildCar'

/** World layout: one corridor along +X, cars parked along the back wall. */
export const BAY = 8
/** Yaw that turns a car's nose toward the camera and to the left (3/4 front view, driver door visible). */
export const CAR_YAW = Math.atan2(-0.83, -0.55)
export const SHUTTER_X = -7
export const WALL_Z = -4.4
export const CEIL_Y = 4.6
export const FRONT_Z = 11
export const HALL_START = SHUTTER_X
export const HALL_END = (CARS.length - 1) * BAY + 8

export const carPosition = (i: number) => new THREE.Vector3(i * BAY, 0, 0)

const builds = new Map<number, CarBuild>()
export function getBuild(i: number): CarBuild {
  let b = builds.get(i)
  if (!b) {
    b = buildCar(CARS[i].shape)
    builds.set(i, b)
  }
  return b
}

export interface Pose {
  pos: THREE.Vector3
  tgt: THREE.Vector3
  fov: number
}

export const makePose = (): Pose => ({ pos: new THREE.Vector3(), tgt: new THREE.Vector3(), fov: 30 })

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
/** Zero velocity at both ends: the camera settles on every stop. */
const dwell = (f: number) => f - Math.sin(2 * Math.PI * f) / (2 * Math.PI)

function lerpPose(a: Pose, b: Pose, t: number, out: Pose) {
  out.pos.lerpVectors(a.pos, b.pos, t)
  out.tgt.lerpVectors(a.tgt, b.tgt, t)
  out.fov = a.fov + (b.fov - a.fov) * t
}

const tmpA = makePose()
const tmpB = makePose()

function introPose(out: Pose, portrait: boolean) {
  out.pos.set(-12.8, 1.6, portrait ? 2.0 : 2.4)
  out.tgt.set(0, 1.2, 1.0)
  out.fov = 36
}

function bayPose(i: number, out: Pose, portrait: boolean) {
  const x = i * BAY
  if (portrait) {
    out.pos.set(x + 0.3, 2.5, 7.8)
    out.tgt.set(x, -0.15, 0)
    out.fov = 30
  } else {
    out.pos.set(x + 0.4, 1.75, 10.8)
    out.tgt.set(x - 1.55, 0.55, 0)
    out.fov = 29
  }
}

function endPose(out: Pose) {
  const x = (CARS.length - 1) * BAY
  out.pos.set(x + 6, 3.0, 9.6)
  out.tgt.set(x - 8, 0.4, -1.2)
  out.fov = 34
}

/** Camera pose for a garage scroll position `p` in stops (0 intro … 7 last bay … 8 viewing). */
export function garagePose(p: number, aspect: number, out: Pose) {
  const portrait = aspect < 1
  const last = CARS.length
  if (p <= 1) {
    introPose(tmpA, portrait)
    bayPose(0, tmpB, portrait)
    lerpPose(tmpA, tmpB, easeInOut(Math.max(0, p)), out)
  } else if (p < last) {
    const i = Math.floor(p - 1)
    const f = p - 1 - i
    bayPose(i, tmpA, portrait)
    bayPose(i + 1, tmpB, portrait)
    lerpPose(tmpA, tmpB, dwell(f), out)
  } else {
    bayPose(last - 1, tmpA, portrait)
    endPose(tmpB)
    lerpPose(tmpA, tmpB, easeInOut(Math.min(1, p - last)), out)
  }
}

interface CarPath {
  pos: THREE.CatmullRomCurve3
  tgt: THREE.CatmullRomCurve3
  fov: number[]
}

const paths = new Map<number, CarPath>()

/** Interior tour for car `i`: door view → step in → cockpit → console → top view. */
function carPath(i: number): CarPath {
  let p = paths.get(i)
  if (p) return p
  const c = getBuild(i).cabin
  const L = (x: number, y: number, z: number) =>
    new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), CAR_YAW).add(carPosition(i))
  const z = c.driverZ
  const pos = [
    L(c.doorX + 3.4, 2.0, -5.8), // outside, doors up
    L(c.seatX - 0.55, 1.4, -1.75), // behind the open door, looking in
    L(c.seatX - 0.08, c.eyeY, z), // driver's eye
    L(c.seatX - 0.04, c.eyeY + 0.02, z + 0.06), // glance at the console
    L(3.8, 3.9, -4.4), // high front three-quarter
  ]
  const tgt = [
    L(c.doorX - 0.5, 0.75, -0.2),
    L(c.seatX + 0.4, 0.55, 0),
    L(c.seatX + 2.2, c.eyeY - 0.22, z * 0.7),
    L(c.seatX + 0.6, c.floorY + 0.36, 0.32),
    L(0, 0.35, 0),
  ]
  p = {
    pos: new THREE.CatmullRomCurve3(pos, false, 'centripetal'),
    tgt: new THREE.CatmullRomCurve3(tgt, false, 'centripetal'),
    fov: [34, 50, 66, 60, 38],
  }
  paths.set(i, p)
  return p
}

/** Camera pose inside car `i` at interior scroll position `u` (0 … 4). */
export function carPose(i: number, u: number, out: Pose) {
  const path = carPath(i)
  const stops = path.fov.length - 1
  const cu = Math.min(Math.max(u, 0), stops)
  const k = Math.min(Math.floor(cu), stops - 1)
  const t = (k + dwell(cu - k)) / stops
  path.pos.getPoint(t, out.pos)
  path.tgt.getPoint(t, out.tgt)
  const f = dwell(cu - k)
  out.fov = path.fov[k] + (path.fov[k + 1] - path.fov[k]) * f
}

/** Vertical FOV that keeps roughly the same horizontal framing on narrow screens. */
export function fovForAspect(fov: number, aspect: number) {
  const ref = 1.45
  if (aspect >= ref) return fov
  const t = (Math.tan((fov * Math.PI) / 360) * ref) / aspect
  return Math.min((2 * Math.atan(t) * 180) / Math.PI, 78)
}
