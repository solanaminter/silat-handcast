import type { HandLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'

export type Gesture = 'Open Palm' | 'Fist' | 'Pinch' | 'Two-Hand Spread' | 'Peace Sign' | 'Aiming'
export type HandFrame = { gesture: Gesture; x: number; y: number }
type Point = Pick<NormalizedLandmark, 'x' | 'y'>
type TrackerEvents = {
  state: (status: 'off' | 'pending' | 'active', reason?: string) => void
  frame: (frame: HandFrame | null) => void
}

export function recognize(hands: Point[][], aspect: number): HandFrame | null {
  if (!hands.length) return null
  const h = hands[0]
  const dist = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const size = dist(h[0], h[9])
  const palm = (p: Point[]) => ({
    x: 1 - (p[5].x + p[17].x + p[0].x) / 3,
    y: (p[0].y + p[5].y + p[17].y) / 3,
  })
  const center = palm(h)
  if (hands[1]) {
    const other = palm(hands[1])
    if (dist(other, center) > 1.65 * Math.max(size, dist(hands[1][0], hands[1][9]))) {
      return { gesture: 'Two-Hand Spread', x: (center.x + other.x) / 2, y: (center.y + other.y) / 2 }
    }
  }
  const out = [8, 12, 16, 20].map((i) => dist(h[0], h[i]) > dist(h[0], h[i - 2]) + size * 0.17)
  const [index, middle, ring, little] = out
  let gesture: Gesture = 'Aiming'
  if (!out.some(Boolean)) gesture = 'Fist'
  else if (dist(h[4], h[8]) < size * 0.34) {
    return { gesture: 'Pinch', x: 1 - (h[4].x + h[8].x) / 2, y: (h[4].y + h[8].y) / 2 }
  } else if (index && middle && !ring && !little) gesture = 'Peace Sign'
  else if (out.filter(Boolean).length >= 3) gesture = 'Open Palm'
  return { gesture, ...center }
}

export function handTracker(canvas: HTMLCanvasElement, events: TrackerEvents) {
  const video = document.createElement('video')
  video.playsInline = true
  video.muted = true
  const ctx = canvas.getContext('2d')!
  let detector: HandLandmarker | undefined
  let connections: { start: number; end: number }[] = []
  let stream: MediaStream | undefined
  let epoch = 0,
    raf = 0,
    timer = 0,
    running = false
  let stable: Gesture | undefined,
    candidate: Gesture | undefined,
    count = 0
  let lastScan = 0,
    lastHit = 0,
    lastVideoTime = -1

  function draw(hands: NormalizedLandmark[][]) {
    const ratio = Math.min(2, devicePixelRatio)
    const width = Math.round(innerWidth * ratio),
      height = Math.round(innerHeight * ratio)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    ctx.shadowColor = '#ffb625'
    ctx.shadowBlur = 7
    ctx.lineWidth = 1.55
    ctx.strokeStyle = '#ffe186b6'
    ctx.fillStyle = '#fff0ab'
    for (const hand of hands) {
      const pts = hand.map((p) => ({ x: (1 - p.x) * innerWidth, y: p.y * innerHeight }))
      ctx.beginPath()
      for (const { start, end } of connections) {
        ctx.moveTo(pts[start].x, pts[start].y)
        ctx.lineTo(pts[end].x, pts[end].y)
      }
      ctx.stroke()
      for (const p of pts) {
        ctx.beginPath()
        ctx.arc(p.x, p.y, 2.7, 0, 2 * Math.PI)
        ctx.fill()
      }
    }
  }

  function stop(reason?: string) {
    ++epoch
    running = false
    cancelAnimationFrame(raf)
    clearTimeout(timer)
    stream?.getTracks().forEach((t) => t.stop())
    stream = undefined
    video.srcObject = null
    detector?.close()
    detector = undefined
    stable = candidate = undefined
    count = lastHit = 0
    lastVideoTime = -1
    ctx.clearRect(0, 0, innerWidth, innerHeight)
    events.frame(null)
    events.state('off', reason)
  }

  function scan(now: number) {
    if (!detector) return
    if (video.readyState >= 2 && now - lastScan >= 34 && video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime
      lastScan = now
      try {
        const { landmarks } = detector.detectForVideo(video, now)
        draw(landmarks)
        const frame = recognize(landmarks, video.videoWidth / video.videoHeight)
        if (frame) {
          lastHit = now
          if (frame.gesture !== candidate) {
            candidate = frame.gesture
            count = 0
          }
          // Require consecutive detections before triggering a new cast.
          if (++count >= 3) stable = frame.gesture
          events.frame({ ...frame, gesture: stable ?? 'Aiming' })
        } else if (now - lastHit > 230) {
          stable = candidate = undefined
          count = 0
          events.frame(null)
        }
      } catch {
        stop('Hand tracking stopped. You can still cast with mouse or touch.')
        return
      }
    }
    raf = requestAnimationFrame(scan)
  }

  async function start() {
    if (running) {
      stop()
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      stop('Camera unavailable. Use HTTPS or localhost to enable hand tracking.')
      return
    }
    const token = ++epoch
    running = true
    events.state('pending')
    try {
      const feed = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      })
      if (epoch !== token) {
        feed.getTracks().forEach((t) => t.stop())
        return
      }
      stream = feed
      feed.getVideoTracks()[0].onended = () => {
        if (epoch === token) stop('Camera disconnected. Mouse and touch are ready.')
      }
      video.srcObject = feed
      timer = window.setTimeout(() => stop('Hand tracking timed out. Mouse and touch are ready.'), 24000)
      await video.play()
      const { createDetector, HandLandmarker } = await import('./vision')
      if (epoch !== token) return
      const tracker = await createDetector()
      if (epoch !== token) {
        tracker.close()
        return
      }
      clearTimeout(timer)
      detector = tracker
      connections = HandLandmarker.HAND_CONNECTIONS
      events.state('active')
      raf = requestAnimationFrame(scan)
    } catch (e) {
      if (epoch !== token) return
      const denied = e instanceof DOMException && e.name === 'NotAllowedError'
      stop(
        (denied
          ? 'Camera access denied.'
          : stream
            ? 'Could not load hand tracking.'
            : 'Camera unavailable.') + ' Mouse and touch are ready.',
      )
    }
  }
  addEventListener('pagehide', () => {
    if (running) stop()
  })
  return start
}
