import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleAlert,
  Cpu,
  Loader2,
  Pin,
  PinOff
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { formatAgyCurrency } from '../../../../shared/antigravity-powertools/agy-pricing-table'
import { formatQuotaResetCountdown } from '../../../../shared/antigravity-powertools/agy-quota-math'
import type {
  AgyAgentLivePhase,
  AgyDualRingQuotaSnapshot,
  AgyStepItem,
  AgySubagentSummary
} from '../../../../shared/antigravity-powertools/agy-powertools-types'
import { AgyDualRingSvg } from './AgyDualRingQuota'
import { AgyMatrixProgressBar } from './AgyMatrixProgressBar'
import { AgyParticleSphere } from './AgyParticleSphere'

function phaseLabel(phase: AgyAgentLivePhase, t: Translate): string {
  switch (phase) {
    case 'thinking':
      return t('agyPowertools.phase.thinking', 'Thinking')
    case 'tool':
      return t('agyPowertools.phase.tool', 'Running tool')
    case 'streaming':
      return t('agyPowertools.phase.streaming', 'Streaming')
    case 'waiting':
      return t('agyPowertools.phase.waiting', 'Waiting')
    case 'error':
      return t('agyPowertools.phase.error', 'Error')
    case 'idle':
      return t('agyPowertools.phase.idle', 'Idle')
  }
}

function StepIcon({ status }: { status: AgyStepItem['status'] }): React.JSX.Element {
  if (status === 'complete') {
    return <CheckCircle2 className="size-3.5 shrink-0 text-chart-2" />
  }
  if (status === 'running') {
    return (
      <Loader2 className="size-3.5 shrink-0 animate-spin text-chart-1 motion-reduce:animate-none" />
    )
  }
  if (status === 'failed') {
    return <CircleAlert className="size-3.5 shrink-0 text-destructive" />
  }
  return <Circle className="size-3.5 shrink-0 text-muted-foreground/50" />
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

export type AgyBotLiveHudProps = {
  phase: AgyAgentLivePhase
  phaseDetail?: string
  steps: readonly AgyStepItem[]
  quota: AgyDualRingQuotaSnapshot
  subagents: AgySubagentSummary
  showParticleSphere?: boolean
  defaultCollapsed?: boolean
  pinnedNarrow?: boolean
  onTogglePinNarrow?: () => void
  className?: string
}

export function AgyBotLiveHud({
  phase,
  phaseDetail,
  steps,
  quota,
  subagents,
  showParticleSphere = true,
  defaultCollapsed = false,
  pinnedNarrow = false,
  onTogglePinNarrow,
  className
}: AgyBotLiveHudProps): React.JSX.Element {
  const t = useTranslate()
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const completedCount = steps.filter(
    (s) => s.status === 'complete' || s.status === 'skipped'
  ).length
  const activeStep = steps.find((s) => s.status === 'running')

  return (
    <section
      data-testid="agy-bot-live-hud"
      data-collapsed={collapsed ? 'true' : 'false'}
      data-pinned-narrow={pinnedNarrow ? 'true' : 'false'}
      aria-label={t('agyPowertools.hud.aria', 'AGY Live HUD')}
      className={cn(
        '@container/agy-hud rounded-xl border border-border bg-card text-card-foreground shadow-xs',
        pinnedNarrow && 'sticky top-2 z-10',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-expanded={!collapsed}
          data-testid="agy-bot-hud-collapse-toggle"
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {collapsed ? (
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span className="truncate text-xs font-semibold text-foreground">
            {t('agyPowertools.hud.title', 'AGY HUD')}
          </span>
          <Badge variant="secondary">{phaseLabel(phase, t)}</Badge>
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {collapsed ? (
            <span className="flex items-center gap-1.5 text-2xs tabular-nums text-muted-foreground">
              <span>
                {completedCount}/{steps.length}
              </span>
              <AgyDualRingSvg
                fiveHourPercent={quota.fiveHourRemainingPercent}
                weeklyPercent={quota.weeklyRemainingPercent}
                fiveHourTone={quota.fiveHourTone}
                weeklyTone={quota.weeklyTone}
                size={15}
              />
            </span>
          ) : null}
          {onTogglePinNarrow ? (
            <Button
              type="button"
              variant={pinnedNarrow ? 'secondary' : 'ghost-muted'}
              size="icon-xs"
              data-testid="agy-bot-hud-pin-toggle"
              aria-label={
                pinnedNarrow
                  ? t('agyPowertools.hud.unpinNarrow', 'Unpin HUD in narrow windows')
                  : t('agyPowertools.hud.pinNarrow', 'Pin HUD in narrow windows')
              }
              aria-pressed={pinnedNarrow}
              onClick={onTogglePinNarrow}
            >
              {pinnedNarrow ? (
                <Pin className="size-3.5 text-foreground" />
              ) : (
                <PinOff className="size-3.5" />
              )}
            </Button>
          ) : null}
        </div>
      </div>

      {collapsed ? (
        <div className="border-t border-border/70 px-3 py-2">
          <AgyMatrixProgressBar steps={steps} compact />
          {activeStep ? (
            <p className="mt-1.5 truncate text-2xs text-muted-foreground">{activeStep.title}</p>
          ) : null}
        </div>
      ) : (
        <div className="space-y-3 border-t border-border/70 p-3">
          <div className="flex items-center gap-3">
            {showParticleSphere ? <AgyParticleSphere phase={phase} size={46} /> : null}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-medium text-foreground">
                  {phaseDetail ||
                    activeStep?.title ||
                    t('agyPowertools.hud.ready', 'Ready for next step')}
                </p>
              </div>
              <AgyMatrixProgressBar steps={steps} />
            </div>
          </div>

          {steps.length > 0 ? (
            <ul className="max-h-40 space-y-1 overflow-y-auto scrollbar-sleek pr-1 text-xs">
              {steps.map((step) => (
                <li
                  key={`${step.status}:${step.title}`}
                  className={cn(
                    'flex items-start gap-2 rounded-md px-1.5 py-1',
                    step.status === 'running' && 'bg-accent/60 text-foreground',
                    step.status === 'complete' && 'text-muted-foreground',
                    step.status === 'pending' && 'text-muted-foreground/80',
                    step.status === 'failed' && 'bg-destructive/10 text-destructive'
                  )}
                >
                  <StepIcon status={step.status} />
                  <span className="min-w-0 flex-1 leading-snug">{step.title}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="grid grid-cols-1 gap-2 @[280px]/agy-hud:grid-cols-2">
            <div className="rounded-lg border border-border bg-muted/30 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('agyPowertools.hud.quota', 'Quota')}
                </span>
                <AgyDualRingSvg
                  fiveHourPercent={quota.fiveHourRemainingPercent}
                  weeklyPercent={quota.weeklyRemainingPercent}
                  fiveHourTone={quota.fiveHourTone}
                  weeklyTone={quota.weeklyTone}
                  size={16}
                />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between text-2xs tabular-nums">
                <span className="text-muted-foreground">
                  {t('agyPowertools.hud.fiveHourShort', '5h')}
                </span>
                <span className="font-medium text-foreground">
                  {quota.fiveHourRemainingPercent !== null
                    ? `${quota.fiveHourRemainingPercent}%`
                    : '—'}
                  <span className="ml-1 text-3xs text-muted-foreground">
                    ({formatQuotaResetCountdown(quota.fiveHourResetsAtMs)})
                  </span>
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between text-2xs tabular-nums">
                <span className="text-muted-foreground">
                  {t('agyPowertools.hud.weeklyShort', 'Weekly')}
                </span>
                <span className="font-medium text-foreground">
                  {quota.weeklyRemainingPercent !== null ? `${quota.weeklyRemainingPercent}%` : '—'}
                  <span className="ml-1 text-3xs text-muted-foreground">
                    ({formatQuotaResetCountdown(quota.weeklyResetsAtMs)})
                  </span>
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/30 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-3xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t('agyPowertools.hud.subagents', 'Subagents')}
                </span>
                <Cpu className="size-3.5 text-muted-foreground" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between text-2xs tabular-nums">
                <span className="text-muted-foreground">
                  {t('agyPowertools.hud.activeDone', 'Active / Done')}
                </span>
                <span className="font-medium text-foreground">
                  {subagents.activeCount} / {subagents.completedCount}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between text-2xs tabular-nums">
                <span className="text-muted-foreground">
                  {t('agyPowertools.hud.usage', 'Usage')}
                </span>
                <span className="font-medium text-foreground">
                  {t('agyPowertools.hud.usageTokens', '{{tokens}} tok', {
                    tokens: formatCompactTokens(subagents.totalTokens)
                  })}
                  {subagents.totalCostUsd !== null
                    ? ` · ${formatAgyCurrency(subagents.totalCostUsd)}`
                    : ''}
                </span>
              </div>
            </div>
          </div>

          {subagents.entries.length > 0 ? (
            <ul className="space-y-1 border-t border-border/70 pt-2 text-2xs">
              {subagents.entries.slice(0, 3).map((entry) => (
                <li
                  key={entry.conversationId}
                  className="flex items-center justify-between gap-2 text-muted-foreground"
                >
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span
                      className={cn(
                        'size-1.5 shrink-0 rounded-full',
                        entry.status === 'running'
                          ? 'bg-chart-1'
                          : entry.status === 'error'
                            ? 'bg-destructive'
                            : 'bg-chart-2'
                      )}
                    />
                    <span className="truncate text-foreground">{entry.label}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {formatCompactTokens(entry.totalTokens)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </section>
  )
}
