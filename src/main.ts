import {
  cameraLabel, cards, closePanel, get, guide, highlight, highlightChoice, notify, showMode, showSound, toggleHud,
} from './hud'
import { createStage, type Quality, type View } from './stage'
import { chargeMs, spells } from './common'
import { handTracker, type Gesture } from './hands'
import { Sound } from './audio'

const canvas = get('scene') as HTMLCanvasElement
const stage = createStage(canvas)
const sound = new Sound()
let selected = 0
let activePointer: number | null = null
let idleTimer = 0
let chargeStart = 0
let gesture: Gesture | undefined
let webcam = false
let pan = 0
let input: 'Mouse' | 'Touch' = matchMedia('(pointer: coarse)').matches ? 'Touch' : 'Mouse'
showMode(input)

function charge(on: boolean) {
  if (on === !!chargeStart) return
  chargeStart = on ? performance.now() : 0
  stage.charge(chargeStart)
  if (on) sound.charge()
  else sound.release()
}
function cast(index = selected) {
  const energy = chargeStart ? Math.min(1, (performance.now() - chargeStart) / chargeMs) : 0
  selected = index
  highlight(index)
  stage.select(index)
  stage.cast(energy)
  charge(false)
  sound.cast(index, energy, pan)
}
function returnWhenIdle() {
  clearTimeout(idleTimer)
  idleTimer = window.setTimeout(() => {
    if (activePointer === null && !gesture) {
      pan = 0
      stage.reset()
    }
  }, 3200)
}
function pointerAim(event: PointerEvent) {
  if (guide.open || gesture || !event.isPrimary) return
  pan = (event.clientX / innerWidth - 0.5) * 1.3
  input = event.pointerType === 'touch' ? 'Touch' : 'Mouse'
  if (!webcam) showMode(input)
  stage.move(event.clientX / innerWidth, event.clientY / innerHeight)
  returnWhenIdle()
}
canvas.addEventListener('pointermove', pointerAim)
canvas.addEventListener('pointerdown', (event) => {
  if (gesture || activePointer !== null || event.button !== 0 || !event.isPrimary) return
  activePointer = event.pointerId
  canvas.setPointerCapture(activePointer)
  pointerAim(event)
  charge(true)
})
canvas.addEventListener('pointerup', (event) => {
  if (event.pointerId !== activePointer) return
  activePointer = null
  pointerAim(event)
  cast()
})
function cancelPointer() {
  activePointer = null
  charge(false)
  returnWhenIdle()
}
canvas.addEventListener('pointercancel', (event) => {
  if (event.pointerId === activePointer) cancelPointer()
})
canvas.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === activePointer) cancelPointer()
})
canvas.oncontextmenu = (e) => e.preventDefault()
window.addEventListener('blur', cancelPointer)
function recenter() {
  closePanel()
  cancelPointer()
  pan = 0
  stage.reset()
}
get('center').onclick = recenter
get('reset').onclick = () => {
  recenter()
  selected = 0
  highlight(selected)
  highlightChoice('view', 'court')
  stage.restart()
  notify('Scene reset', 960)
}
get('quality').querySelectorAll('button').forEach((button) => {
  const quality = button.dataset.quality as Quality
  button.onclick = () => {
    stage.setQuality(quality)
    highlightChoice('quality', quality)
  }
})
get('view').querySelectorAll('button').forEach((button) => {
  const view = button.dataset.view as View
  button.onclick = () => {
    recenter()
    stage.setView(view)
    highlightChoice('view', view)
  }
})
const photo = get('photo') as HTMLButtonElement
photo.onclick = async () => {
  if (photo.disabled) return
  photo.disabled = true
  try {
    const name = spells[selected].icon
    const blob = await stage.snapshot()
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `silat-${name}-${Date.now()}.png`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 15000)
    notify('Snapshot saved', 1400)
  } catch {
    notify('Could not save the image. Try again at a smaller window size.')
  } finally {
    photo.disabled = false
  }
}

window.addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return
  const key = e.key.toLowerCase()
  if (key === 'escape') {
    if (guide.open) closePanel()
    else if (document.body.classList.contains('clean')) toggleHud()
    return
  }
  if (key === '?') {
    if (document.body.classList.contains('clean')) toggleHud()
    get('guide').click()
    return
  }
  if (key === 'h') return toggleHud()
  const shortcut = { p: 'photo', r: 'reset', c: 'center', m: 'sound' }[key]
  if (shortcut) get(shortcut).click()
  if (!guide.open && /^[1-6]$/.test(e.key)) cast(Number(e.key) - 1)
})
cards.forEach((card, i) => {
  card.onclick = () => {
    if (!gesture) {
      pan = 0
      stage.reset(true)
    }
    cast(i)
  }
})
get('sound').onclick = () => {
  sound.toggle()
  showSound(sound.enabled)
}

const reads: Record<Gesture, string> = {
  'Open Palm': 'Open Palm · Charging',
  Fist: 'Fist · Burst',
  Pinch: 'Pinch · Vortex',
  'Two-Hand Spread': 'Two Hands · Portal',
  'Peace Sign': 'Peace · Eclipse',
  Aiming: 'Hand · Aiming',
}
const toggle = handTracker(get('skeleton') as HTMLCanvasElement, {
  state(status, reason) {
    cameraLabel(status)
    webcam = status === 'active'
    if (webcam) {
      showMode('Webcam', 'Looking for hands')
      notify('Show your palm to aim and charge.', 2600)
    } else {
      showMode(input)
      if (status === 'pending') notify('Connecting webcam and hand tracking…', 0)
      else notify(reason ?? '')
    }
  },
  frame(frame) {
    if (!frame || guide.open) {
      if (gesture) {
        gesture = undefined
        charge(false)
        returnWhenIdle()
        showMode('Webcam', 'Looking for hands')
      }
      return
    }
    if (activePointer !== null) return
    if (!gesture) notify('')
    pan = Math.max(-1, Math.min(1, (frame.x - 0.5) * 1.3))
    stage.move(frame.x, frame.y)
    const pose = frame.gesture
    if (pose !== gesture) {
      gesture = pose
      showMode('Webcam', reads[pose])
      if (pose === 'Fist') cast()
      else if (pose === 'Pinch') cast(2)
      else if (pose === 'Two-Hand Spread') cast(3)
      else if (pose === 'Peace Sign') cast(5)
    }
    charge(pose === 'Open Palm')
  },
})
get('webcam').onclick = () => {
  sound.unlock()
  void toggle()
}
