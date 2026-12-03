import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { getIntlLocale } from '@/i18n/i18n'
import { useTranslate, type Translate } from '@/i18n/use-translate'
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

function formatDateRange(startMs: number, endMs: number): string {
  const locale = getIntlLocale()
  const fmt = (ms: number): string =>
    new Date(ms).toLocaleDateString(locale, { month: 'short', day: 'numeric' })
  return `${fmt(startMs)} – ${fmt(endMs)}`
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
  const cycleSubtitle = snapshot
    ? range === 'weeklyQuota'
      ? snapshot.cycleWindow.resetsAtMs
        ? t('agyPowertools.analytics.cycleWithReset', 'Cycle {{dates}} · Resets in {{countdown}}', {
            dates: formatDateRange(snapshot.cycleWindow.startMs, snapshot.cycleWindow.endMs),
            countdown: formatQuotaResetCountdown(snapshot.cycleWindow.resetsAtMs)
          })
        : t('agyPowertools.analytics.cycleDates', 'Cycle {{dates}}', {
            dates: formatDateRange(snapshot.cycleWindow.startMs, snapshot.cycleWindow.endMs)
          })
      : rangeLabel(range, t)
    : t('agyPowertools.analytics.loading', 'Loading native Antigravity telemetry…')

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
              className="w-52"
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
        <div className="rounded-xl border border-border bg-card/60 p-3 shadow-xs">
          <p className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('agyPowertools.analytics.kpiRequests', 'Requests')}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
            {snapshot ? snapshot.totalRequests.toLocaleString('en-US') : '—'}
          </p>
          <p className="mt-0.5 text-2xs tabular-nums text-muted-foreground">
            {snapshot
              ? t('agyPowertools.analytics.kpiRequestsSub', '{{ok}} ok · {{err}} err', {
                  ok: String(snapshot.successfulRequests),
                  err: String(snapshot.errorRequests)
                })
              : t('agyPowertools.common.waiting', 'Waiting…')}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card/60 p-3 shadow-xs">
          <p className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('agyPowertools.analytics.kpiTokens', 'Total Tokens')}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
            {snapshot ? formatCompact(snapshot.totalTokens) : '—'}
          </p>
          <p className="mt-0.5 text-3xs tabular-nums text-muted-foreground">
            {snapshot
              ? t(
                  'agyPowertools.analytics.kpiTokensSub',
                  'In {{in}} · Out {{out}} · CR {{cr}} · CW {{cw}}',
                  {
                    in: formatCompact(snapshot.inputTokens),
                    out: formatCompact(snapshot.outputTokens),
                    cr: formatCompact(snapshot.cacheReadTokens),
                    cw: formatCompact(snapshot.cacheWriteTokens)
                  }
                )
              : t('agyPowertools.common.waiting', 'Waiting…')}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card/60 p-3 shadow-xs">
          <p className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('agyPowertools.analytics.kpiCache', 'Cache Hit Rate')}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-chart-2">
            {snapshot?.cacheHitRatePercent !== null && snapshot?.cacheHitRatePercent !== undefined
              ? `${snapshot.cacheHitRatePercent}%`
              : '—'}
          </p>
          <p className="mt-0.5 text-2xs tabular-nums text-muted-foreground">
            {snapshot
              ? t('agyPowertools.analytics.kpiCacheSaved', 'Est. saved {{amount}}', {
                  amount: formatAgyCurrency(snapshot.estimatedCacheSavingsUsd, currency)
                })
              : t('agyPowertools.common.waiting', 'Waiting…')}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card/60 p-3 shadow-xs">
          <p className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('agyPowertools.analytics.kpiCost', 'Reference Cost')}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-foreground">
            {snapshot ? formatAgyCurrency(snapshot.estimatedCostUsd, currency) : '—'}
          </p>
          <p className="mt-0.5 text-2xs tabular-nums text-muted-foreground">
            {snapshot?.avgTps !== null && snapshot?.avgTps !== undefined
              ? t('agyPowertools.analytics.kpiAvgSpeed', 'Avg {{tps}} tok/s', {
                  tps: String(snapshot.avgTps)
                })
              : t('agyPowertools.analytics.kpiCostNote', 'API pricing reference')}
          </p>
        </div>
      </div>

      {snapshot ? (
        <>
          <AgyActivityHeatmap
            cells={snapshot.heatmap}
            totalTokens={snapshot.heatmapTotalTokens}
            activeDays={snapshot.heatmapActiveDays}
          />
          <AgyModelHealthTable models={snapshot.models} currency={currency} />
        </>
      ) : null}
    </div>
  )
}
