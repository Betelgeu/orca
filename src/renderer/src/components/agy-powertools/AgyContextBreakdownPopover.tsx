import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { classifyContextCategoryKey } from '../../../../shared/antigravity-powertools/agy-context-breakdown'
import type { AgyContextBreakdownSnapshot } from '../../../../shared/antigravity-powertools/agy-powertools-types'

const RING_SIZE = 16
const RING_STROKE = 2.1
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

export function categorySwatchClass(
  key: string,
  tone: 'active' | 'cached' | 'free',
  label = ''
): string {
  if (tone === 'free') {
    return 'agy-ctx-free'
  }
  const semantic = classifyContextCategoryKey(label, key.replace(/-\d+$/, ''))
  switch (semantic) {
    case 'system':
      return 'agy-ctx-system'
    case 'skills':
      return 'agy-ctx-skills'
    case 'subagents':
      return 'agy-ctx-subagents'
    case 'rules':
      return 'agy-ctx-rules'
    case 'tools':
      return 'agy-ctx-tools'
    case 'attachments':
      return 'agy-ctx-attachments'
    case 'messages':
      return 'agy-ctx-messages'
    case 'unspecified':
    default:
      return 'agy-ctx-unspecified'
  }
}

export function localizedCategoryLabel(key: string, fallback: string, t: Translate): string {
  const semantic = classifyContextCategoryKey(fallback, key.replace(/-\d+$/, ''))
  switch (semantic) {
    case 'messages':
      return t('agyPowertools.context.catMessages', 'Chat Messages')
    case 'system':
      return t('agyPowertools.context.catSystem', 'System Prompt')
    case 'tools':
      return t('agyPowertools.context.catTools', 'System Tools')
    case 'skills':
      return t('agyPowertools.context.catSkills', 'Skills')
    case 'subagents':
      return t('agyPowertools.context.catSubagents', 'Subagents')
    case 'rules':
      return t('agyPowertools.context.catRules', 'Rules')
    case 'attachments':
      return t('agyPowertools.context.catAttachments', 'Attachments & Files')
    case 'unspecified':
      return t('agyPowertools.context.catUnspecified', 'Other Context')
    case 'free':
      return t('agyPowertools.context.catFree', 'Free Space')
    default:
      return fallback
  }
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
  const warn = filled >= 65 && filled < 85
  const cachedPct = snapshot.cacheReusePercent ?? 0
  const freshPct = Math.max(0, Number((100 - cachedPct).toFixed(1)))
  const activeCategories = snapshot.categories.filter((c) => c.tone !== 'free')
  const freeCategory = snapshot.categories.find((c) => c.tone === 'free')
  const denom = Math.max(snapshot.maxTokens ?? snapshot.usedTokens, 1)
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
            'inline-flex h-7 items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-2 text-2xs tabular-nums text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring',
            critical && 'agy-pill-critical',
            warn && 'agy-pill-warn'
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
              className="opacity-20"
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
              className={cn(
                critical ? 'agy-tone-critical' : warn ? 'agy-tone-warn' : 'agy-ctx-messages-text'
              )}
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
        className="w-84"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
      >
        <div className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-3xs font-medium text-muted-foreground">
                {t('agyPowertools.context.title', 'Context Window')}
              </p>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="text-sm font-semibold tabular-nums text-foreground">
                  {t('agyPowertools.context.usedHeadline', 'Used {{percent}}%', {
                    percent: filled.toFixed(1)
                  })}
                </span>
                <span className="text-2xs tabular-nums text-muted-foreground">
                  {formatTokensCompact(snapshot.usedTokens)}
                  {snapshot.maxTokens ? ` / ${formatTokensCompact(snapshot.maxTokens)}` : ''}
                </span>
              </div>
            </div>
            {snapshot.compactions > 0 ? (
              <span className="shrink-0 rounded-full border border-border bg-muted/60 px-2 py-0.5 text-3xs font-medium tabular-nums text-muted-foreground">
                {t('agyPowertools.context.compactedPill', 'Compacted {{count}}×', {
                  count: snapshot.compactions
                })}
              </span>
            ) : null}
          </div>

          <div
            aria-hidden="true"
            className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-muted/80"
          >
            {activeCategories.map((cat) => {
              const pct = Math.max(0.8, (cat.tokens / denom) * 100)
              return (
                <div
                  key={cat.key}
                  style={{ width: `${pct}%` }}
                  className={cn(
                    'h-full border-r border-popover/50 last:border-r-0',
                    categorySwatchClass(cat.key, cat.tone, cat.label)
                  )}
                />
              )
            })}
          </div>

          <ul className="mt-3 space-y-1.5 text-xs">
            {activeCategories.map((cat) => (
              <li key={cat.key} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2 text-foreground">
                    <span
                      className={cn(
                        'size-2 shrink-0 rounded-[2px]',
                        categorySwatchClass(cat.key, cat.tone, cat.label)
                      )}
                    />
                    <span className="truncate">
                      {localizedCategoryLabel(cat.key, cat.label, t)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2.5 tabular-nums">
                    <span className="text-muted-foreground">{formatTokensCompact(cat.tokens)}</span>
                    <span className="w-10 text-right font-medium text-foreground">
                      {cat.percent !== null ? `${cat.percent.toFixed(1)}%` : '—'}
                    </span>
                  </span>
                </div>
                {cat.children && cat.children.length > 0 ? (
                  <ul className="ml-4 space-y-0.5 border-l border-border/70 pl-2.5 text-2xs text-muted-foreground">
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
            {freeCategory ? (
              <li className="flex items-center justify-between gap-2 pt-0.5">
                <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
                  <span className="agy-ctx-free size-2 shrink-0 rounded-[2px]" />
                  <span className="truncate">
                    {localizedCategoryLabel('free', freeCategory.label, t)}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2.5 tabular-nums">
                  <span className="text-muted-foreground">
                    {formatTokensCompact(freeCategory.tokens)}
                  </span>
                  <span className="w-10 text-right font-medium text-muted-foreground">
                    {freeCategory.percent !== null ? `${freeCategory.percent.toFixed(1)}%` : '—'}
                  </span>
                </span>
              </li>
            ) : null}
          </ul>

          <div className="mt-3 space-y-1.5 border-t border-border/80 pt-2.5">
            <div
              aria-hidden="true"
              className="flex h-1.5 w-full overflow-hidden rounded-full bg-muted/70"
            >
              <div style={{ width: `${cachedPct}%` }} className="agy-ctx-messages h-full" />
              <div style={{ width: `${freshPct}%` }} className="agy-ctx-system h-full" />
            </div>
            <div className="flex items-center justify-between text-2xs tabular-nums">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="agy-ctx-messages size-1.5 rounded-full" />
                {t('agyPowertools.context.cachedReuse', 'Cached context reuse')}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-muted-foreground">
                  {formatTokensCompact(snapshot.cachedInputTokens)}
                </span>
                <span className="w-10 text-right font-semibold text-foreground">
                  {cachedPct.toFixed(1)}%
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between text-2xs tabular-nums">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="agy-ctx-system size-1.5 rounded-full" />
                {t('agyPowertools.context.freshInput', 'New input this step')}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-muted-foreground">
                  {formatTokensCompact(snapshot.uncachedInputTokens)}
                </span>
                <span className="w-10 text-right font-medium text-muted-foreground">
                  {freshPct.toFixed(1)}%
                </span>
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-border/60 pt-2 text-3xs text-muted-foreground">
            <span className="truncate">{snapshot.modelName || sourceLabel}</span>
            <span className="shrink-0">{sourceLabel}</span>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
