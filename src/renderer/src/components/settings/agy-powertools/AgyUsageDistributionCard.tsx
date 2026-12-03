import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgyCurrencyCode } from '../../../../../shared/antigravity-powertools/agy-powertools-settings'
import { formatAgyCurrency } from '../../../../../shared/antigravity-powertools/agy-pricing-table'
import type { AgyModelHealthRow } from '../../../../../shared/antigravity-powertools/agy-powertools-types'

const MODEL_COLOR_VARS = [
  'var(--agy-model-0)',
  'var(--agy-model-1)',
  'var(--agy-model-2)',
  'var(--agy-model-3)',
  'var(--agy-model-4)'
] as const

const MODEL_DOT_CLASSES = [
  'agy-model-dot-0',
  'agy-model-dot-1',
  'agy-model-dot-2',
  'agy-model-dot-3',
  'agy-model-dot-4'
] as const

function formatCompact(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`
  }
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(1)}k`
  }
  return String(Math.round(value))
}

function UsageDonut({
  slices,
  centerValue,
  centerLabel
}: {
  slices: readonly { id: string; value: number; color: string }[]
  centerValue: string
  centerLabel: string
}): React.JSX.Element {
  const size = 132
  const stroke = 15
  const r = (size - stroke) / 2
  const circ = 2 * Math.PI * r
  const total = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0)
  const cumulativeLengths = slices.reduce<number[]>((acc, slice, idx) => {
    const prev = idx === 0 ? 0 : acc[idx - 1]
    const fraction = total > 0 ? Math.max(0, slice.value) / total : 0
    acc.push(prev + fraction * circ)
    return acc
  }, [])

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--agy-health-empty)"
          strokeWidth={stroke}
        />
        <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          {slices.map((slice, idx) => {
            const fraction = total > 0 ? Math.max(0, slice.value) / total : 0
            const segLen = fraction * circ
            if (segLen <= 0.5) {
              return null
            }
            const priorLen = idx === 0 ? 0 : cumulativeLengths[idx - 1]
            return (
              <circle
                key={slice.id}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={slice.color}
                strokeWidth={stroke}
                strokeDasharray={`${segLen} ${Math.max(0, circ - segLen)}`}
                strokeDashoffset={-priorLen}
              />
            )
          })}
        </g>
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-base font-semibold tabular-nums text-foreground">{centerValue}</span>
        <span className="text-3xs text-muted-foreground">{centerLabel}</span>
      </div>
    </div>
  )
}

export function AgyUsageDistributionCard({
  models,
  totalTokens,
  totalCostUsd,
  currency
}: {
  models: readonly AgyModelHealthRow[]
  totalTokens: number
  totalCostUsd: number | null
  currency: AgyCurrencyCode
}): React.JSX.Element | null {
  const t = useTranslate()
  if (models.length === 0) {
    return null
  }
  const topModels = models.slice(0, 5)
  const tokenSlices = topModels.map((m, idx) => ({
    id: m.modelId,
    value: m.totalTokens,
    color: MODEL_COLOR_VARS[idx % MODEL_COLOR_VARS.length]
  }))
  const costSlices = topModels.map((m, idx) => ({
    id: m.modelId,
    value: m.costUsd ?? 0,
    color: MODEL_COLOR_VARS[idx % MODEL_COLOR_VARS.length]
  }))

  return (
    <div
      data-testid="agy-usage-distribution"
      className="agy-surface-card rounded-xl border border-border bg-card/75 p-4"
    >
      <h4 className="text-xs font-semibold text-foreground">
        {t('agyPowertools.analytics.distributionTitle', 'Usage Distribution')}
      </h4>
      <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2">
        <UsageDonut
          slices={tokenSlices}
          centerValue={formatCompact(totalTokens)}
          centerLabel={t('agyPowertools.analytics.donutTokensLabel', 'Tokens')}
        />
        <UsageDonut
          slices={costSlices}
          centerValue={formatAgyCurrency(totalCostUsd, currency)}
          centerLabel={t('agyPowertools.analytics.donutCostLabel', 'Cost ({{currency}})', {
            currency
          })}
        />
      </div>

      <div className="mt-4 border-t border-border/70 pt-3">
        <div className="grid grid-cols-[1fr_auto_auto] gap-3 pb-1.5 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
          <span>{t('agyPowertools.health.colModel', 'Model')}</span>
          <span className="text-right">{t('agyPowertools.health.colTokens', 'Tokens')}</span>
          <span className="w-16 text-right">{t('agyPowertools.health.colCost', 'Ref Cost')}</span>
        </div>
        <ul className="space-y-1.5 text-xs tabular-nums">
          {topModels.map((m, idx) => (
            <li key={m.modelId} className="grid grid-cols-[1fr_auto_auto] items-center gap-3">
              <span className="flex min-w-0 items-center gap-2 font-medium text-foreground">
                <span
                  className={cn(
                    'size-2 shrink-0 rounded-full',
                    MODEL_DOT_CLASSES[idx % MODEL_DOT_CLASSES.length]
                  )}
                />
                <span className="truncate">{m.displayName}</span>
              </span>
              <span className="text-right text-muted-foreground">
                {formatCompact(m.totalTokens)}
              </span>
              <span className="w-16 text-right font-medium text-foreground">
                {formatAgyCurrency(m.costUsd, currency)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
