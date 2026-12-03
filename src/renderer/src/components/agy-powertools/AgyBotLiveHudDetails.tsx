import { CheckCircle2, CircleAlert, Loader2 } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { formatAgyCurrency } from '../../../../shared/antigravity-powertools/agy-pricing-table'
import type { AgySubagentSummary } from '../../../../shared/antigravity-powertools/agy-powertools-types'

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

export function AgyBotLiveHudSubagentsSection({
  subagents
}: {
  subagents: AgySubagentSummary
}): React.JSX.Element | null {
  const t = useTranslate()

  if (subagents.entries.length === 0) {
    return null
  }

  return (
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
          {subagents.totalCostUsd !== null ? ` · ${formatAgyCurrency(subagents.totalCostUsd)}` : ''}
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
                {entry.totalTokens > 0 ? (
                  <span
                    className={cn(
                      'font-medium',
                      entry.status === 'running' ? 'agy-ctx-messages-text' : 'agy-tone-ok'
                    )}
                  >
                    {formatCompactTokens(entry.totalTokens)}
                  </span>
                ) : null}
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
  )
}
