import { Badge } from '@/components/ui/badge'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgyCurrencyCode } from '../../../../../shared/antigravity-powertools/agy-powertools-settings'
import { formatAgyCurrency } from '../../../../../shared/antigravity-powertools/agy-pricing-table'
import { formatQuotaResetCountdown } from '../../../../../shared/antigravity-powertools/agy-quota-math'
import type {
  AgyModelHealthRow,
  AgyModelHealthStatus
} from '../../../../../shared/antigravity-powertools/agy-powertools-types'

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(2)}M`
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}k`
  }
  return String(tokens)
}

function formatLatency(ms: number | null): string {
  if (ms === null) {
    return '—'
  }
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`
  }
  return `${Math.round(ms)}ms`
}

function healthBadgeVariant(
  status: AgyModelHealthStatus,
  t: Translate
): { label: string; variant: 'secondary' | 'warning' | 'destructive' | 'outline' } {
  switch (status) {
    case 'healthy':
      return { label: t('agyPowertools.health.healthy', 'Healthy'), variant: 'secondary' }
    case 'degraded':
      return { label: t('agyPowertools.health.degraded', 'Degraded'), variant: 'warning' }
    case 'limited':
      return { label: t('agyPowertools.health.limited', 'Limited'), variant: 'destructive' }
    case 'idle':
      return { label: t('agyPowertools.health.idle', 'Idle'), variant: 'outline' }
  }
}

export function AgyModelHealthTable({
  models,
  currency
}: {
  models: readonly AgyModelHealthRow[]
  currency: AgyCurrencyCode
}): React.JSX.Element {
  const t = useTranslate()
  return (
    <div
      data-testid="agy-model-health-table"
      className="overflow-hidden rounded-xl border border-border bg-card/60 shadow-xs"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <div>
          <h4 className="text-xs font-semibold text-foreground">
            {t('agyPowertools.health.title', 'Model Health & Pool Status')}
          </h4>
          <p className="text-2xs text-muted-foreground">
            {t(
              'agyPowertools.health.subtitle',
              'Live availability, latency, error rate, cache efficiency, and quota pool headroom'
            )}
          </p>
        </div>
        <span className="text-2xs tabular-nums text-muted-foreground">
          {t('agyPowertools.health.modelCount', '{{count}} models', {
            count: models.length
          })}
        </span>
      </div>

      {models.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-muted-foreground">
          {t(
            'agyPowertools.health.empty',
            'No Antigravity requests recorded in the selected window yet.'
          )}
        </div>
      ) : (
        <div className="overflow-x-auto scrollbar-sleek">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/30 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                <th className="px-3 py-2">{t('agyPowertools.health.colModel', 'Model')}</th>
                <th className="px-2.5 py-2">{t('agyPowertools.health.colHealth', 'Health')}</th>
                <th className="px-2.5 py-2 text-right">
                  {t('agyPowertools.health.colReqs', 'Reqs')}
                </th>
                <th className="px-2.5 py-2 text-right">
                  {t('agyPowertools.health.colErr', 'Err %')}
                </th>
                <th className="px-2.5 py-2 text-right">
                  {t('agyPowertools.health.colTtft', 'TTFT')}
                </th>
                <th className="px-2.5 py-2 text-right">
                  {t('agyPowertools.health.colSpeed', 'Speed')}
                </th>
                <th className="px-2.5 py-2 text-right">
                  {t('agyPowertools.health.colCache', 'Cache')}
                </th>
                <th className="px-2.5 py-2 text-right">
                  {t('agyPowertools.health.colTokens', 'Tokens')}
                </th>
                <th className="px-2.5 py-2 text-right">
                  {t('agyPowertools.health.colCost', 'Ref Cost')}
                </th>
                <th className="px-3 py-2 text-right">
                  {t('agyPowertools.health.colQuota', 'Pool Quota')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70 tabular-nums">
              {models.map((row) => {
                const badge = healthBadgeVariant(row.status, t)
                return (
                  <tr key={row.modelId} className="hover:bg-accent/40">
                    <td className="max-w-44 truncate px-3 py-2 font-medium text-foreground">
                      {row.displayName}
                    </td>
                    <td className="px-2.5 py-2">
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </td>
                    <td className="px-2.5 py-2 text-right text-foreground">{row.requests}</td>
                    <td
                      className={cn(
                        'px-2.5 py-2 text-right',
                        row.errorRatePercent > 0 ? 'text-destructive' : 'text-muted-foreground'
                      )}
                    >
                      {row.errorRatePercent}%
                    </td>
                    <td className="px-2.5 py-2 text-right text-muted-foreground">
                      {formatLatency(row.avgTtftMs)}
                    </td>
                    <td className="px-2.5 py-2 text-right text-foreground">
                      {row.avgTps !== null
                        ? t('agyPowertools.throughput.rateShort', '{{tps}} t/s', {
                            tps: String(row.avgTps)
                          })
                        : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right text-chart-2">
                      {row.cacheHitRatePercent !== null ? `${row.cacheHitRatePercent}%` : '—'}
                    </td>
                    <td className="px-2.5 py-2 text-right text-foreground">
                      {formatCompactTokens(row.totalTokens)}
                    </td>
                    <td className="px-2.5 py-2 text-right text-foreground">
                      {formatAgyCurrency(row.costUsd, currency)}
                    </td>
                    <td className="px-3 py-2 text-right text-muted-foreground">
                      {row.quotaRemainingPercent !== null ? (
                        <span>
                          <strong className="font-medium text-foreground">
                            {row.quotaRemainingPercent}%
                          </strong>{' '}
                          · {formatQuotaResetCountdown(row.quotaResetsAtMs)}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
