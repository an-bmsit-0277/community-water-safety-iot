interface AudioContextLike {
  state: string
  currentTime: number
  destination: AudioDestinationNode
  resume: () => Promise<void>
  createOscillator: () => OscillatorNode
  createGain: () => GainNode
}

type AudioContextCtor = new () => AudioContextLike

function getAudioContextConstructor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    AudioContext?: AudioContextCtor
    webkitAudioContext?: AudioContextCtor
  }
  return win.AudioContext ?? win.webkitAudioContext ?? null
}

let sharedAudioContext: AudioContextLike | null = null

function getOrCreateAudioContext(): AudioContextLike | null {
  if (sharedAudioContext) return sharedAudioContext
  const Ctor = getAudioContextConstructor()
  if (!Ctor) return null
  try {
    sharedAudioContext = new Ctor()
    return sharedAudioContext
  } catch {
    return null
  }
}

/**
 * Unlocks Web Audio API on an explicit user gesture (button click).
 * Returns true if audio is supported and ready.
 */
export async function unlockAlertAudio(): Promise<boolean> {
  const ctx = getOrCreateAudioContext()
  if (!ctx) return false
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }
    return true
  } catch {
    return false
  }
}

/**
 * Plays two short, restrained professional warning tones using the Web Audio API.
 * Never loops, respects mute state, and safely handles autoplay restrictions.
 */
export function playEmergencyAlertTone(soundEnabled: boolean): boolean {
  if (!soundEnabled) return false

  const ctx = getOrCreateAudioContext()
  if (!ctx) return false

  try {
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {
        // Browser autoplay policy blocked playback until next user gesture.
      })
      if (ctx.state === 'suspended') return false
    }

    const now = ctx.currentTime
    const tones: ReadonlyArray<{
      startOffset: number
      duration: number
      frequency: number
    }> = [
      { startOffset: 0.0, duration: 0.16, frequency: 880 },
      { startOffset: 0.24, duration: 0.2, frequency: 660 },
    ]

    for (const tone of tones) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(tone.frequency, now + tone.startOffset)

      // Moderate volume with smooth attack/release envelope (no audible click).
      gain.gain.setValueAtTime(0.0001, now + tone.startOffset)
      gain.gain.linearRampToValueAtTime(0.14, now + tone.startOffset + 0.02)
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + tone.startOffset + tone.duration,
      )

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.onended = () => {
        osc.disconnect()
        gain.disconnect()
      }

      osc.start(now + tone.startOffset)
      osc.stop(now + tone.startOffset + tone.duration + 0.02)
    }

    return true
  } catch {
    return false
  }
}
