import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Progress } from '@/components/ui/progress'
import { useTranslate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import type { AgyContextBreakdownSnapshot } from '../../../../shared/antigravity-powertools/agy-powertools-types'

const RING_SIZE = 16
const RING_STROKE = 2
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

function formatTokensCompact(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(2)}M`
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1)}k`
  }
  return String(Math.round(count))
}

function categorySwatchClass(key: string, tone: 'active' | 'cached' | 'free'): string {
  if (tone === 'free') {
    return 'bg-muted-foreground/25'
  }
  if (key === 'system') {
    return 'bg-chart-1'
  }
  if (key === 'skills') {
    return 'bg-chart-5'
  }
  if (key === 'tools') {
    return 'bg-chart-4'
  }
  if (key === 'attachments') {
    return 'bg-chart-3'
  }
  return 'bg-chart-2'
}

export function AgyContextBreakdownPopover({
  snapshot,
  defaultOpen = false
}: {
  snapshot: AgyContextBreakdownSnapshot
  defaultOpen?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const filled = Math.max(0, Math.min(100, snapshot.usedPercent ?? 0))
  const critical = filled >= 85
  const cachedPct = snapshot.cacheReusePercent ?? 0
  const activeCategories = snapshot.categories.filter((c) => c.tone !== 'free')
  const freeCategory = snapshot.categories.find((c) => c.tone === 'free')
  const sourceLabel =
    snapshot.source === 'native-db'
      ? t('agyPowertools.context.sourceNative', 'AGY native telemetry')
      : snapshot.source

  return (
    <Popover defaultOpen={defaultOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="agy-composer-context-trigger"
          aria-label={t(
            'agyPowertools.context.triggerAria',
            'Context window {{percent}}% used ({{used}})',
            {
              percent: String(filled),
              used: formatTokensCompact(snapshot.usedTokens)
            }
          )}
          onMouseDown={(event) => event.preventDefault()}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 rounded-md px-1.5 text-2xs tabular-nums text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring',
            critical && 'text-destructive'
          )}
        >
          <svg
            width={RING_SIZE}
            height={RING_SIZE}
            viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
            aria-hidden="true"
            className="-rotate-90 shrink-0"
          >
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={RING_STROKE}
              className="opacity-25"
            />
            <circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth={RING_STROKE}
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - filled / 100)}
            />
          </svg>
          <span className="font-medium">
            {snapshot.usedPercent !== null
              ? `${snapshot.usedPercent < 0.1 && snapshot.usedTokens > 0 ? '<0.1' : snapshot.usedPercent.toFixed(1)}%`
              : formatTokensCompact(snapshot.usedTokens)}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="end"
        sideOffset={8}
        className="w-80"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="p-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">
                {t('agyPowertools.context.title', 'Context Breakdown')}
              </p>
              {snapshot.modelName ? (
                <p className="truncate text-3xs text-muted-foreground">{snapshot.modelName}</p>
              ) : null}
            </div>
            <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
              <strong className="font-semibold text-foreground">
                {formatTokensCompact(snapshot.usedTokens)}
              </strong>
              {snapshot.maxTokens ? ` / ${formatTokensCompact(snapshot.maxTokens)}` : ''}
            </span>
          </div>

          <Progress value={filled} className="mt-2 h-1.5" />

          <div className="mt-2.5 flex items-center justify-between rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-2xs">
            <span className="text-muted-foreground">
              {t('agyPowertools.context.cacheSplit', 'Cached vs uncached input')}
            </span>
            <span className="tabular-nums text-foreground">
              <strong className="text-chart-2">
                {formatTokensCompact(snapshot.cachedInputTokens)}
              </strong>{' '}
              {t('agyPowertools.context.cacheDetail', 'cached ({{percent}}%) · {{fresh}} fresh', {
                percent: String(cachedPct),
                fresh: formatTokensCompact(snapshot.uncachedInputTokens)
              })}
            </span>
          </div>

          <ul className="mt-3 space-y-1.5 text-xs">
            {activeCategories.map((cat) => (
              <li key={cat.key} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-1.5 text-foreground">
                    <span
                      className={cn(
                        'size-2 shrink-0 rounded-full',
                        categorySwatchClass(cat.key, cat.tone)
                      )}
                    />
                    <span className="truncate">{cat.label}</span>
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {formatTokensCompact(cat.tokens)}
                    {cat.percent !== null ? ` (${cat.percent}%)` : ''}
                  </span>
                </div>
                {cat.children && cat.children.length > 0 ? (
                  <ul className="ml-3.5 space-y-0.5 border-l border-border pl-2 text-2xs text-muted-foreground">
                    {cat.children.slice(0, 4).map((child) => (
                      <li key={child.label} className="flex items-center justify-between gap-2">
                        <span className="truncate">{child.label}</span>
                        <span className="shrink-0 tabular-nums">
                          {formatTokensCompact(child.tokens)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>

          {freeCategory ? (
            <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2 text-xs">
              <span className="text-muted-foreground">{freeCategory.label}</span>
              <span className="tabular-nums font-medium text-foreground">
                {formatTokensCompact(freeCategory.tokens)}
                {freeCategory.percent !== null ? ` (${freeCategory.percent}%)` : ''}
              </span>
            </div>
          ) : null}

          <div className="mt-2 flex items-center justify-between text-3xs text-muted-foreground">
            <span>
              {t('agyPowertools.context.source', 'Source: {{source}}', { source: sourceLabel })}
            </span>
            {snapshot.compactions > 0 ? (
              <span>
                {t('agyPowertools.context.compactions', 'Compactions: {{count}}', {
                  count: snapshot.compactions
                })}
              </span>
            ) : null}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
