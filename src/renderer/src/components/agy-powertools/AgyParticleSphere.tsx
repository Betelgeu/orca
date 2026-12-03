import { useEffect, useRef } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import type { AgyAgentLivePhase } from '../../../../shared/antigravity-powertools/agy-powertools-types'

type SpherePoint = { x: number; y: number; z: number; phase: number }

const PARTICLE_COUNT = 84
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

const SPHERE_POINTS: readonly SpherePoint[] = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
  const y = 1 - (i / (PARTICLE_COUNT - 1)) * 2
  const radius = Math.sqrt(Math.max(0, 1 - y * y))
  const theta = GOLDEN_ANGLE * i
  return {
    x: Math.cos(theta) * radius,
    y,
    z: Math.sin(theta) * radius,
    phase: (i * 0.37) % (Math.PI * 2)
  }
})

function phaseParams(phase: AgyAgentLivePhase): {
  speedY: number
  speedX: number
  pulseAmp: number
  cssVar: string
} {
  switch (phase) {
    case 'thinking':
      return { speedY: 0.9, speedX: 0.45, pulseAmp: 0.12, cssVar: '--chart-1' }
    case 'tool':
      return { speedY: 1.45, speedX: 0.65, pulseAmp: 0.16, cssVar: '--chart-4' }
    case 'streaming':
      return { speedY: 1.85, speedX: 0.8, pulseAmp: 0.2, cssVar: '--chart-2' }
    case 'waiting':
      return { speedY: 0.45, speedX: 0.2, pulseAmp: 0.08, cssVar: '--chart-5' }
    case 'error':
      return { speedY: 0.35, speedX: 0.15, pulseAmp: 0.14, cssVar: '--destructive' }
    case 'idle':
      return { speedY: 0.28, speedX: 0.1, pulseAmp: 0.04, cssVar: '--muted-foreground' }
  }
}

export function AgyParticleSphere({
  phase,
  size = 44
}: {
  phase: AgyAgentLivePhase
  size?: number
}): React.JSX.Element {
  const t = useTranslate()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return
    }
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.width = Math.round(size * dpr)
    canvas.height = Math.round(size * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const config = phaseParams(phase)
    let angleY = 0.4
    let angleX = 0.25
    let rafId = 0
    let lastTs = performance.now()

    const resolveColor = (): string => {
      const raw = getComputedStyle(canvas).getPropertyValue(config.cssVar).trim()
      return raw || 'currentColor'
    }

    const drawFrame = (now: number): void => {
      const dt = Math.min(0.08, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      if (!reducedMotion) {
        angleY += config.speedY * dt
        angleX += config.speedX * dt
      }

      ctx.clearRect(0, 0, size, size)
      const cx = size / 2
      const cy = size / 2
      const baseRadius = size * 0.38
      const cosY = Math.cos(angleY)
      const sinY = Math.sin(angleY)
      const cosX = Math.cos(angleX)
      const sinX = Math.sin(angleX)
      const pulse = 1 + Math.sin(now * 0.0045) * config.pulseAmp
      const color = resolveColor()

      const projected: { sx: number; sy: number; z: number; alpha: number; r: number }[] = []
      for (const p of SPHERE_POINTS) {
        const x1 = p.x * cosY - p.z * sinY
        const z1 = p.x * sinY + p.z * cosY
        const y2 = p.y * cosX - z1 * sinX
        const z2 = p.y * sinX + z1 * cosX
        const localPulse = 1 + Math.sin(now * 0.005 + p.phase) * config.pulseAmp * 0.45
        const rScale = baseRadius * pulse * localPulse
        const depth = (z2 + 1.6) / 2.6
        projected.push({
          sx: cx + x1 * rScale,
          sy: cy + y2 * rScale,
          z: z2,
          alpha: Math.max(0.16, Math.min(1, 0.2 + depth * 0.85)),
          r: Math.max(0.65, (0.75 + depth * 1.15) * (size / 44))
        })
      }

      projected.sort((a, b) => a.z - b.z)
      ctx.fillStyle = color
      for (const pt of projected) {
        ctx.globalAlpha = pt.alpha
        ctx.beginPath()
        ctx.arc(pt.sx, pt.sy, pt.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
    }

    drawFrame(lastTs)
    if (reducedMotion || phase === 'idle') {
      return
    }

    const tick = (now: number): void => {
      if (!document.hidden) {
        drawFrame(now)
      }
      rafId = window.requestAnimationFrame(tick)
    }
    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [phase, size])

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      data-testid="agy-particle-sphere"
      data-phase={phase}
      aria-label={t('agyPowertools.hud.sphereAria', 'Agent live state: {{phase}}', { phase })}
      style={{ width: size, height: size }}
      className="shrink-0"
    />
  )
}
