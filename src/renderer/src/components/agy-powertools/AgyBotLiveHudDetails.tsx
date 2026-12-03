import { CheckCircle2, CircleAlert, Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { formatAgyCurrency } from '../../../../shared/antigravity-powertools/agy-pricing-table'
import { formatQuotaResetCountdown } from '../../../../shared/antigravity-powertools/agy-quota-math'
import type {
  AgyDualRingQuotaSnapshot,
  AgyQuotaTone,
  AgySubagentSummary
} from '../../../../shared/antigravity-powertools/agy-powertools-types'
import { AgyDualRingSvg } from './AgyDualRingQuota'

function quotaBarClass(tone: AgyQuotaTone, ring: 'fiveHour' | 'weekly'): string {
  if (tone === 'critical') {
    return 'agy-bar-critical'
  }
  if (tone === 'warn') {
    return 'agy-bar-warn'
  }
  return ring === 'weekly' ? 'agy-bar-weekly' : 'agy-bar-ok'
}

function formatCompactTokens(tokens: number): string {
  if (tokens >= 1_000_000) {
    return `${(tokens / 1_000_000).toFixed(1)}M`
  }
  if (tokens >= 1_000) {
    return `${(tokens / 1_000).toFixed(1)}k`
  }
  return String(tokens)
}

function shortModelBadge(modelName: string | null): string | null {
  if (!modelName) {
    return null
  }
  if (/neon/i.test(modelName)) {
    return 'Neon'
  }
  if (/hydrogen/i.test(modelName)) {
    return 'Hydrogen'
  }
  if (/carbon/i.test(modelName)) {
    return 'Carbon'
  }
  if (/opus/i.test(modelName)) {
    return 'Opus'
  }
  if (/sonnet/i.test(modelName)) {
    return 'Sonnet'
  }
  return modelName.split(/\s+/)[0] ?? null
}

export function AgyBotLiveHudQuotaAndSubagents({
  quota,
  subagents
}: {
  quota: AgyDualRingQuotaSnapshot
  subagents: AgySubagentSummary
}): React.JSX.Element {
  const t = useTranslate()

  return (
    <>
      <div className="space-y-2 border-t border-border/70 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-2xs font-semibold text-foreground">
            {t('agyPowertools.hud.currentQuota', 'Current Quota')}
            <span className="rounded-full bg-muted px-1.5 py-0.5 text-3xs tabular-nums text-muted-foreground">
              {Math.max(quota.pools.length, 2)}
            </span>
          </span>
          <AgyDualRingSvg
            fiveHourPercent={quota.fiveHourRemainingPercent}
            weeklyPercent={quota.weeklyRemainingPercent}
            fiveHourTone={quota.fiveHourTone}
            weeklyTone={quota.weeklyTone}
            size={15}
          />
        </div>

        <div className="grid grid-cols-1 gap-2 @[280px]/agy-hud:grid-cols-2">
          <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
            <div className="flex items-baseline justify-between gap-1 text-2xs tabular-nums">
              <span className="text-muted-foreground">
                {t('agyPowertools.hud.fiveHourShort', '5h')}
              </span>
              <span className="agy-tone-ok font-semibold">
                {quota.fiveHourRemainingPercent !== null
                  ? `${quota.fiveHourRemainingPercent}%`
                  : '—'}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, quota.fiveHourRemainingPercent ?? 0))}%`
                }}
                className={cn('h-full rounded-full', quotaBarClass(quota.fiveHourTone, 'fiveHour'))}
              />
            </div>
            <p className="mt-1 text-3xs tabular-nums text-muted-foreground">
              {formatQuotaResetCountdown(quota.fiveHourResetsAtMs)}
            </p>
          </div>

          <div className="rounded-lg border border-border/70 bg-muted/25 px-2.5 py-2">
            <div className="flex items-baseline justify-between gap-1 text-2xs tabular-nums">
              <span className="text-muted-foreground">
                {t('agyPowertools.hud.weeklyShort', 'Weekly')}
              </span>
              <span className="agy-tone-weekly font-semibold">
                {quota.weeklyRemainingPercent !== null ? `${quota.weeklyRemainingPercent}%` : '—'}
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, quota.weeklyRemainingPercent ?? 0))}%`
                }}
                className={cn('h-full rounded-full', quotaBarClass(quota.weeklyTone, 'weekly'))}
              />
            </div>
            <p className="mt-1 text-3xs tabular-nums text-muted-foreground">
              {formatQuotaResetCountdown(quota.weeklyResetsAtMs)}
            </p>
          </div>
        </div>
      </div>

      {subagents.entries.length > 0 ? (
        <div className="space-y-1.5 border-t border-border/70 pt-2.5">
          <div className="flex items-center justify-between gap-2 text-2xs">
            <span className="flex items-center gap-1.5 font-semibold text-foreground">
              {t('agyPowertools.hud.subagents', 'Subagents')}
              <span className="agy-info-pill rounded-full px-1.5 py-0.5 text-3xs font-semibold tabular-nums leading-none">
                {subagents.totalCount}
              </span>
            </span>
            <span className="tabular-nums text-muted-foreground">
              {formatCompactTokens(subagents.totalTokens)}
              {subagents.totalCostUsd !== null
                ? ` · ${formatAgyCurrency(subagents.totalCostUsd)}`
                : ''}
            </span>
          </div>
          <ul className="space-y-1 text-2xs">
            {subagents.entries.slice(0, 3).map((entry) => {
              const chip = shortModelBadge(entry.modelName)
              return (
                <li
                  key={entry.conversationId}
                  title={entry.label}
                  className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-muted/20 px-2 py-1.5"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    {entry.status === 'running' ? (
                      <Loader2 className="agy-ctx-messages-text size-3 shrink-0 animate-spin motion-reduce:animate-none" />
                    ) : entry.status === 'error' ? (
                      <CircleAlert className="agy-tone-critical size-3 shrink-0" />
                    ) : (
                      <CheckCircle2 className="agy-tone-ok size-3 shrink-0" />
                    )}
                    <span className="truncate font-medium text-foreground">{entry.label}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
                    <span
                      className={cn(
                        'font-medium',
                        entry.status === 'running' ? 'agy-ctx-messages-text' : 'agy-tone-ok'
                      )}
                    >
                      {formatCompactTokens(entry.totalTokens)}
                    </span>
                    {chip ? (
                      <span className="rounded border border-border bg-card px-1.5 py-0.5 text-3xs text-muted-foreground">
                        {chip}
                      </span>
                    ) : null}
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      ) : null}
    </>
  )
}
