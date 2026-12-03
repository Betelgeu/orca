import { RefreshCw } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  computeDualRingArcs,
  formatQuotaResetCountdown
} from '../../../../shared/antigravity-powertools/agy-quota-math'
import type {
  AgyDualRingQuotaSnapshot,
  AgyQuotaTone
} from '../../../../shared/antigravity-powertools/agy-powertools-types'

function toneTextClass(tone: AgyQuotaTone): string {
  if (tone === 'critical') {
    return 'text-destructive'
  }
  if (tone === 'warn') {
    return 'text-chart-4'
  }
  if (tone === 'ok') {
    return 'text-chart-2'
  }
  return 'text-muted-foreground'
}

export function AgyDualRingSvg({
  fiveHourPercent,
  weeklyPercent,
  fiveHourTone,
  weeklyTone,
  size = 18
}: {
  fiveHourPercent: number | null
  weeklyPercent: number | null
  fiveHourTone: AgyQuotaTone
  weeklyTone: AgyQuotaTone
  size?: number
}): React.JSX.Element {
  const outerStroke = size >= 20 ? 2.2 : 2
  const innerStroke = size >= 20 ? 2 : 1.75
  const gap = size >= 20 ? 1.8 : 1.4
  const arcs = computeDualRingArcs({
    size,
    outerStroke,
    innerStroke,
    gap,
    outerPercent: fiveHourPercent,
    innerPercent: weeklyPercent
  })
  const half = size / 2
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden="true"
      className="-rotate-90 shrink-0"
    >
      <circle
        cx={half}
        cy={half}
        r={arcs.outerRadius}
        fill="none"
        stroke="currentColor"
        strokeWidth={outerStroke}
        className="text-muted-foreground/25"
      />
      {fiveHourPercent !== null ? (
        <circle
          cx={half}
          cy={half}
          r={arcs.outerRadius}
          fill="none"
          stroke="currentColor"
          strokeWidth={outerStroke}
          strokeLinecap="round"
          strokeDasharray={arcs.outerCircumference}
          strokeDashoffset={arcs.outerDashOffset}
          className={toneTextClass(fiveHourTone)}
        />
      ) : null}
      <circle
        cx={half}
        cy={half}
        r={arcs.innerRadius}
        fill="none"
        stroke="currentColor"
        strokeWidth={innerStroke}
        className="text-muted-foreground/20"
      />
      {weeklyPercent !== null ? (
        <circle
          cx={half}
          cy={half}
          r={arcs.innerRadius}
          fill="none"
          stroke="currentColor"
          strokeWidth={innerStroke}
          strokeLinecap="round"
          strokeDasharray={arcs.innerCircumference}
          strokeDashoffset={arcs.innerDashOffset}
          className={toneTextClass(weeklyTone)}
        />
      ) : null}
    </svg>
  )
}

export function AgyDualRingQuota({
  quota,
  onRefresh,
  compact = false,
  defaultOpen = false
}: {
  quota: AgyDualRingQuotaSnapshot
  onRefresh?: () => void
  compact?: boolean
  defaultOpen?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const fiveH = quota.fiveHourRemainingPercent
  const weekly = quota.weeklyRemainingPercent
  const label = t(
    'agyPowertools.quota.triggerAria',
    'Antigravity quota: 5h {{fiveH}}%, weekly {{weekly}}%',
    {
      fiveH: fiveH !== null ? String(fiveH) : '—',
      weekly: weekly !== null ? String(weekly) : '—'
    }
  )

  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          data-testid="agy-composer-dual-ring-quota"
          onMouseDown={(event) => event.preventDefault()}
          className="inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-2xs tabular-nums text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        >
          <AgyDualRingSvg
            fiveHourPercent={fiveH}
            weeklyPercent={weekly}
            fiveHourTone={quota.fiveHourTone}
            weeklyTone={quota.weeklyTone}
            size={18}
          />
          {!compact ? (
            <span className="flex items-center gap-1 font-medium">
              <span className={cn(toneTextClass(quota.fiveHourTone))}>
                {fiveH !== null ? `${fiveH}%` : '—'}
              </span>
              <span className="text-muted-foreground/50">/</span>
              <span className={cn(toneTextClass(quota.weeklyTone))}>
                {weekly !== null ? `${weekly}%` : '—'}
              </span>
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={8}
        className="w-72"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">
                {t('agyPowertools.quota.title', 'AGY Dual-Ring Quota')}
              </p>
              <p className="text-3xs text-muted-foreground">
                {t(
                  'agyPowertools.quota.subtitle',
                  'Outer ring: 5-hour rolling · Inner ring: weekly pool'
                )}
              </p>
            </div>
            {onRefresh ? (
              <Button
                type="button"
                variant="ghost-muted"
                size="icon-xs"
                aria-label={t('agyPowertools.quota.refreshAria', 'Refresh Antigravity quota')}
                onClick={onRefresh}
              >
                <RefreshCw
                  className={cn('size-3.5', quota.status === 'fetching' && 'animate-spin')}
                />
              </Button>
            ) : null}
          </div>

          <div className="mt-3 space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground">
                  {t('agyPowertools.quota.fiveHour', '5-hour window')}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  <strong className={cn('font-semibold', toneTextClass(quota.fiveHourTone))}>
                    {fiveH !== null ? `${fiveH}%` : '—'}
                  </strong>{' '}
                  {t('agyPowertools.quota.resetsIn', '· resets in {{countdown}}', {
                    countdown: formatQuotaResetCountdown(quota.fiveHourResetsAtMs)
                  })}
                </span>
              </div>
              <Progress value={fiveH ?? 0} className="h-1.5" />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground">
                  {t('agyPowertools.quota.weekly', 'Weekly cycle')}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  <strong className={cn('font-semibold', toneTextClass(quota.weeklyTone))}>
                    {weekly !== null ? `${weekly}%` : '—'}
                  </strong>{' '}
                  {t('agyPowertools.quota.resetsIn', '· resets in {{countdown}}', {
                    countdown: formatQuotaResetCountdown(quota.weeklyResetsAtMs)
                  })}
                </span>
              </div>
              <Progress value={weekly ?? 0} className="h-1.5" />
            </div>
          </div>

          {quota.pools.length > 0 ? (
            <div className="mt-3 border-t border-border pt-2.5">
              <p className="mb-1.5 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('agyPowertools.quota.poolBreakdown', 'Pool breakdown')}
              </p>
              <ul className="space-y-1.5 text-xs">
                {quota.pools.map((pool) => (
                  <li key={pool.id} className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-foreground">
                      {pool.groupName}
                      <span className="ml-1 text-3xs text-muted-foreground">({pool.window})</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      <span className={cn('font-medium', toneTextClass(pool.tone))}>
                        {pool.remainingPercent}%
                      </span>{' '}
                      · {formatQuotaResetCountdown(pool.resetsAtMs)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="mt-3 border-t border-border pt-2 text-2xs text-muted-foreground">
              {quota.error ??
                t('agyPowertools.quota.waiting', 'Waiting for native Antigravity quota telemetry.')}
            </p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
