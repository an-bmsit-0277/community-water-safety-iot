import { useEffect, useRef } from 'react'

interface GridPoint {
  col: number
  row: number
  phase: number
}

interface ProjectedPoint {
  x: number
  y: number
  depth: number
  glow: number
}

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

    // 3D perspective hydrodynamic telemetry mesh
    const cols = 30
    const rows = 18
    const points: GridPoint[] = []
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        points.push({
          col: c,
          row: r,
          phase: c * 0.32 + r * 0.45,
        })
      }
    }

    // Smooth cursor state with inertial lerp
    const pointer = {
      targetX: width * 0.5,
      targetY: height * 0.45,
      x: width * 0.5,
      y: height * 0.45,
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

      // Smooth cursor interpolation
      pointer.x += (pointer.targetX - pointer.x) * 0.08
      pointer.y += (pointer.targetY - pointer.y) * 0.08
      const targetStrength = pointer.active ? 1 : 0
      pointer.strength += (targetStrength - pointer.strength) * 0.06

      // Clear abyssal canvas
      ctx.clearRect(0, 0, width, height)

      // Ambient cursor illumination halo
      if (pointer.strength > 0.01) {
        const haloRadius = Math.max(width, height) * 0.34
        const halo = ctx.createRadialGradient(
          pointer.x,
          pointer.y,
          0,
          pointer.x,
          pointer.y,
          haloRadius,
        )
        halo.addColorStop(0, `rgba(56, 189, 248, ${0.14 * pointer.strength})`)
        halo.addColorStop(0.42, `rgba(37, 99, 235, ${0.08 * pointer.strength})`)
        halo.addColorStop(1, 'rgba(4, 8, 18, 0)')
        ctx.fillStyle = halo
        ctx.fillRect(0, 0, width, height)
      }

      // Project 3D hydrodynamic wave lattice to 2D viewport
      const projected: ProjectedPoint[] = new Array(points.length)
      const horizonY = height * 0.24
      const focal = Math.min(width, height) * 0.92
      const spreadX = width * 1.45
      const depthSpan = 960
      const baseElevation = height * 0.38
      const influenceRadius = Math.min(width, height) * 0.28

      for (let i = 0; i < points.length; i++) {
        const pt = points[i]
        const u = pt.col / (cols - 1) - 0.5
        const v = pt.row / (rows - 1)

        const z = 140 + (1 - v) * depthSpan
        const scale = focal / z

        // Layered hydrodynamic wave motion
        const waveA = Math.sin(u * 8.2 + elapsed * 1.15 + v * 4.2) * 26
        const waveB = Math.cos(u * 4.5 - elapsed * 0.8 + v * 6.4) * 18
        const waveY = waveA + waveB

        let screenX = width * 0.5 + u * spreadX * scale
        let screenY = horizonY + (baseElevation + waveY) * scale

        // Cursor-reactive magnetic warp & electric illumination
        let glow = 0
        if (pointer.strength > 0.01) {
          const dx = screenX - pointer.x
          const dy = screenY - pointer.y
          const dist = Math.hypot(dx, dy)
          if (dist < influenceRadius) {
            const factor = (1 - dist / influenceRadius) * pointer.strength
            const smooth = factor * factor * (3 - 2 * factor)
            const angle = Math.atan2(dy, dx)
            screenX += Math.cos(angle) * smooth * 22
            screenY += Math.sin(angle) * smooth * 14 - smooth * 26
            glow = smooth
          }
        }

        projected[i] = {
          x: screenX,
          y: screenY,
          depth: v,
          glow,
        }
      }

      // Draw hairline telemetry grid vectors (horizontal & longitudinal)
      ctx.lineWidth = 1
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const idx = r * cols + c
          const p = projected[idx]

          if (c < cols - 1) {
            const right = projected[idx + 1]
            const linkGlow = Math.max(p.glow, right.glow)
            const baseAlpha = 0.05 + p.depth * 0.14
            ctx.strokeStyle =
              linkGlow > 0.08
                ? `rgba(56, 189, 248, ${Math.min(0.62, baseAlpha + linkGlow * 0.45)})`
                : `rgba(37, 99, 235, ${baseAlpha})`
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(right.x, right.y)
            ctx.stroke()
          }

          if (r < rows - 1) {
            const down = projected[idx + cols]
            const linkGlow = Math.max(p.glow, down.glow)
            const baseAlpha = 0.04 + p.depth * 0.12
            ctx.strokeStyle =
              linkGlow > 0.08
                ? `rgba(56, 189, 248, ${Math.min(0.55, baseAlpha + linkGlow * 0.4)})`
                : `rgba(37, 99, 235, ${baseAlpha})`
            ctx.beginPath()
            ctx.moveTo(p.x, p.y)
            ctx.lineTo(down.x, down.y)
            ctx.stroke()
          }
        }
      }

      // Draw luminous hydrodynamic particle nodes
      for (let i = 0; i < projected.length; i++) {
        const p = projected[i]
        if (p.x < -20 || p.x > width + 20 || p.y < -20 || p.y > height + 20) {
          continue
        }
        const radius = 1.1 + p.depth * 1.35 + p.glow * 2.1
        const alpha = Math.min(0.95, 0.18 + p.depth * 0.42 + p.glow * 0.55)

        if (p.glow > 0.18) {
          ctx.beginPath()
          ctx.fillStyle = `rgba(56, 189, 248, ${p.glow * 0.28})`
          ctx.arc(p.x, p.y, radius * 3.4, 0, Math.PI * 2)
          ctx.fill()
        }

        ctx.beginPath()
        ctx.fillStyle =
          p.glow > 0.15
            ? `rgba(240, 246, 255, ${alpha})`
            : `rgba(56, 189, 248, ${alpha})`
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2)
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
