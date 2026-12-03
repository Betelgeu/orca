import { useId } from 'react'
import { ArrowLeftRight, Layers, Receipt, RefreshCw, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useIntlLocale, useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import {
  AGY_ANALYTICS_RANGES,
  AGY_CURRENCY_CODES,
  isAgyAnalyticsRange,
  isAgyCurrencyCode,
  isAgyPricingMode,
  type AgyAnalyticsRange,
  type AgyCurrencyCode,
  type AgyPricingMode
} from '../../../../../shared/antigravity-powertools/agy-powertools-settings'
import { formatAgyCurrency } from '../../../../../shared/antigravity-powertools/agy-pricing-table'
import { formatQuotaResetCountdown } from '../../../../../shared/antigravity-powertools/agy-quota-math'
import type { AgyWeeklyAnalyticsSnapshot } from '../../../../../shared/antigravity-powertools/agy-powertools-types'
import { AgyActivityHeatmap } from './AgyActivityHeatmap'
import { AgyModelHealthTable } from './AgyModelHealthTable'
import { AgyUsageDistributionCard } from './AgyUsageDistributionCard'

function rangeLabel(range: AgyAnalyticsRange, t: Translate): string {
  switch (range) {
    case 'weeklyQuota':
      return t('agyPowertools.analytics.rangeWeeklyQuota', 'Weekly Quota Cycle')
    case '24h':
      return t('agyPowertools.analytics.range24h', 'Last 24 Hours')
    case '7d':
      return t('agyPowertools.analytics.range7d', 'Last 7 Days')
    case '30d':
      return t('agyPowertools.analytics.range30d', 'Last 30 Days')
    case 'all':
      return t('agyPowertools.analytics.rangeAll', 'All Recorded History')
  }
}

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

function formatDateRange(startMs: number, endMs: number, locale: string): string {
  const fmt = (ms: number): string =>
    new Date(ms).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
  return `${fmt(startMs)} – ${fmt(endMs)}`
}

function KpiMiniSparkline({
  values,
  strokeVar
}: {
  values: readonly number[]
  strokeVar: string
}): React.JSX.Element {
  const uid = useId().replace(/:/g, '')
  const safeValues = values.length >= 2 ? values : [0, 0]
  const max = Math.max(...safeValues, 1)
  const w = 160
  const h = 26
  const pts = safeValues.map((v, i) => {
    const x = Number(((i / Math.max(1, safeValues.length - 1)) * w).toFixed(1))
    const y = Number((h - 3 - (v / max) * (h - 6)).toFixed(1))
    return `${x},${y}`
  })
  const poly = pts.join(' ')
  const area = `0,${h} ${poly} ${w},${h}`

  return (
    <svg
      width="100%"
      height={26}
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      className="mt-2 block"
    >
      <defs>
        <linearGradient id={`kpi-area-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeVar} stopOpacity="0.22" />
          <stop offset="100%" stopColor={strokeVar} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#kpi-area-${uid})`} />
      <polyline
        fill="none"
        stroke={strokeVar}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        points={poly}
      />
    </svg>
  )
}

export function AgyAnalyticsDashboard({
  snapshot,
  loading,
  range,
  currency,
  pricingMode,
  onRangeChange,
  onCurrencyChange,
  onPricingModeChange,
  onRefresh
}: {
  snapshot: AgyWeeklyAnalyticsSnapshot | null
  loading: boolean
  range: AgyAnalyticsRange
  currency: AgyCurrencyCode
  pricingMode: AgyPricingMode
  onRangeChange: (next: AgyAnalyticsRange) => void
  onCurrencyChange: (next: AgyCurrencyCode) => void
  onPricingModeChange: (next: AgyPricingMode) => void
  onRefresh: () => void
}): React.JSX.Element {
  const t = useTranslate()
  const locale = useIntlLocale()
  const cycleSubtitle = snapshot
    ? range === 'weeklyQuota'
      ? snapshot.cycleWindow.resetsAtMs
        ? t('agyPowertools.analytics.cycleWithReset', 'Cycle {{dates}} · Resets in {{countdown}}', {
            dates: formatDateRange(
              snapshot.cycleWindow.startMs,
              snapshot.cycleWindow.endMs,
              locale
            ),
            countdown: formatQuotaResetCountdown(snapshot.cycleWindow.resetsAtMs)
          })
        : t('agyPowertools.analytics.cycleDates', 'Cycle {{dates}}', {
            dates: formatDateRange(snapshot.cycleWindow.startMs, snapshot.cycleWindow.endMs, locale)
          })
      : rangeLabel(range, t)
    : t('agyPowertools.analytics.loading', 'Loading native Antigravity telemetry…')

  const recentActiveCells = (snapshot?.heatmap ?? []).filter((c) => !c.isFuture).slice(-24)
  const reqTrend = recentActiveCells.map((c) => c.requests)
  const tokTrend = recentActiveCells.map((c) => c.tokens)

  return (
    <div data-testid="agy-analytics-dashboard" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-settings-heading font-semibold text-foreground">
            {t('agyPowertools.analytics.title', 'Weekly Quota Cycle Analytics')}
          </h3>
          <p className="text-settings-detail text-muted-foreground">{cycleSubtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={range}
            onValueChange={(v) => {
              if (isAgyAnalyticsRange(v)) {
                onRangeChange(v)
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-48"
              aria-label={t('agyPowertools.analytics.rangeAria', 'Analytics range')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AGY_ANALYTICS_RANGES.map((key) => (
                <SelectItem key={key} value={key}>
                  {rangeLabel(key, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={pricingMode}
            onValueChange={(v) => {
              if (isAgyPricingMode(v)) {
                onPricingModeChange(v)
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-28"
              aria-label={t('agyPowertools.analytics.pricingAria', 'Pricing mode')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="standard">
                {t('agyPowertools.analytics.pricingStandard', 'Standard')}
              </SelectItem>
              <SelectItem value="promo">
                {t('agyPowertools.analytics.pricingPromo', 'Promo')}
              </SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={currency}
            onValueChange={(v) => {
              if (isAgyCurrencyCode(v)) {
                onCurrencyChange(v)
              }
            }}
          >
            <SelectTrigger
              size="sm"
              className="w-20"
              aria-label={t('agyPowertools.analytics.currencyAria', 'Display currency')}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {AGY_CURRENCY_CODES.map((code) => (
                <SelectItem key={code} value={code}>
                  {code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={t('agyPowertools.analytics.refreshAria', 'Refresh analytics')}
            disabled={loading}
            onClick={onRefresh}
          >
            <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="agy-surface-card rounded-xl border border-border bg-card/75 p-3">
          <div className="flex items-center justify-between gap-1">
            <p className="text-2xs font-medium text-muted-foreground">
              {t('agyPowertools.analytics.kpiRequests', 'Requests')}
            </p>
            <ArrowLeftRight className="agy-ctx-messages-text size-3.5 opacity-75" />
          </div>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {snapshot ? snapshot.totalRequests.toLocaleString('en-US') : '—'}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-2xs tabular-nums">
            {snapshot ? (
              <>
                <span className="agy-tone-ok flex items-center gap-1 font-medium">
                  <span className="agy-bar-ok size-1.5 rounded-full" />
                  {t('agyPowertools.analytics.kpiOkCount', '{{count}} ok', {
                    count: snapshot.successfulRequests
                  })}
                </span>
                <span className="agy-tone-critical flex items-center gap-1 font-medium">
                  <span className="agy-bar-critical size-1.5 rounded-full" />
                  {t('agyPowertools.analytics.kpiErrCount', '{{count}} err', {
                    count: snapshot.errorRequests
                  })}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">
                {t('agyPowertools.common.waiting', 'Waiting…')}
              </span>
            )}
          </p>
          <KpiMiniSparkline values={reqTrend} strokeVar="var(--agy-model-0)" />
        </div>

        <div className="agy-surface-card rounded-xl border border-border bg-card/75 p-3">
          <div className="flex items-center justify-between gap-1">
            <p className="text-2xs font-medium text-muted-foreground">
              {t('agyPowertools.analytics.kpiTokens', 'Total Tokens')}
            </p>
            <Layers className="agy-tone-weekly size-3.5 opacity-75" />
          </div>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {snapshot ? formatCompact(snapshot.totalTokens) : '—'}
          </p>
          <p className="mt-1 truncate text-3xs tabular-nums text-muted-foreground">
            {snapshot
              ? t('agyPowertools.analytics.kpiTokensBrief', '{{in}} in / {{out}} out', {
                  in: formatCompact(snapshot.inputTokens + snapshot.cacheReadTokens),
                  out: formatCompact(snapshot.outputTokens)
                })
              : t('agyPowertools.common.waiting', 'Waiting…')}
          </p>
          <KpiMiniSparkline values={tokTrend} strokeVar="var(--agy-spark-mid)" />
        </div>

        <div className="agy-surface-card rounded-xl border border-border bg-card/75 p-3">
          <div className="flex items-center justify-between gap-1">
            <p className="text-2xs font-medium text-muted-foreground">
              {t('agyPowertools.analytics.kpiCache', 'Cache Hit Rate')}
            </p>
            <Zap className="agy-tone-ok size-3.5 opacity-80" />
          </div>
          <p className="agy-tone-ok mt-1 text-xl font-semibold tabular-nums">
            {snapshot?.cacheHitRatePercent !== null && snapshot?.cacheHitRatePercent !== undefined
              ? `${snapshot.cacheHitRatePercent}%`
              : '—'}
          </p>
          <p className="mt-1 truncate text-2xs tabular-nums text-muted-foreground">
            {snapshot
              ? t('agyPowertools.analytics.kpiCacheSaved', 'Est. saved {{amount}}', {
                  amount: formatAgyCurrency(snapshot.estimatedCacheSavingsUsd, currency)
                })
              : t('agyPowertools.common.waiting', 'Waiting…')}
          </p>
          <KpiMiniSparkline values={tokTrend} strokeVar="var(--agy-quota-ok)" />
        </div>

        <div className="agy-surface-card rounded-xl border border-border bg-card/75 p-3">
          <div className="flex items-center justify-between gap-1">
            <p className="text-2xs font-medium text-muted-foreground">
              {t('agyPowertools.analytics.kpiCost', 'Reference Cost')}
            </p>
            <Receipt className="agy-tone-warn size-3.5 opacity-80" />
          </div>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {snapshot ? formatAgyCurrency(snapshot.estimatedCostUsd, currency) : '—'}
          </p>
          <p className="mt-1 truncate text-2xs tabular-nums text-muted-foreground">
            {snapshot?.avgTps !== null && snapshot?.avgTps !== undefined
              ? t('agyPowertools.analytics.kpiAvgSpeed', 'Avg {{tps}} tok/s', {
                  tps: String(snapshot.avgTps)
                })
              : t('agyPowertools.analytics.kpiCostNote', 'API pricing reference')}
          </p>
          <KpiMiniSparkline values={reqTrend} strokeVar="var(--agy-model-1)" />
        </div>
      </div>

      {snapshot ? (
        <>
          <AgyActivityHeatmap
            cells={snapshot.heatmap}
            totalTokens={snapshot.heatmapTotalTokens}
            activeDays={snapshot.heatmapActiveDays}
          />
          <AgyUsageDistributionCard
            models={snapshot.models}
            totalTokens={snapshot.totalTokens}
            totalCostUsd={snapshot.estimatedCostUsd}
            currency={currency}
          />
          <AgyModelHealthTable models={snapshot.models} currency={currency} />
        </>
      ) : null}
    </div>
  )
}
