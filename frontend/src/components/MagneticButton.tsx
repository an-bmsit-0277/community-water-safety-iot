import { useRef, useState, type ButtonHTMLAttributes, type MouseEvent } from 'react'

interface MagneticButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  strength?: number
}

export function MagneticButton({
  children,
  className = '',
  strength = 0.24,
  onMouseMove,
  onMouseLeave,
  ...props
}: MagneticButtonProps) {
  const buttonRef = useRef<HTMLButtonElement | null>(null)
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 })

  const handleMouseMove = (event: MouseEvent<HTMLButtonElement>) => {
    const el = buttonRef.current
    if (el) {
      const rect = el.getBoundingClientRect()
      const relX = event.clientX - (rect.left + rect.width / 2)
      const relY = event.clientY - (rect.top + rect.height / 2)
      const clamp = (val: number, max: number) => Math.max(-max, Math.min(max, val))
      setOffset({
        x: clamp(relX * strength, 10),
        y: clamp(relY * strength, 8),
      })
    }
    onMouseMove?.(event)
  }

  const handleMouseLeave = (event: MouseEvent<HTMLButtonElement>) => {
    setOffset({ x: 0, y: 0 })
    onMouseLeave?.(event)
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
      }}
      className={[
        'transition-transform duration-300 ease-noomo will-change-transform',
        className,
      ].join(' ')}
      {...props}
    >
      {children}
    </button>
  )
}
