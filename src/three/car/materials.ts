import * as THREE from 'three'
import type { CarSpec } from '../../content/cars'

/** Materials shared by every car (one shader program each). */
export const shared = {
  glass: new THREE.MeshPhysicalMaterial({
    color: '#11171b',
    metalness: 0.15,
    roughness: 0.03,
    transparent: true,
    opacity: 0.62,
    envMapIntensity: 2.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  }),
  lens: new THREE.MeshPhysicalMaterial({
    color: '#060708',
    metalness: 0.6,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
  }),
  dark: new THREE.MeshStandardMaterial({ color: '#0b0a09', roughness: 0.55, metalness: 0.25 }),
  carbon: new THREE.MeshPhysicalMaterial({
    color: '#0e0e0f',
    roughness: 0.38,
    metalness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  }),
  rubber: new THREE.MeshStandardMaterial({ color: '#0d0d0d', roughness: 0.88 }),
  inner: new THREE.MeshStandardMaterial({ color: '#2b2927', metalness: 0.85, roughness: 0.35 }),
  head: new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2dc').multiplyScalar(2.4), toneMapped: false }),
  tail: new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a18').multiplyScalar(1.7), toneMapped: false }),
  brass: new THREE.MeshStandardMaterial({ color: '#c9a45c', metalness: 1, roughness: 0.28 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: '#1a1917', metalness: 0.8, roughness: 0.4 }),
  carpet: new THREE.MeshStandardMaterial({ color: '#100e0d', roughness: 1 }),
}

export type CarMaterials = ReturnType<typeof carMaterials>

export function carMaterials(spec: CarSpec) {
  const paintParams: THREE.MeshPhysicalMaterialParameters = {
    color: spec.paint,
    metalness: spec.metalness,
    roughness: spec.roughness,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
  }
  const leather = new THREE.Color(spec.interior)
  return {
    paint: new THREE.MeshPhysicalMaterial({ ...paintParams, vertexColors: true }),
    paintPlain: new THREE.MeshPhysicalMaterial(paintParams),
    trim: new THREE.MeshStandardMaterial({ color: leather, roughness: 0.82, side: THREE.BackSide }),
    trimDouble: new THREE.MeshStandardMaterial({ color: leather.clone().multiplyScalar(0.8), roughness: 0.82, side: THREE.DoubleSide }),
    leather: new THREE.MeshStandardMaterial({ color: leather, roughness: 0.58 }),
    rim: new THREE.MeshStandardMaterial({ color: spec.rim, metalness: 0.92, roughness: 0.26 }),
    caliper: new THREE.MeshStandardMaterial({ color: spec.caliper, metalness: 0.45, roughness: 0.4 }),
  }
}
