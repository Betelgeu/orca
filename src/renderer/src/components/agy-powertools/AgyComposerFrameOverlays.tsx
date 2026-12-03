import type { CSSProperties } from 'react'
import { cn } from '@/lib/class-names'
import type {
  AgyQuotaHaloTone,
  AgyWorkingGlowPalette
} from '../../../../shared/antigravity-powertools/agy-powertools-settings'
import type { AgyQuotaTone } from '../../../../shared/antigravity-powertools/agy-powertools-types'

type BeamStyle = CSSProperties & { '--agy-beam-duration'?: string }

function quotaStrokeClass(tone: AgyQuotaTone, haloTone: AgyQuotaHaloTone): string {
  if (haloTone === 'monochrome') {
    return 'text-foreground/70'
  }
  if (tone === 'critical') {
    return 'agy-tone-critical'
  }
  if (tone === 'warn') {
    return 'agy-tone-warn'
  }
  return 'agy-tone-ok'
}

export function AgyComposerQuotaHalo({
  remainingPercent,
  tone,
  haloTone = 'semantic',
  dimmed = false
}: {
  remainingPercent: number | null
  tone: AgyQuotaTone
  haloTone?: AgyQuotaHaloTone
  dimmed?: boolean
}): React.JSX.Element | null {
  if (remainingPercent === null) {
    return null
  }
  const clamped = Math.max(0, Math.min(100, remainingPercent))
  // Normalized pathLength=100 lets the SVG perimeter work cleanly across any responsive composer size.
  return (
    <svg
      aria-hidden="true"
      data-testid="agy-composer-quota-halo"
      data-halo-tone={haloTone}
      className={cn(
        'agy-quota-halo-svg transition-opacity duration-300',
        dimmed ? 'opacity-20' : 'opacity-100'
      )}
      preserveAspectRatio="none"
    >
      <rect
        x="2"
        y="2"
        width="calc(100% - 4px)"
        height="calc(100% - 4px)"
        rx="14"
        ry="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        pathLength={100}
        className="text-foreground/10"
      />
      <rect
        x="2"
        y="2"
        width="calc(100% - 4px)"
        height="calc(100% - 4px)"
        rx="14"
        ry="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        pathLength={100}
        strokeDasharray={`${clamped} ${100 - clamped}`}
        className={cn('opacity-90 transition-all duration-300', quotaStrokeClass(tone, haloTone))}
      />
    </svg>
  )
}

export function AgyComposerWorkingGlow({
  active,
  palette = 'gemini',
  speedPercent = 100
}: {
  active: boolean
  palette?: AgyWorkingGlowPalette
  speedPercent?: number
}): React.JSX.Element | null {
  if (!active) {
    return null
  }
  const clampedSpeed = Math.max(25, Math.min(200, speedPercent))
  const durationSeconds = Number((3.2 * (100 / clampedSpeed)).toFixed(2))
  const style: BeamStyle = { '--agy-beam-duration': `${durationSeconds}s` }

  return (
    <>
      <div
        aria-hidden="true"
        data-testid="agy-composer-working-glow-aura"
        data-palette={palette}
        style={style}
        className="agy-working-glow-aura"
      />
      <div
        aria-hidden="true"
        data-testid="agy-composer-working-glow-border"
        data-palette={palette}
        style={style}
        className="agy-working-glow-border"
      />
    </>
  )
}
