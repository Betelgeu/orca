import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgyCurrencyCode } from '../../../../../shared/antigravity-powertools/agy-powertools-settings'
import { formatAgyCurrency } from '../../../../../shared/antigravity-powertools/agy-pricing-table'
import { formatQuotaResetCountdown } from '../../../../../shared/antigravity-powertools/agy-quota-math'
import type {
  AgyModelHealthRow,
  AgyModelHealthStatus
} from '../../../../../shared/antigravity-powertools/agy-powertools-types'

const MODEL_DOT_CLASSES = [
  'agy-model-dot-0',
  'agy-model-dot-1',
  'agy-model-dot-2',
  'agy-model-dot-3',
  'agy-model-dot-4'
] as const

const TIMELINE_SLOTS = 24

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

function healthPillMeta(
  status: AgyModelHealthStatus,
  t: Translate
): { label: string; className: string } {
  switch (status) {
    case 'healthy':
      return { label: t('agyPowertools.health.healthy', 'Healthy'), className: 'agy-pill-ok' }
    case 'degraded':
      return { label: t('agyPowertools.health.degraded', 'Degraded'), className: 'agy-pill-warn' }
    case 'limited':
      return {
        label: t('agyPowertools.health.limited', 'Limited'),
        className: 'agy-pill-critical'
      }
    case 'idle':
      return {
        label: t('agyPowertools.health.idle', 'Idle'),
        className: 'border border-border bg-muted/60 text-muted-foreground'
      }
  }
}

function quotaBarClass(remainingPercent: number): string {
  if (remainingPercent <= 15) {
    return 'agy-bar-critical'
  }
  if (remainingPercent <= 40) {
    return 'agy-bar-warn'
  }
  return 'agy-bar-ok'
}

function buildHealthTimelineSlots(row: AgyModelHealthRow): ('ok' | 'err' | 'empty')[] {
  if (row.requests <= 0) {
    return Array.from({ length: TIMELINE_SLOTS }, () => 'empty')
  }
  const errSlots =
    row.errors > 0
      ? Math.max(
          1,
          Math.min(TIMELINE_SLOTS, Math.round((row.errors / row.requests) * TIMELINE_SLOTS))
        )
      : 0
  const slots: ('ok' | 'err' | 'empty')[] = Array.from({ length: TIMELINE_SLOTS }, () => 'ok')
  for (let i = 0; i < errSlots; i += 1) {
    const pos = Math.min(
      TIMELINE_SLOTS - 1,
      Math.floor(((i + 1) * TIMELINE_SLOTS) / (errSlots + 1))
    )
    slots[pos] = 'err'
  }
  return slots
}

export function AgyModelHealthTable({
  models,
  currency
}: {
  models: readonly AgyModelHealthRow[]
  currency: AgyCurrencyCode
}): React.JSX.Element {
  const t = useTranslate()
  const totalReqs = models.reduce((acc, m) => acc + m.requests, 0)
  const totalErrs = models.reduce((acc, m) => acc + m.errors, 0)
  const overallSuccessPct =
    totalReqs > 0 ? Math.round(((totalReqs - totalErrs) / totalReqs) * 100) : 100

  return (
    <div
      data-testid="agy-model-health-table"
      className="agy-surface-card overflow-hidden rounded-xl border border-border bg-card/75"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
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
        <span className="agy-pill-ok shrink-0 rounded-full px-2 py-0.5 text-2xs font-semibold tabular-nums">
          {t('agyPowertools.health.overallSuccess', '{{percent}}% success', {
            percent: String(overallSuccessPct)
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
        <>
          <div className="space-y-2 border-b border-border/80 px-4 py-3">
            {models.map((row, idx) => {
              const slots = buildHealthTimelineSlots(row)
              const successPct =
                row.requests > 0
                  ? Math.round(((row.requests - row.errors) / row.requests) * 100)
                  : 100
              return (
                <div
                  key={`timeline-${row.modelId}`}
                  className="grid grid-cols-[minmax(0,11rem)_1fr_auto] items-center gap-3"
                >
                  <span className="flex min-w-0 items-center gap-2 text-2xs font-medium text-foreground">
                    <span
                      className={cn(
                        'size-2 shrink-0 rounded-full',
                        MODEL_DOT_CLASSES[idx % MODEL_DOT_CLASSES.length]
                      )}
                    />
                    <span className="truncate">{row.displayName}</span>
                  </span>
                  <div className="grid grid-cols-24 gap-1" aria-hidden="true">
                    {slots.map((slot, sIdx) => (
                      <span
                        key={sIdx}
                        className={cn(
                          'block h-3 rounded-[3px]',
                          slot === 'ok'
                            ? 'agy-health-slot-ok'
                            : slot === 'err'
                              ? 'agy-health-slot-err'
                              : 'agy-health-slot-empty'
                        )}
                      />
                    ))}
                  </div>
                  <span className="w-9 text-right text-2xs font-semibold tabular-nums text-muted-foreground">
                    {successPct}%
                  </span>
                </div>
              )
            })}
          </div>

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
                {models.map((row, idx) => {
                  const pill = healthPillMeta(row.status, t)
                  return (
                    <tr key={row.modelId} className="hover:bg-accent/40">
                      <td className="max-w-44 truncate px-3 py-2 font-medium text-foreground">
                        <span className="flex items-center gap-2">
                          <span
                            className={cn(
                              'size-2 shrink-0 rounded-full',
                              MODEL_DOT_CLASSES[idx % MODEL_DOT_CLASSES.length]
                            )}
                          />
                          <span className="truncate">{row.displayName}</span>
                        </span>
                      </td>
                      <td className="px-2.5 py-2">
                        <span
                          className={cn(
                            'inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-3xs font-semibold leading-none',
                            pill.className
                          )}
                        >
                          {pill.label}
                        </span>
                      </td>
                      <td className="px-2.5 py-2 text-right text-foreground">{row.requests}</td>
                      <td
                        className={cn(
                          'px-2.5 py-2 text-right font-medium',
                          row.errorRatePercent >= 5
                            ? 'agy-tone-critical'
                            : row.errorRatePercent > 0
                              ? 'agy-tone-warn'
                              : 'text-muted-foreground'
                        )}
                      >
                        {row.errorRatePercent}%
                      </td>
                      <td className="px-2.5 py-2 text-right text-muted-foreground">
                        {formatLatency(row.avgTtftMs)}
                      </td>
                      <td className="px-2.5 py-2 text-right text-foreground">
                        {row.avgTps !== null
                          ? t('agyPowertools.throughput.rateShort', '{{tps}} tok/s', {
                              tps: String(row.avgTps)
                            })
                          : '—'}
                      </td>
                      <td className="agy-tone-ok px-2.5 py-2 text-right font-semibold">
                        {row.cacheHitRatePercent !== null ? `${row.cacheHitRatePercent}%` : '—'}
                      </td>
                      <td className="px-2.5 py-2 text-right text-foreground">
                        {formatCompactTokens(row.totalTokens)}
                      </td>
                      <td className="px-2.5 py-2 text-right font-medium text-foreground">
                        {formatAgyCurrency(row.costUsd, currency)}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground">
                        {row.quotaRemainingPercent !== null ? (
                          <div className="inline-flex flex-col items-end gap-1">
                            <span>
                              <strong className="font-semibold text-foreground">
                                {row.quotaRemainingPercent}%
                              </strong>{' '}
                              · {formatQuotaResetCountdown(row.quotaResetsAtMs)}
                            </span>
                            <div className="h-1 w-16 overflow-hidden rounded-full bg-muted">
                              <div
                                style={{
                                  width: `${Math.max(0, Math.min(100, row.quotaRemainingPercent))}%`
                                }}
                                className={cn(
                                  'h-full rounded-full',
                                  quotaBarClass(row.quotaRemainingPercent)
                                )}
                              />
                            </div>
                          </div>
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
        </>
      )}
    </div>
  )
}
