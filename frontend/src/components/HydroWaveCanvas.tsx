import { useEffect, useRef } from 'react'

interface WaveLayer {
  baseYRatio: number
  amplitude: number
  frequency: number
  speed: number
  phase: number
  crestColor: string
  fillTop: string
  fillBottom: string
  lineWidth: number
  glowBlur: number
}

interface FloatingDroplet {
  x: number
  y: number
  radius: number
  speedY: number
  driftX: number
  alpha: number
  phase: number
}

const WAVE_LAYERS: WaveLayer[] = [
  {
    baseYRatio: 0.54,
    amplitude: 26,
    frequency: 0.0024,
    speed: 0.65,
    phase: 0.0,
    crestColor: 'rgba(20, 184, 166, 0.38)',
    fillTop: 'rgba(20, 184, 166, 0.10)',
    fillBottom: 'rgba(4, 8, 15, 0.0)',
    lineWidth: 1.4,
    glowBlur: 12,
  },
  {
    baseYRatio: 0.62,
    amplitude: 34,
    frequency: 0.0031,
    speed: -0.92,
    phase: 1.7,
    crestColor: 'rgba(34, 211, 238, 0.58)',
    fillTop: 'rgba(34, 211, 238, 0.13)',
    fillBottom: 'rgba(4, 8, 15, 0.0)',
    lineWidth: 2.0,
    glowBlur: 18,
  },
  {
    baseYRatio: 0.71,
    amplitude: 28,
    frequency: 0.0039,
    speed: 1.18,
    phase: 3.4,
    crestColor: 'rgba(45, 212, 191, 0.72)',
    fillTop: 'rgba(20, 184, 166, 0.16)',
    fillBottom: 'rgba(4, 8, 15, 0.0)',
    lineWidth: 2.2,
    glowBlur: 22,
  },
  {
    baseYRatio: 0.80,
    amplitude: 22,
    frequency: 0.0046,
    speed: -1.35,
    phase: 5.1,
    crestColor: 'rgba(34, 211, 238, 0.85)',
    fillTop: 'rgba(34, 211, 238, 0.12)',
    fillBottom: 'rgba(4, 8, 15, 0.0)',
    lineWidth: 2.4,
    glowBlur: 26,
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

    const particles: FloatingDroplet[] = []
    const seedParticles = () => {
      particles.length = 0
      const count = Math.min(48, Math.max(24, Math.floor(width / 32)))
      for (let i = 0; i < count; i++) {
        particles.push({
          x: Math.random() * width,
          y: height * (0.35 + Math.random() * 0.65),
          radius: 1 + Math.random() * 2.1,
          speedY: 0.18 + Math.random() * 0.42,
          driftX: (Math.random() - 0.5) * 0.25,
          alpha: 0.18 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
        })
      }
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      seedParticles()
    }

    resize()

    const pointer = {
      targetX: width * 0.5,
      targetY: height * 0.58,
      x: width * 0.5,
      y: height * 0.58,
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

      pointer.x += (pointer.targetX - pointer.x) * 0.075
      pointer.y += (pointer.targetY - pointer.y) * 0.075
      pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * 0.055

      ctx.clearRect(0, 0, width, height)

      // Subtle telemetry depth grid lines
      ctx.save()
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.045)'
      ctx.lineWidth = 1
      const gridStep = 64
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

      // Cursor specular cyan illumination halo
      if (pointer.strength > 0.01) {
        const radius = Math.max(width, height) * 0.34
        const halo = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          radius,
        )
        halo.addColorStop(0, `rgba(34, 211, 238, ${0.14 * pointer.strength})`)
        halo.addColorStop(0.45, `rgba(20, 184, 166, ${0.07 * pointer.strength})`)
        halo.addColorStop(1, 'rgba(4, 8, 15, 0)')
        ctx.fillStyle = halo
        ctx.fillRect(0, 0, width, height)
      }

      // Draw fluid layered hydrodynamic water-level ribbons with glowing teal/cyan crests
      const sampleStep = 14
      const cursorRadius = Math.min(width, 460) * 0.55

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
              x * layer.frequency * 1.85 - elapsed * layer.speed * 0.72 + layer.phase,
            ) *
            (layer.amplitude * 0.38)
          const micro =
            Math.sin(x * 0.0085 + elapsed * 1.9 + layer.phase) *
            (layer.amplitude * 0.14)

          let y = baseY + primary + harmonic + micro

          if (pointer.strength > 0.01) {
            const dx = x - pointer.x
            const dy = y - pointer.y
            const dist = Math.hypot(dx, dy)
            if (dist < cursorRadius) {
              const t = (1 - dist / cursorRadius) * pointer.strength
              const smooth = t * t * (3 - 2 * t)
              y -= smooth * 34
            }
          }

          xs.push(x)
          ys.push(y)
        }

        // Translucent glowing water body fill
        const fillGradient = ctx.createLinearGradient(0, baseY - 40, 0, height)
        fillGradient.addColorStop(0, layer.fillTop)
        fillGradient.addColorStop(0.75, 'rgba(11, 18, 32, 0.14)')
        fillGradient.addColorStop(1, layer.fillBottom)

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

        // Luminous electric teal/cyan crest stroke
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(xs[0], ys[0])
        for (let i = 1; i < xs.length; i++) {
          const midX = (xs[i - 1] + xs[i]) * 0.5
          const midY = (ys[i - 1] + ys[i]) * 0.5
          ctx.quadraticCurveTo(xs[i - 1], ys[i - 1], midX, midY)
        }
        ctx.strokeStyle = layer.crestColor
        ctx.lineWidth = layer.lineWidth
        ctx.shadowColor = '#22D3EE'
        ctx.shadowBlur = layer.glowBlur
        ctx.stroke()
        ctx.restore()
      }

      // Bioluminescent rising telemetry micro-particles
      for (const p of particles) {
        if (!prefersReducedMotion) {
          p.y -= p.speedY
          p.x += p.driftX + Math.sin(elapsed * 0.9 + p.phase) * 0.18
          if (p.y < height * 0.25) {
            p.y = height + 10
            p.x = Math.random() * width
          }
          if (p.x < -10) p.x = width + 10
          if (p.x > width + 10) p.x = -10
        }

        const pulse = 0.65 + 0.35 * Math.sin(elapsed * 2.2 + p.phase)
        ctx.beginPath()
        ctx.fillStyle = `rgba(34, 211, 238, ${p.alpha * pulse})`
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2)
        ctx.fill()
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
