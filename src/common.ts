import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const chargeMs = 950
export const spells = [
  { name: 'Api Taming Sari', icon: 'api', color: [1, 0.255, 0.022], edge: [1, 0.032, 0.002] },
  { name: 'Petir Sang Kelembai', icon: 'petir', color: [0.11, 1, 0.71], edge: [0.41, 0.07, 1] },
  { name: 'Pusaran Songket', icon: 'songket', color: [1, 0.58, 0.08], edge: [1, 0.21, 0.012] },
  { name: 'Gerbang Gunung Ledang', icon: 'gerbang', color: [0.51, 0.2, 1], edge: [0.07, 0.52, 1] },
  { name: 'Angin Wau Bulan', icon: 'angin', color: [0.16, 0.69, 1], edge: [0.04, 0.81, 0.78] },
  { name: 'Gerhana Nusantara', icon: 'gerhana', color: [1, 0.35, 0.035], edge: [1, 0.015, 0.055] },
]

const loader = new T.TextureLoader()
function texture(name: string, repeat = false) {
  const tex = loader.load(`${import.meta.env.BASE_URL}art/${name}.webp`)
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping
  return { value: tex }
}

export const u = {
  uTime: { value: 0 },
  uFlow: { value: 0 },
  uAge: { value: 99 },
  uPower: { value: 0 },
  uCharge: { value: 0 },
  uFlash: { value: 0 },
  uSpell: { value: 0 },
  uWidth: { value: 1600 },
  uScale: { value: 1 },
  uImpact: { value: new T.Vector2() },
  uAim: { value: new T.Vector2(0, 84) },
  uLampX: { value: 0 },
  uOrigin: { value: new T.Vector2() },
  uZoom: { value: 1 },
  uPixel: { value: 1 },
  uProgress: { value: 0 },
  uLook: { value: new T.Vector2() },
  uGold: { value: new T.Vector3(...spells[0].color) },
  uEdge: { value: new T.Vector3(...spells[0].edge) },
  uSky: texture('mountains'),
  uCourt: texture('pendopo'),
  uNoise: texture('mist', true),
  uWeave: texture('medallion'),
}
export const header = /* glsl */ `
  uniform float uTime, uFlow, uCharge, uPower, uFlash, uAge, uWidth, uScale;
  uniform float uZoom, uPixel, uProgress, uLampX;
  uniform vec2 uOrigin;
  uniform int uSpell;
  uniform vec2 uAim, uLook, uImpact;
  uniform vec3 uGold, uEdge;
  uniform sampler2D uNoise, uWeave;
  const float PI=3.14159265;
  const float TAU=6.28318531;
  mat2 spin(float a){float s=sin(a), c=cos(a); return mat2(c,s,-s,c);}
  float sat(float x){ return clamp(x,0.,1.); }
  float sq(float x){ return x*x; }
  float noiseAt(vec2 p){ return texture2D(uNoise,p).b; }
  float aura(vec2 p){return 1./(1.+dot(p,p));}
`

export function shader(vertex: string, fragment: string, options: T.ShaderMaterialParameters = {}) {
  return new T.ShaderMaterial({
    uniforms: u,
    vertexShader: header + vertex,
    fragmentShader: header + fragment,
    ...options,
  })
}

export const light = {
  transparent: true,
  blending: T.AdditiveBlending,
  side: T.DoubleSide,
  depthWrite: false,
  forceSinglePass: true,
}
export const basicVertex = /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`

// Batch rigid ornaments with the same finish into a single draw call.
export function batchDetails(root: T.Group, material: T.Material) {
  const parts: T.Mesh[] = []
  const shapes: T.BufferGeometry[] = []
  for (const obj of root.children) {
    if (obj instanceof T.Mesh && obj.material === material) {
      parts.push(obj)
      obj.updateMatrix()
      const g = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry
      shapes.push(g.applyMatrix4(obj.matrix))
    }
  }
  if (parts.length < 2) return
  root.remove(...parts)
  root.add(new T.Mesh(mergeGeometries(shapes), material))
  shapes.forEach((g) => g.dispose())
}
