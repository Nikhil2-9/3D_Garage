import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { carPose, fovForAspect, garagePose, makePose } from './layout'
import { CAR_STOPS, GARAGE_STOPS, prefersReducedMotion, scrollStops, store } from '../store'

/**
 * Drives the camera from page scroll. The camera eases toward the pose the
 * scroll position asks for, which gives the smooth feel without a scroll
 * library, and it keeps asking for frames only until it has settled.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const reduce = useMemo(prefersReducedMotion, [])
  const target = useMemo(makePose, [])
  const look = useRef(new THREE.Vector3())
  const first = useRef(true)

  useEffect(() => {
    const onScroll = () => invalidate()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [invalidate])

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const s = store.get()
    const aspect = size.width / Math.max(1, size.height)
    if (s.mode === 'car') carPose(s.carIndex, scrollStops(CAR_STOPS), target)
    else garagePose(scrollStops(GARAGE_STOPS), aspect, target)
    const fov = fovForAspect(target.fov, aspect)

    if (first.current || reduce) {
      first.current = false
      camera.position.copy(target.pos)
      look.current.copy(target.tgt)
      camera.fov = fov
    } else {
      const lambda = s.mode === 'car' ? 2.6 : 3.6
      const k = 1 - Math.exp(-lambda * dt)
      camera.position.lerp(target.pos, k)
      look.current.lerp(target.tgt, k)
      camera.fov += (fov - camera.fov) * k
    }
    camera.lookAt(look.current)
    camera.updateProjectionMatrix()

    const moving =
      camera.position.distanceToSquared(target.pos) > 1e-6 ||
      look.current.distanceToSquared(target.tgt) > 1e-6 ||
      Math.abs(camera.fov - fov) > 0.01
    if (moving) invalidate()
  })

  return null
}
