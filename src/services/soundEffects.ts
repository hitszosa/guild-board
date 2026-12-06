/**
 * Procedural Web Audio synthesizer for tactile Adventurer's Guild micro-sounds.
 * Zero external audio assets required; respects user mute preference cleanly.
 */

let audioCtx: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!audioCtx) {
    audioCtx = new Ctor()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

/** Soft parchment lift rustle when opening a notice sheet */
export function playPaperLift(enabled: boolean): void {
  if (!enabled) return
  const ctx = getContext()
  if (!ctx) return
  try {
    const duration = 0.12
    const sampleCount = Math.floor(ctx.sampleRate * duration)
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < sampleCount; i += 1) {
      const env = Math.sin((i / sampleCount) * Math.PI)
      data[i] = (Math.random() * 2 - 1) * env * 0.22
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buffer

    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1400, ctx.currentTime)
    filter.frequency.exponentialRampToValueAtTime(2800, ctx.currentTime + duration)
    filter.Q.value = 1.4

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.03)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)

    noise.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    noise.start()
  } catch {
    // ignore audio errors
  }
}

/** Heavy brass wax-stamp thud onto wood when claiming a quest */
export function playStampThud(enabled: boolean): void {
  if (!enabled) return
  const ctx = getContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    // Warm wooden thump
    const osc = ctx.createOscillator()
    const oscGain = ctx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(135, now)
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.14)
    oscGain.gain.setValueAtTime(0.32, now)
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17)
    osc.connect(oscGain)
    oscGain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.18)

    // Short tactile parchment crunch
    const burstLen = Math.floor(ctx.sampleRate * 0.05)
    const buf = ctx.createBuffer(1, burstLen, ctx.sampleRate)
    const ch = buf.getChannelData(0)
    for (let i = 0; i < burstLen; i += 1) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / burstLen) * 0.3
    }
    const src = ctx.createBufferSource()
    src.buffer = buf
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 900
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.22, now)
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05)
    src.connect(lp)
    lp.connect(g)
    g.connect(ctx.destination)
    src.start(now)
  } catch {
    // ignore audio errors
  }
}

/** Crisp uplifting two-note guild bell / ink-check chime after stamping */
export function playInkCheck(enabled: boolean): void {
  if (!enabled) return
  const ctx = getContext()
  if (!ctx) return
  try {
    const now = ctx.currentTime
    const notes = [523.25, 659.25] // C5 -> E5 warm guild confirmation
    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, start)
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.linearRampToValueAtTime(0.11, start + 0.015)
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(start)
      osc.stop(start + 0.26)
    })
  } catch {
    // ignore audio errors
  }
}
