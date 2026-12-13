import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { u, spells, chargeMs } from './common'
import { courtyard } from './court'
import { effects, handTrail } from './effects'
import { ambientEmbers, lamps } from './pelita'
import { standards } from './textiles'

export type Quality = 'auto' | 'low' | 'med' | 'high'
export type View = 'court' | 'close'

export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1
  const camera = new T.PerspectiveCamera((2 * Math.atan(450 / 1150) * 180) / Math.PI, 1, 1, 3200)
  camera.position.z = 1150
  const scene = new T.Scene()
  const fx = effects()
  const lights = lamps()
  const trail = handTrail()
  const banners = standards()
  scene.add(courtyard(), banners, lights, ambientEmbers(), trail.trail, fx.root, fx.pulse)
  const composer = new EffectComposer(renderer)
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.075, 0.12, 1.04)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const target = new T.Vector2()
  const base = new T.Vector2()
  const aim = u.uAim.value, look = u.uLook.value, origin = u.uOrigin.value
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let quality: Quality = 'auto'
  let view: View = 'court'
  let pixelRatio = 1, adaptive = 1, frames = 0, cost = 0
  let chargeStart = 0, moving = false

  // The composer uses physical pixels. Keep the canvas size in CSS independent
  // so a capture can temporarily supersample without changing the layout.
  function resolution(ratio: number, capture = false) {
    const w = innerWidth, h = innerHeight
    const scale = capture ? ratio : ratio * adaptive
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setDrawingBufferSize(w, h, ratio)
    }
    const width = Math.floor(w * scale), height = Math.floor(h * scale)
    composer.setSize(width, height)
    u.uPixel.value = height / 900
    bloom.enabled = capture || (quality !== 'low' && adaptive > 0.62)
    const blurScale = capture || quality === 'high' ? 0.72 : 0.53
    bloom.setSize(width * blurScale, height * blurScale)
    fx.detail(capture || (quality !== 'low' && adaptive > 0.74))
    frames = cost = 0
  }
  function setQuality(level: Quality) {
    quality = level
    const cap = { low: 0.85, med: 1.25, high: 2.25, auto: 2 }[level]
    const budget = { low: 880000, med: 1750000, high: 4000000, auto: 2800000 }[level]
    pixelRatio = Math.min(Math.max(devicePixelRatio, level === 'high' ? 1.5 : 1), cap,
      Math.sqrt(budget / (innerWidth * innerHeight)))
    adaptive = 1
    resolution(pixelRatio)
  }
  function profile(ms: number) {
    if (quality !== 'auto' || ms <= 0 || ms > 550 || document.hidden) return
    cost += ms
    if (++frames < 40) return
    const mean = cost / frames
    const floor = Math.min(1, Math.max(0.5, 0.8 / pixelRatio))
    const next = mean > 31 ? Math.max(floor, adaptive - 0.15)
      : mean < 18 ? Math.min(1, adaptive + 0.075) : adaptive
    if (next !== adaptive) {
      adaptive = next
      resolution(pixelRatio)
    }
    frames = cost = 0
  }
  function resize() {
    const w = innerWidth, h = innerHeight
    u.uWidth.value = (w / h) * 900
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    base.y = w < h ? 53 : Math.max(87, Math.min(109, 132000 / h - 76))
    aim.copy(base)
    target.copy(base)
    trail.clear(base)
    setQuality(quality)
  }
  window.addEventListener('resize', resize)
  resize()
  function select(index: number) {
    bloom.strength = [0.087, 0.22, 0.096, 0.126, 0.17, 0.103][index]
    fx.select(index)
    u.uSpell.value = index
    u.uGold.value.fromArray(spells[index].color)
    u.uEdge.value.fromArray(spells[index].edge)
  }
  select(0)
  let previous = performance.now()
  function tick(now: number) {
    profile(now - previous)
    const dt = Math.max(0.001, Math.min(0.083, (now - previous) / 1000))
    previous = now
    const time = (u.uTime.value += dt)
    const progress = chargeStart ? T.MathUtils.clamp((now - chargeStart) / chargeMs, 0, 1) : 0
    u.uProgress.value = progress
    const charge = (u.uCharge.value = T.MathUtils.damp(u.uCharge.value, progress, chargeStart ? 12 : 7, dt))
    u.uFlow.value += dt * (1 + charge * 1.45)
    const age = (u.uAge.value += dt)
    const flash = (u.uFlash.value = Math.exp(-age * 5.2))
    aim.lerp(target, 1 - Math.exp(-dt * (moving ? 22 : 7.5)))
    const motion = reducedMotion.matches ? 0 : 1
    look.x = T.MathUtils.damp(look.x, motion * (aim.x / u.uWidth.value) * 2, 4, dt)
    look.y = T.MathUtils.damp(look.y, motion * (aim.y - base.y) / 450, 4, dt)

    // Pivot about the casting point. The projected landscape shares this
    // transform with the real camera, including the damped recoil on release.
    const kick = motion * flash * (0.25 + u.uPower.value * 0.75)
    const closeUp = Math.min(1.22, Math.max(1.105, u.uWidth.value / 565))
    const zoom = (view === 'court' ? 1 : closeUp) + motion * charge * 0.035 - kick * 0.054
    camera.zoom = T.MathUtils.damp(camera.zoom, zoom, 8, dt)
    u.uZoom.value = camera.zoom
    origin.set(kick * Math.sin(age * 42) * 4, base.y * (1 - 1 / camera.zoom) + kick * Math.sin(age * 31) * 7)
    camera.position.set(origin.x, origin.y, 1150)
    camera.updateProjectionMatrix()

    const scale = Math.min(1, u.uWidth.value / 560) * Math.min(1, innerHeight / 430)
    u.uScale.value = scale * (1 + charge * 0.065 + flash * 0.18)
    trail.update(aim, time, moving)
    fx.pulse.position.set(u.uImpact.value.x, u.uImpact.value.y, 0)
    fx.pulse.scale.setScalar(u.uScale.value * (0.86 + u.uPower.value * 0.48))
    fx.root.position.set(aim.x, aim.y + 4 * Math.sin(time * 1.54), 0)
    fx.root.scale.setScalar(u.uScale.value)
    fx.keris.rotation.y = Math.sin(time * 0.84) * 0.29 + look.x * 0.41
    fx.keris.rotation.z = 0.048 * Math.cos(time * 1.14) - 0.05 * look.x
    fx.pulse.visible = age < 1.36
    u.uLampX.value = u.uWidth.value * 0.348 / Math.sqrt(camera.zoom)
    lights.visible = u.uWidth.value > 1000
    if (lights.visible) {
      lights.children.forEach((lamp, i) => {
        lamp.position.set((i ? 1 : -1) * u.uLampX.value - look.x * 21, -169 - look.y * 8, 90)
      })
    }
    banners.visible = u.uWidth.value > 1080
    if (banners.visible) {
      banners.children.forEach((banner, i) => {
        banner.position.set((i ? 1 : -1) * (u.uWidth.value * 0.5 - 73 + (camera.zoom - 1) * 195) - look.x * 22, 0, -32)
      })
    }
    composer.render()
  }
  renderer.setAnimationLoop(tick)

  function reset(immediate = false) {
    moving = false
    target.copy(base)
    if (immediate) {
      aim.copy(base)
      trail.clear(base)
    }
  }
  async function snapshot() {
    // Finish applying any input received between frames (e.g. R followed by P).
    await new Promise(requestAnimationFrame)
    const ratio = Math.min(2.5, Math.max(1.5, devicePixelRatio),
      Math.sqrt(4200000 / (innerWidth * innerHeight)), 4096 / Math.max(innerWidth, innerHeight))
    return new Promise<Blob>((resolve, reject) => {
      try {
        resolution(ratio, true)
        composer.render()
        // toBlob copies the current frame before returning. Restore normal
        // rendering immediately, without retaining a drawing buffer every frame.
        canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('PNG export failed')), 'image/png')
      } finally {
        resolution(pixelRatio)
        composer.render()
        previous = performance.now()
      }
    })
  }
  return {
    select, reset, setQuality, snapshot,
    setView(next: View) {
      view = next
      reset()
    },
    move(x: number, y: number) {
      moving = true
      target.set((x - 0.5) * u.uWidth.value, (0.5 - y) * 900).divideScalar(camera.zoom).add(origin)
    },
    charge(start: number) {
      chargeStart = start
    },
    cast(energy: number) {
      u.uImpact.value.copy(target)
      aim.copy(target)
      u.uPower.value = energy
      chargeStart = 0
      u.uAge.value = 0
    },
    restart() {
      reset(true)
      view = 'court'
      camera.zoom = 1
      look.set(0, 0)
      origin.set(0, 0)
      chargeStart = u.uCharge.value = u.uProgress.value = 0
      u.uTime.value = u.uFlow.value = u.uPower.value = 0
      u.uAge.value = 99
      select(0)
    },
  }
}
