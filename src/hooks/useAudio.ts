import { useEffect, useRef } from 'react'

export function useAudio(muted = false) {
  const ctxRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    return () => {
      try { ctxRef.current?.close() } catch {}
    }
  }, [])

  async function ensureContext() {
    if (muted || typeof window === 'undefined') return null
    if (!ctxRef.current) {
      const audioWindow = window as Window & { webkitAudioContext?: typeof AudioContext }
      const AudioContextCtor = window.AudioContext ?? audioWindow.webkitAudioContext
      if (!AudioContextCtor) return null
      ctxRef.current = new AudioContextCtor()
    }
    if (ctxRef.current.state === 'suspended') {
      await ctxRef.current.resume()
    }
    return ctxRef.current
  }

  async function playTone(
    frequency: number,
    duration: number,
    volume: number,
    wave: OscillatorType = 'sine',
    bend = 0,
    filterFreq = 2200,
  ) {
    const ctx = await ensureContext()
    if (!ctx) return
    const oscillator = ctx.createOscillator()
    const gain = ctx.createGain()
    const filter = ctx.createBiquadFilter()

    filter.type = 'lowpass'
    filter.frequency.value = filterFreq

    oscillator.type = wave
    oscillator.frequency.setValueAtTime(frequency, ctx.currentTime)
    if (bend) {
      oscillator.frequency.exponentialRampToValueAtTime(
        Math.max(40, frequency + bend),
        ctx.currentTime + duration,
      )
    }

    gain.gain.setValueAtTime(0.0001, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)

    oscillator.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    oscillator.start()
    oscillator.stop(ctx.currentTime + duration + 0.02)
  }

  const playKeypress = async () => {
    await playTone(1200, 0.04, 0.03, 'sine', 0, 4000)
  }

  const playClick = async () => {
    const ctx = await ensureContext()
    if (!ctx) return
    // crisp two-layer click
    await playTone(860, 0.08, 0.05, 'triangle', -80)
    setTimeout(() => {
      void playTone(680, 0.04, 0.02, 'square', 0, 3000)
    }, 20)
  }

  const playBlip = async () => {
    await playTone(520, 0.14, 0.05, 'sine', 140)
  }

  const playSuccess = async () => {
    const ctx = await ensureContext()
    if (!ctx) return
    // ascending arpeggio
    await playTone(440, 0.12, 0.04, 'triangle', 180)
    setTimeout(() => {
      void playTone(660, 0.14, 0.04, 'triangle', 220)
    }, 80)
    setTimeout(() => {
      void playTone(880, 0.18, 0.05, 'triangle', 260)
    }, 180)
  }

  const playError = async () => {
    await playTone(170, 0.22, 0.05, 'sawtooth', -20, 800)
  }

  return { playClick, playBlip, playSuccess, playError, playKeypress }
}
