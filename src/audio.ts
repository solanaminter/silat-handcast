// All audio is synthesized after a user interaction.
export class Sound {
  enabled = true
  private context?: AudioContext
  private master?: GainNode
  private noise?: AudioBuffer
  private bus?: AudioNode
  private swell?: GainNode
  private nextChirp = 0

  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.context) {
      try {
        this.context = new AudioContext()
      } catch {
        return
      }
      const ctx = this.context
      this.master = ctx.createGain()
      this.bus = this.master
      this.master.gain.value = 0.52
      const limiter = ctx.createDynamicsCompressor()
      this.master.connect(limiter).connect(ctx.destination)
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
      const samples = this.noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
      this.ambience()
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          clearTimeout(this.nextChirp)
          void ctx.suspend().catch(() => {})
        } else if (this.enabled) {
          this.unlock()
          this.chirps()
        }
      })
    }
    if (this.context.state === 'suspended') void this.context.resume().catch(() => {})
  }
  private ambience() {
    const ctx = this.context!
    // Filtered wind moving at different speeds on either side of the court.
    for (const side of [-1, 1]) {
      const wind = ctx.createBufferSource()
      wind.buffer = this.noise!
      wind.loop = true
      wind.playbackRate.value = 0.73 + 0.18 * side
      const air = ctx.createBiquadFilter()
      air.type = 'bandpass'
      air.frequency.value = 460
      air.Q.value = 0.85
      const level = ctx.createGain()
      level.gain.value = 0.063
      const stereo = ctx.createStereoPanner()
      stereo.pan.value = side * 0.76
      const lfo = ctx.createOscillator()
      lfo.frequency.value = 0.095 + side * 0.028
      const amount = ctx.createGain()
      amount.gain.value = 230
      lfo.connect(amount).connect(air.frequency)
      wind.connect(air).connect(level).connect(stereo).connect(this.master!)
      lfo.start()
      wind.start()
    }
    this.chirps()
  }
  private chirps() {
    clearTimeout(this.nextChirp)
    if (!this.enabled || !this.context || document.hidden) return
    this.nextChirp = window.setTimeout(() => {
      const pitch = 3100 + Math.random() * 700
      for (let i = 0; i < 3; i++) this.tone(pitch, pitch * 1.09, 0.011, 0.09, i * 0.115, 0.021)
      this.chirps()
    }, 3600 + Math.random() * 5400)
  }
  toggle() {
    this.enabled = !this.enabled
    if (this.enabled) this.unlock()
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(this.enabled ? 0.52 : 0, this.context.currentTime, 0.015)
    if (this.enabled) this.chime(526, 0.18)
    this.chirps()
  }
  private tone(hz: number, end: number, volume: number, duration: number, delay = 0, attack = 0.004) {
    const ctx = this.context!
    const t = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const env = ctx.createGain()
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + duration * 0.73)
    env.gain.setValueAtTime(0.0001, t)
    env.gain.exponentialRampToValueAtTime(volume, t + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(env).connect(this.bus!)
    osc.start(t)
    osc.stop(t + duration + 0.03)
  }
  private air(hz: number, end: number, volume: number, duration: number, delay: number, attack: number) {
    const ctx = this.context!
    const t = ctx.currentTime + delay
    const source = ctx.createBufferSource()
    source.buffer = this.noise!
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(hz, t)
    filter.frequency.exponentialRampToValueAtTime(end, t + duration)
    const env = ctx.createGain()
    env.gain.setValueAtTime(0.0001, t)
    env.gain.linearRampToValueAtTime(volume, t + attack)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    source.connect(filter).connect(env).connect(this.bus!)
    source.start(t)
    source.stop(t + duration)
  }
  private chime(hz: number, volume: number, delay = 0) {
    if (!this.enabled || !this.context) return
    for (const [ratio, level, decay] of [
      [1, 1, 2.5],
      [1.009, 0.38, 1.7],
      [2.71, 0.25, 1.3],
      [4.08, 0.19, 0.87],
      [5.39, 0.1, 0.4],
    ]) {
      this.tone(hz * ratio, hz * ratio * 0.998, level * volume, decay, delay)
    }
  }
  charge() {
    this.unlock()
    if (!this.enabled || !this.context) return
    this.swell = this.context.createGain()
    this.swell.connect(this.master!)
    this.bus = this.swell
    this.tone(143, 424, 0.064, 1.34, 0, 0.36)
    this.air(120, 1730, 0.26, 0.77, 0, 0.36)
    this.chime(660, 0.085, 0.95)
    this.bus = this.master
  }
  release() {
    if (!this.context || !this.swell) return
    this.swell.gain.setTargetAtTime(0, this.context.currentTime, 0.022)
    this.swell = undefined
  }
  cast(index: number, energy: number, pan: number) {
    this.unlock()
    if (!this.enabled || !this.context) return
    const position = this.context.createStereoPanner()
    position.pan.value = pan
    position.connect(this.master!)
    this.bus = position
    const f = [329.6, 164.8, 493.9, 246.94, 440, 110][index]
    this.chime(f, 0.18)
    if (energy > 0.65) {
      this.chime(f / 2, 0.17 * energy, 0.07)
      this.tone(82, 49, 0.32, 0.86, 0.16)
    }
    this.tone(119 + energy * 52, 31, 0.39, 0.69)
    this.air(1300, 64, 0.7 + energy * 0.6, 1.14, 0, 0.073)
    switch (index) {
      case 0:
        this.tone(2350, 2119, 0.085, 0.6)
        this.tone(3196, 2677, 0.048, 0.81)
        this.air(7950, 420, 0.39, 0.46, 0, 0.01)
        break
      case 1:
        this.air(9970, 393, 0.9, 0.34, 0, 0.001)
        for (let i = 0; i < 5; i++) this.air(550 - i * 52, 45, 0.94, 1.27, i * 0.075, 0.009)
        break
      case 2:
        ;[1.2, 1.5, 2, 2.4].forEach((ratio, i) => this.chime(f * ratio, 0.14 - i * 0.021, 0.085 * (1 + i)))
        break
      case 3:
        this.chime(f * 1.5, 0.14, 0.21)
        this.tone(440, 64, 0.12, 1.67, 0.02, 0.29)
        break
      case 4:
        this.air(184, 6640, 0.5, 0.88, 0.04, 0.245)
        this.air(3500, 140, 0.34, 1.5, 0.38, 0.04)
        break
      case 5:
        this.tone(62, 28, 0.54, 2.34, 0.03, 0.199)
        this.air(1390, 42, 1.35, 1.6, 0.2, 0.04)
        this.chime(f * 1.5, 0.22, 0.32)
    }
    this.bus = this.master
  }
}
