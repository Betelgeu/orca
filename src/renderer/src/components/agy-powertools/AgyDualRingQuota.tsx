import { RefreshCw } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Button } from '@/components/ui/button'
import { useIntlLocale, useTranslate } from '@/i18n/use-translate'
import { formatResetsInCaption } from '../status-bar/usage/usage-reset-caption'
import { useResetCountdownClock } from '../status-bar/usage/useResetCountdownClock'
import { cn } from '@/lib/class-names'
import { computeDualRingArcs } from '../../../../shared/antigravity-powertools/agy-quota-math'
import type {
  AgyDualRingQuotaSnapshot,
  AgyQuotaTone
} from '../../../../shared/antigravity-powertools/agy-powertools-types'

function toneTextClass(tone: AgyQuotaTone, ring: 'fiveHour' | 'weekly' = 'fiveHour'): string {
  if (tone === 'critical') {
    return 'agy-tone-critical'
  }
  if (tone === 'warn') {
    return 'agy-tone-warn'
  }
  if (tone === 'ok') {
    return ring === 'weekly' ? 'agy-tone-weekly' : 'agy-tone-ok'
  }
  return 'text-muted-foreground'
}

function toneBarClass(tone: AgyQuotaTone, ring: 'fiveHour' | 'weekly' = 'fiveHour'): string {
  if (tone === 'critical') {
    return 'agy-bar-critical'
  }
  if (tone === 'warn') {
    return 'agy-bar-warn'
  }
  return ring === 'weekly' ? 'agy-bar-weekly' : 'agy-bar-ok'
}

function worstTone(a: AgyQuotaTone, b: AgyQuotaTone): AgyQuotaTone {
  const rank: Record<AgyQuotaTone, number> = { unknown: 0, ok: 1, warn: 2, critical: 3 }
  return rank[a] >= rank[b] ? a : b
}

function triggerPillClass(tone: AgyQuotaTone): string {
  if (tone === 'critical') {
    return 'agy-pill-critical'
  }
  if (tone === 'warn') {
    return 'agy-pill-warn'
  }
  if (tone === 'ok') {
    return 'agy-pill-ok'
  }
  return 'border border-border/70 bg-card/70 text-muted-foreground'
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
  const gap = size >= 20 ? 1.8 : 1.5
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
        className="text-muted-foreground/20"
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
          className={toneTextClass(fiveHourTone, 'fiveHour')}
        />
      ) : null}
      <circle
        cx={half}
        cy={half}
        r={arcs.innerRadius}
        fill="none"
        stroke="currentColor"
        strokeWidth={innerStroke}
        className="text-muted-foreground/15"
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
          className={toneTextClass(weeklyTone, 'weekly')}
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
  const locale = useIntlLocale()
  const now = useResetCountdownClock([
    quota.fiveHourResetsAtMs,
    quota.weeklyResetsAtMs,
    ...quota.pools.map((pool) => pool.resetsAtMs)
  ])
  const resetCaption = (at: number | null): string => {
    const caption = formatResetsInCaption(at, now, locale, t)
    return caption ? `· ${caption}` : ''
  }
  const fiveH = quota.fiveHourRemainingPercent
  const weekly = quota.weeklyRemainingPercent
  const overallTone = worstTone(quota.fiveHourTone, quota.weeklyTone)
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
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-full px-2 text-2xs tabular-nums outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring',
            triggerPillClass(overallTone)
          )}
        >
          <AgyDualRingSvg
            fiveHourPercent={fiveH}
            weeklyPercent={weekly}
            fiveHourTone={quota.fiveHourTone}
            weeklyTone={quota.weeklyTone}
            size={16}
          />
          {!compact ? (
            <span className="flex items-center gap-1 font-semibold">
              <span className={toneTextClass(quota.fiveHourTone, 'fiveHour')}>
                {fiveH !== null ? `${fiveH}%` : '—'}
              </span>
              <span className="opacity-45">/</span>
              <span className={toneTextClass(quota.weeklyTone, 'weekly')}>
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
        className="w-76"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">
                {t('agyPowertools.quota.title', 'Account Quota')}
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

          <div className="mt-3 space-y-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <span
                    className={cn(
                      'size-2 rounded-full',
                      toneBarClass(quota.fiveHourTone, 'fiveHour')
                    )}
                  />
                  {t('agyPowertools.quota.fiveHour', '5-hour window')}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  <strong
                    className={cn('font-semibold', toneTextClass(quota.fiveHourTone, 'fiveHour'))}
                  >
                    {fiveH !== null ? `${fiveH}%` : '—'}
                  </strong>{' '}
                  {resetCaption(quota.fiveHourResetsAtMs)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/80">
                <div
                  style={{ width: `${Math.max(0, Math.min(100, fiveH ?? 0))}%` }}
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    toneBarClass(quota.fiveHourTone, 'fiveHour')
                  )}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 font-medium text-foreground">
                  <span
                    className={cn('size-2 rounded-full', toneBarClass(quota.weeklyTone, 'weekly'))}
                  />
                  {t('agyPowertools.quota.weekly', 'Weekly cycle')}
                </span>
                <span className="tabular-nums text-muted-foreground">
                  <strong
                    className={cn('font-semibold', toneTextClass(quota.weeklyTone, 'weekly'))}
                  >
                    {weekly !== null ? `${weekly}%` : '—'}
                  </strong>{' '}
                  {resetCaption(quota.weeklyResetsAtMs)}
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/80">
                <div
                  style={{ width: `${Math.max(0, Math.min(100, weekly ?? 0))}%` }}
                  className={cn(
                    'h-full rounded-full transition-all duration-300',
                    toneBarClass(quota.weeklyTone, 'weekly')
                  )}
                />
              </div>
            </div>
          </div>

          {quota.pools.length > 0 ? (
            <div className="mt-3.5 border-t border-border/80 pt-2.5">
              <p className="mb-2 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t('agyPowertools.quota.poolBreakdown', 'Pool breakdown')}
              </p>
              <ul className="space-y-2 text-xs">
                {quota.pools.map((pool) => {
                  const ring = pool.window === 'weekly' ? 'weekly' : 'fiveHour'
                  return (
                    <li key={pool.id} className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                          <span className="truncate">
                            {pool.groupName === 'Gemini Models'
                              ? t('agyPowertools.quota.geminiPool', 'Gemini models')
                              : pool.groupName === 'Claude and GPT models'
                                ? t('agyPowertools.quota.thirdPartyPool', 'Claude and GPT models')
                                : pool.groupName}
                          </span>
                          <span className="rounded bg-muted px-1 py-0.5 text-3xs font-normal text-muted-foreground">
                            {pool.window === 'weekly'
                              ? t('agyPowertools.hud.weeklyShort', 'Weekly')
                              : pool.window === '5h'
                                ? t('agyPowertools.hud.fiveHourShort', '5h')
                                : t('agyPowertools.quota.otherWindow', 'Other')}
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">
                          <span className={cn('font-semibold', toneTextClass(pool.tone, ring))}>
                            {pool.remainingPercent}%
                          </span>{' '}
                          {resetCaption(pool.resetsAtMs)}
                        </span>
                      </div>
                      <div className="h-1 w-full overflow-hidden rounded-full bg-muted/70">
                        <div
                          style={{ width: `${Math.max(0, Math.min(100, pool.remainingPercent))}%` }}
                          className={cn('h-full rounded-full', toneBarClass(pool.tone, ring))}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : null}
          {quota.error || quota.pools.length === 0 ? (
            <p className="mt-3 border-t border-border pt-2 text-2xs text-muted-foreground">
              {quota.error ??
                t('agyPowertools.quota.waiting', 'Waiting for native Antigravity quota telemetry.')}
            </p>
          ) : null}
        </div>
      </PopoverContent>
    </Popover>
  )
}
