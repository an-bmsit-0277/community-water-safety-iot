import { useEffect, useRef } from 'react'

interface WaveLayer {
  baseYRatio: number
  amplitude: number
  frequency: number
  speed: number
  phase: number
  crestColor: string
  fillTop: string
  lineWidth: number
}

const WAVE_LAYERS: WaveLayer[] = [
  {
    baseYRatio: 0.62,
    amplitude: 20,
    frequency: 0.0022,
    speed: 0.48,
    phase: 0.0,
    crestColor: 'rgba(20, 184, 166, 0.24)',
    fillTop: 'rgba(20, 184, 166, 0.06)',
    lineWidth: 1.25,
  },
  {
    baseYRatio: 0.71,
    amplitude: 24,
    frequency: 0.0029,
    speed: -0.68,
    phase: 1.9,
    crestColor: 'rgba(34, 211, 238, 0.36)',
    fillTop: 'rgba(34, 211, 238, 0.075)',
    lineWidth: 1.5,
  },
  {
    baseYRatio: 0.80,
    amplitude: 18,
    frequency: 0.0036,
    speed: 0.82,
    phase: 3.7,
    crestColor: 'rgba(34, 211, 238, 0.48)',
    fillTop: 'rgba(15, 25, 38, 0.24)',
    lineWidth: 1.75,
  },
]

export function HydroWaveCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()

    const pointer = {
      targetX: width * 0.5,
      targetY: height * 0.65,
      x: width * 0.5,
      y: height * 0.65,
      active: false,
      strength: 0,
    }

    const handleMouseMove = (event: MouseEvent) => {
      pointer.targetX = event.clientX
      pointer.targetY = event.clientY
      pointer.active = true
    }

    const handleMouseLeave = () => {
      pointer.active = false
    }

    window.addEventListener('resize', resize, { passive: true })
    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    window.addEventListener('mouseleave', handleMouseLeave, { passive: true })

    let rafId = 0
    const startTime = performance.now()

    const renderFrame = (now: number) => {
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) * 0.001

      pointer.x += (pointer.targetX - pointer.x) * 0.07
      pointer.y += (pointer.targetY - pointer.y) * 0.07
      pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * 0.05

      ctx.clearRect(0, 0, width, height)

      // Subtle architectural coordinate grid
      ctx.save()
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.04)'
      ctx.lineWidth = 1
      const gridStep = 72
      for (let x = 0; x < width; x += gridStep) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, height)
        ctx.stroke()
      }
      for (let y = 0; y < height; y += gridStep) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(width, y)
        ctx.stroke()
      }
      ctx.restore()

      const sampleStep = 16
      const cursorRadius = Math.min(width, 420) * 0.5

      for (const layer of WAVE_LAYERS) {
        const baseY = height * layer.baseYRatio
        const xs: number[] = []
        const ys: number[] = []

        for (let x = -sampleStep; x <= width + sampleStep; x += sampleStep) {
          const primary =
            Math.sin(x * layer.frequency + elapsed * layer.speed + layer.phase) *
            layer.amplitude
          const harmonic =
            Math.cos(
              x * layer.frequency * 1.7 - elapsed * layer.speed * 0.65 + layer.phase,
            ) *
            (layer.amplitude * 0.32)

          let y = baseY + primary + harmonic

          if (pointer.strength > 0.01) {
            const dx = x - pointer.x
            const dy = y - pointer.y
            const dist = Math.hypot(dx, dy)
            if (dist < cursorRadius) {
              const t = (1 - dist / cursorRadius) * pointer.strength
              const smooth = t * t * (3 - 2 * t)
              y -= smooth * 22
            }
          }

          xs.push(x)
          ys.push(y)
        }

        const fillGradient = ctx.createLinearGradient(0, baseY - 30, 0, height)
        fillGradient.addColorStop(0, layer.fillTop)
        fillGradient.addColorStop(1, 'rgba(6, 11, 18, 0)')

        ctx.beginPath()
        ctx.moveTo(xs[0], ys[0])
        for (let i = 1; i < xs.length; i++) {
          const midX = (xs[i - 1] + xs[i]) * 0.5
          const midY = (ys[i - 1] + ys[i]) * 0.5
          ctx.quadraticCurveTo(xs[i - 1], ys[i - 1], midX, midY)
        }
        ctx.lineTo(width + sampleStep, height + 20)
        ctx.lineTo(-sampleStep, height + 20)
        ctx.closePath()
        ctx.fillStyle = fillGradient
        ctx.fill()

        ctx.beginPath()
        ctx.moveTo(xs[0], ys[0])
        for (let i = 1; i < xs.length; i++) {
          const midX = (xs[i - 1] + xs[i]) * 0.5
          const midY = (ys[i - 1] + ys[i]) * 0.5
          ctx.quadraticCurveTo(xs[i - 1], ys[i - 1], midX, midY)
        }
        ctx.strokeStyle = layer.crestColor
        ctx.lineWidth = layer.lineWidth
        ctx.stroke()
      }

      if (!prefersReducedMotion) {
        rafId = window.requestAnimationFrame(renderFrame)
      }
    }

    rafId = window.requestAnimationFrame(renderFrame)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('resize', resize)
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseleave', handleMouseLeave)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  )
}
