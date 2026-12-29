// SALTICOR — PROJECT SPIDER AWAKENING (Original Custom Sound Identity)
// Pure Web Audio API synthesis: zero external URLs, zero copyrighted audio.

let ctx: AudioContext | null = null
let activeCleanup: (() => void) | null = null

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  if (!ctx) ctx = new Ctor()
  return ctx
}

function tone(
  ac: AudioContext,
  dest: AudioNode,
  f0: number,
  f1: number,
  dur: number,
  peak: number,
  type: OscillatorType,
  delay = 0,
) {
  const t0 = ac.currentTime + delay
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.type = type
  o.frequency.setValueAtTime(Math.max(25, f0), t0)
  o.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t0 + dur)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.018)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  o.connect(g)
  g.connect(dest)
  o.start(t0)
  o.stop(t0 + dur + 0.04)
}

export function stopAwakeningScore() {
  if (activeCleanup) {
    activeCleanup()
    activeCleanup = null
  }
}

export async function startAwakeningScore(offsetMs = 0): Promise<boolean> {
  stopAwakeningScore()
  const ac = ensureContext()
  if (!ac) return false
  try {
    if (ac.state !== 'running') await ac.resume()
  } catch {
    return false
  }
  if (ac.state !== 'running') return false

  const master = ac.createGain()
  master.gain.setValueAtTime(0.18, ac.currentTime)
  master.connect(ac.destination)

  const timers: number[] = []
  const queue = (ms: number, fn: () => void) => {
    const remaining = ms - offsetMs
    if (remaining >= -40) {
      timers.push(window.setTimeout(fn, Math.max(0, remaining)))
    }
  }

  // 1. Deep mechanical sub-bass heartbeat (0.0s & 0.58s)
  if (offsetMs < 400) {
    tone(ac, master, 62, 34, 0.24, 0.9, 'sine', 0.0)
    tone(ac, master, 54, 30, 0.2, 0.65, 'sine', 0.16)
  }
  if (offsetMs < 900) {
    queue(580, () => {
      if (ac.state !== 'running') return
      tone(ac, master, 64, 36, 0.24, 0.95, 'sine', 0)
      tone(ac, master, 56, 31, 0.22, 0.7, 'sine', 0.16)
    })
  }

  // 2. Mechanical spider leg clicks (0.85s - 2.3s)
  for (let i = 0; i < 7; i++) {
    queue(850 + i * 240, () => {
      if (ac.state !== 'running') return
      tone(ac, master, 1900 - i * 60, 480, 0.032, 0.2, 'square', 0)
      tone(ac, master, 2700, 920, 0.025, 0.1, 'triangle', 0.06)
    })
  }

  // 3. Energy charging sweep & 4. Rising tension chord
  queue(800, () => {
    if (ac.state !== 'running') return
    tone(ac, master, 110, 440, 2.1, 0.26, 'sawtooth', 0)
    tone(ac, master, 164.81, 659.25, 2.0, 0.18, 'triangle', 0.1)
    tone(ac, master, 220, 880, 1.8, 0.14, 'sine', 0.25)
  })

  // 5. Metallic emergence whoosh (2.1s)
  queue(2100, () => {
    if (ac.state !== 'running') return
    tone(ac, master, 920, 180, 0.55, 0.3, 'sawtooth', 0)
    tone(ac, master, 1480, 260, 0.45, 0.18, 'triangle', 0.05)
  })

  // 6. Cinematic bass impact at spider/logo reveal (3.05s)
  queue(3050, () => {
    if (ac.state !== 'running') return
    tone(ac, master, 115, 28, 0.72, 1.0, 'sine', 0)
    tone(ac, master, 180, 42, 0.45, 0.55, 'triangle', 0)
  })

  // 7. Original 3-note SALTICOR sonic logo (3.35s: A4 -> E5 -> A5)
  queue(3350, () => {
    if (ac.state !== 'running') return
    tone(ac, master, 440, 440, 0.22, 0.48, 'triangle', 0)
    tone(ac, master, 659.25, 659.25, 0.24, 0.5, 'triangle', 0.16)
    tone(ac, master, 880, 880, 0.55, 0.58, 'sine', 0.32)
    tone(ac, master, 220, 220, 0.5, 0.32, 'sine', 0.32)
  })

  activeCleanup = () => {
    for (const t of timers) window.clearTimeout(t)
    try {
      master.gain.cancelScheduledValues(ac.currentTime)
      master.gain.linearRampToValueAtTime(0.0001, ac.currentTime + 0.08)
    } catch {
      // ignore
    }
    window.setTimeout(() => {
      try {
        master.disconnect()
      } catch {
        // ignore
      }
    }, 120)
  }

  return true
}

export function playVerificationOutcome(isActive: boolean) {
  stopAwakeningScore()
  const ac = ensureContext()
  if (!ac || ac.state !== 'running') return
  const bus = ac.createGain()
  bus.gain.setValueAtTime(0.14, ac.currentTime)
  bus.connect(ac.destination)
  if (isActive) {
    tone(ac, bus, 880, 1174.66, 0.28, 0.6, 'sine', 0)
    tone(ac, bus, 1318.5, 1318.5, 0.22, 0.35, 'triangle', 0.06)
  } else {
    tone(ac, bus, 196, 132, 0.25, 0.65, 'sawtooth', 0)
    tone(ac, bus, 146, 92, 0.34, 0.6, 'sawtooth', 0.18)
  }
}
