import '@fontsource/cinzel/latin-600.css'
import '@fontsource/cinzel/latin-700.css'
import '@fontsource-variable/manrope/index.css'
import './style.css'
import { spells } from './common'

const paths = {
  settings: '<path d="M4 6h4m4 0h8M4 12h10m4 0h2M4 18h3m4 0h9"/><circle cx="10" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  center: '<circle cx="12" cy="12" r="7"/><path d="M2 12h5m10 0h5M12 2v5m0 10v5"/><circle cx="12" cy="12" r="1"/>',
  reset: '<path d="M3 5v6h6M3 11a9 9 0 1 1 2 7"/>',
  photo: '<path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="4"/>',
  camera: '<rect x="2" y="5" width="14" height="14" rx="3"/><path d="m16 10 6-3.5v11L16 14"/>',
  sound: '<path d="M3 9v6h4l5 4.5v-15L7 9zM16 8.7a5 5 0 0 1 0 6.6M19 5.5a9 9 0 0 1 0 13"/>',
  mute: '<path d="M3 9v6h4l5 4.5v-15L7 9zM17 10l5 5m0-5-5 5"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  shrink: '<path d="M4 9h5V4m6 0v5h5m0 6h-5v5m-6 0v-5H4"/>',
  book: '<path d="M12 6q-4-3-10-1v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  move: '<path d="M2 12h20M12 2v20M9 5l3-3 3 3m4 4 3 3-3 3m-4 4-3 3-3-3m-4-4-3-3 3-3"/>',
  click:
    '<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M5 11h14M12 2v9"/><path fill="currentColor" d="M11 3Q6 3 6 10h5Z"/>',
  charge:
    '<circle cx="12" cy="12" r="9" stroke-dasharray="42 3 3 3 3 3"/><path fill="currentColor" stroke-width=".75" d="M13 5.8 8 13h3l-.5 5.5L16 11h-3.5z"/>',
  hand: '<path d="M7.5 14V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8C19 23 11 24 7 19l-4-6c-1-2 1.5-3.5 3-1Z"/>',
}
type Icon = keyof typeof paths
const icon = (id: Icon) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[id]}</svg>`
export const get = (id: string) => document.getElementById(id)!
document.querySelectorAll<HTMLElement>('i[data-icon]').forEach((el) => {
  el.outerHTML = icon(el.dataset.icon as Icon)
})
export const guide = document.querySelector('dialog')!
export function closePanel() {
  guide.close()
  for (const id of ['guide', 'settings']) get(id).setAttribute('aria-expanded', 'false')
}
function showPanel(settings: boolean) {
  get('help-page').hidden = settings
  get('options-page').hidden = !settings
  get('help-tab').setAttribute('aria-pressed', String(!settings))
  get('settings-tab').setAttribute('aria-pressed', String(settings))
  get('guide').setAttribute('aria-expanded', String(!settings))
  get('settings').setAttribute('aria-expanded', String(settings))
  if (!guide.open) guide.show()
  guide.scrollTop = 0
}
for (const id of ['settings', 'guide']) {
  const button = get(id)
  button.onclick = () => {
    if (button.getAttribute('aria-expanded') === 'true') closePanel()
    else showPanel(id === 'settings')
  }
}
get('help-tab').onclick = () => showPanel(false)
get('settings-tab').onclick = () => showPanel(true)
get('close').onclick = closePanel
document.addEventListener('pointerdown', (e) => {
  if (!guide.open || (e.target as Element).closest('#panel, #settings, #guide')) return
  closePanel()
  // A tap outside the panel dismisses it without also starting a cast.
  if (e.target === get('scene')) e.stopPropagation()
}, true)
document.addEventListener('focusin', (e) => {
  if (guide.open && !(e.target as Element).closest('#panel, #settings, #guide')) closePanel()
})

let hintTimer = 0
export function toggleHud() {
  closePanel()
  const hidden = document.body.classList.toggle('clean')
  get('restore').hidden = !hidden
  document.body.classList.remove('filming')
  clearTimeout(hintTimer)
  if (hidden) {
    hintTimer = window.setTimeout(() => document.body.classList.add('filming'), 2600)
  }
}
get('hide').onclick = get('clean').onclick = get('restore').onclick = toggleHud

export function highlightChoice(group: 'quality' | 'view', value: string) {
  get(group).querySelectorAll('button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset[group] === value))
  })
}

export const cards = spells.map(({ name, icon }, i) => {
  const card = document.createElement('button')
  card.className = 'ability'
  card.setAttribute('aria-label', `${i + 1} ${name}`)
  card.setAttribute('aria-keyshortcuts', String(i + 1))
  card.setAttribute('aria-pressed', String(i === 0))
  card.innerHTML = `<div class="tile"><img alt="" draggable="false" src="${import.meta.env.BASE_URL}art/${icon}.webp"><kbd>${i + 1}</kbd></div><span class="tooltip">${name}</span>`
  get('abilities').append(card)
  return card
})
export function highlight(index: number) {
  get('current').textContent = spells[index].name
  cards.forEach((c, i) => c.setAttribute('aria-pressed', String(index === i)))
}
export function showSound(enabled: boolean) {
  const el = get('sound')
  el.title = enabled ? 'Mute sound' : 'Enable sound'
  el.setAttribute('aria-label', el.title)
  el.title += ' (M)'
  el.setAttribute('aria-pressed', String(enabled))
  el.innerHTML = icon(enabled ? 'sound' : 'mute')
}
const expand = get('expand')
const smallExpand = get('mobile-fullscreen')
if (!document.fullscreenEnabled) expand.hidden = smallExpand.hidden = true
smallExpand.onclick = () => {
  closePanel()
  expand.click()
}
expand.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('Fullscreen is unavailable in this browser.')
  }
}
document.addEventListener('fullscreenchange', () => {
  expand.title = document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'
  expand.setAttribute('aria-label', expand.title)
  expand.innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand')
  smallExpand.innerHTML = expand.innerHTML + expand.title
})

let timeout = 0
export function notify(text: string, ms = 3800) {
  clearTimeout(timeout)
  const el = get('message')
  el.textContent = text
  el.hidden = !text
  if (ms) timeout = window.setTimeout(() => (el.hidden = true), ms)
}
let previous = ''
export function showMode(mode: 'Mouse' | 'Touch' | 'Webcam', gesture?: string) {
  const status = gesture || mode + ' Mode'
  if (previous === status) return
  previous = status
  get('mode').lastElementChild!.textContent = status
  const instructions = get('instructions')
  if (mode === 'Webcam') {
    instructions.innerHTML = `<span>${icon('hand')}Open palm to charge</span><b></b><span>Fist to cast</span>`
  } else {
    const touch = mode === 'Touch'
    instructions.innerHTML = `<span>${icon('move')}${touch ? 'Drag' : 'Move'} to aim</span><b></b><span>${icon(touch ? 'hand' : 'click')}${touch ? 'Tap' : 'Click'} to cast</span><b></b><span>${icon('charge')}Hold to charge</span>`
  }
}
export function cameraLabel(state: 'off' | 'pending' | 'active') {
  const label =
    state === 'off' ? 'Enable Webcam Hands' : state === 'active' ? 'Disable Webcam Hands' : 'Cancel Webcam'
  const el = get('webcam')
  el.title = label
  el.setAttribute('aria-pressed', String(state !== 'off'))
  el.setAttribute('aria-label', label)
  el.lastElementChild!.textContent = label
  document.body.dataset.camera = state
}
