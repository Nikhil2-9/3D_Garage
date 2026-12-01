import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { CARS } from '../../content/cars'
import { CAR_YAW, carPosition, getBuild } from '../layout'
import { buildWheel } from './buildCar'
import { carMaterials, shared } from './materials'
import { Interior, seatGeometry } from './Interior'
import { enterCar, prefersReducedMotion, store, useStore } from '../../store'

const OPEN_ANGLE = 1.2 // ~69°, scissor lift
const TILT = 0.13 // outward lean of an open door
const OPEN_SECONDS = 1.15

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const Y = new THREE.Vector3(0, 1, 0)

export function Car({ index }: { index: number }) {
  const spec = CARS[index]
  const build = useMemo(() => getBuild(index), [index])
  const wheel = useMemo(() => buildWheel(spec.shape.wheelR, 0.3, spec.spokes), [spec])
  const mats = useMemo(() => carMaterials(spec), [spec])
  const seats = useMemo(() => seatGeometry(build.cabin), [build])
  const selected = useStore((s) => s.mode === 'car' && s.carIndex === index)
  const invalidate = useThree((s) => s.invalidate)
  const reduce = useMemo(prefersReducedMotion, [])

  const doorRefs = useRef<(THREE.Group | null)[]>([])
  const open = useRef(0)

  useFrame((_, dt) => {
    const st = store.get()
    const target = st.mode === 'car' && st.carIndex === index ? 1 : 0
    if (open.current === target) return
    const step = reduce ? 1 : Math.min(dt, 0.05) / OPEN_SECONDS
    open.current = target > open.current ? Math.min(target, open.current + step) : Math.max(target, open.current - step)
    const e = easeInOut(open.current)
    doorRefs.current.forEach((g, k) => {
      if (!g) return
      g.rotation.set(build.doors[k].side * TILT * e, 0, -OPEN_ANGLE * e)
    })
    invalidate()
  })

  // four wheels per car as instances: one draw call per wheel part
  const tire = useRef<THREE.InstancedMesh>(null)
  const rim = useRef<THREE.InstancedMesh>(null)
  const inner = useRef<THREE.InstancedMesh>(null)
  const caliper = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const sc = new THREE.Vector3()
    const meshes = [tire.current, rim.current, inner.current, caliper.current]
    build.wheels.forEach((w, k) => {
      q.setFromAxisAngle(Y, w.side === 1 ? 0 : Math.PI)
      sc.set(1, 1, w.width / 0.3)
      m.compose(w.position, q, sc)
      meshes.forEach((mesh) => mesh?.setMatrixAt(k, m))
    })
    meshes.forEach((mesh) => {
      if (!mesh) return
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    })
  }, [build])

  const hit = useMemo(() => {
    const g = new THREE.BoxGeometry(build.length, 1.3, build.width)
    g.translate(0, 0.65, 0)
    return g
  }, [build])
  const hitMat = useMemo(() => new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), [])

  const onOver = (e: ThreeEvent<PointerEvent>) => {
    if (store.get().mode !== 'garage') return
    e.stopPropagation()
    store.set({ hovered: index })
    document.body.style.cursor = 'pointer'
    invalidate()
  }
  const onOut = () => {
    if (store.get().hovered === index) store.set({ hovered: null })
    document.body.style.cursor = ''
    invalidate()
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (store.get().mode !== 'garage' || e.delta > 6) return
    e.stopPropagation()
    document.body.style.cursor = ''
    enterCar(index)
  }

  return (
    <group position={carPosition(index)} rotation-y={CAR_YAW}>
      <mesh geometry={build.body} material={mats.paint} />
      <mesh geometry={build.body} material={mats.trim} />
      <mesh geometry={build.caps} material={shared.dark} />
      <mesh geometry={build.bulkheads} material={mats.trimDouble} />
      {build.roof && (
        <>
          <mesh geometry={build.roof} material={mats.paint} />
          <mesh geometry={build.roof} material={mats.trim} />
        </>
      )}
      <mesh geometry={build.canopyGlass} material={shared.glass} renderOrder={2} />

      {build.doors.map((d, k) => (
        <group
          key={d.side}
          position={d.hinge}
          ref={(el) => {
            doorRefs.current[k] = el
          }}
        >
          <mesh geometry={d.panel} material={mats.paint} />
          <mesh geometry={d.panel} material={mats.trim} />
          <mesh geometry={d.mirror} material={mats.paintPlain} />
          <mesh geometry={d.glass} material={shared.glass} renderOrder={2} />
        </group>
      ))}

      <instancedMesh ref={tire} args={[wheel.tire, shared.rubber, 4]} />
      <instancedMesh ref={rim} args={[wheel.rim, mats.rim, 4]} />
      <instancedMesh ref={inner} args={[wheel.inner, shared.inner, 4]} />
      <instancedMesh ref={caliper} args={[wheel.caliper, mats.caliper, 4]} />

      <mesh geometry={build.headLens} material={shared.lens} />
      <mesh geometry={build.headLights} material={shared.head} />
      <mesh geometry={build.tailLights} material={shared.tail} />
      <mesh geometry={build.carbon} material={shared.carbon} />
      {build.paintedParts && <mesh geometry={build.paintedParts} material={mats.paintPlain} />}
      <mesh geometry={seats} material={mats.leather} />
      {selected && <Interior spec={spec} cabin={build.cabin} mats={mats} />}

      <mesh geometry={hit} material={hitMat} onPointerOver={onOver} onPointerOut={onOut} onClick={onClick} />
    </group>
  )
}
