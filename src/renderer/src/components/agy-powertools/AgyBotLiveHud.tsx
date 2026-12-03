import { useState } from 'react'
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleAlert,
  Loader2,
  Pin,
  PinOff
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate, type Translate } from '@/i18n/use-translate'
import { cn } from '@/lib/class-names'
import { buildTwentyDotMatrix } from '../../../../shared/antigravity-powertools/agy-step-matrix'
import type {
  AgyAgentLivePhase,
  AgyDualRingQuotaSnapshot,
  AgyStepItem,
  AgySubagentSummary
} from '../../../../shared/antigravity-powertools/agy-powertools-types'
import { AgyBotLiveHudQuotaAndSubagents } from './AgyBotLiveHudDetails'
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

function phasePillClass(phase: AgyAgentLivePhase): string {
  switch (phase) {
    case 'streaming':
      return 'agy-pill-ok'
    case 'waiting':
      return 'agy-pill-warn'
    case 'error':
      return 'agy-pill-critical'
    case 'thinking':
    case 'tool':
      return 'agy-info-pill'
    case 'idle':
      return 'border border-border bg-muted/60 text-muted-foreground'
  }
}

function StepIcon({ status }: { status: AgyStepItem['status'] }): React.JSX.Element {
  if (status === 'complete') {
    return <CheckCircle2 className="agy-tone-ok size-3.5 shrink-0" />
  }
  if (status === 'running') {
    return (
      <Loader2 className="agy-ctx-messages-text size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
    )
  }
  if (status === 'failed') {
    return <CircleAlert className="agy-tone-critical size-3.5 shrink-0" />
  }
  return <Circle className="size-3.5 shrink-0 text-muted-foreground/45" />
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
  const matrix = buildTwentyDotMatrix(steps)
  const activeStep = steps.find((s) => s.status === 'running')

  return (
    <section
      data-testid="agy-bot-live-hud"
      data-collapsed={collapsed ? 'true' : 'false'}
      data-pinned-narrow={pinnedNarrow ? 'true' : 'false'}
      aria-label={t('agyPowertools.hud.aria', 'AGY Live HUD')}
      className={cn(
        'agy-surface-card @container/agy-hud rounded-xl border border-border bg-card text-card-foreground',
        pinnedNarrow && 'sticky top-2 z-10',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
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
          <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-foreground">
            {t('agyPowertools.hud.title', 'Task Progress')}
          </span>
          {steps.length > 0 ? (
            <span className="agy-info-pill shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-semibold tabular-nums leading-none">
              {matrix.completedCount}/{matrix.totalCount}
            </span>
          ) : null}
          {!collapsed ? (
            <span
              className={cn(
                'shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-3xs font-medium leading-none',
                phasePillClass(phase)
              )}
            >
              {phaseLabel(phase, t)}
            </span>
          ) : null}
        </button>

        <div className="flex shrink-0 items-center gap-1">
          {collapsed ? (
            <span className="flex items-center gap-1 rounded-full border border-border/70 bg-muted/50 px-1.5 py-0.5 text-3xs font-medium tabular-nums text-foreground">
              <AgyDualRingSvg
                fiveHourPercent={quota.fiveHourRemainingPercent}
                weeklyPercent={quota.weeklyRemainingPercent}
                fiveHourTone={quota.fiveHourTone}
                weeklyTone={quota.weeklyTone}
                size={13}
              />
              <span>
                {quota.fiveHourRemainingPercent !== null
                  ? `${quota.fiveHourRemainingPercent}%`
                  : '—'}
              </span>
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
                <Pin className="agy-ctx-messages-text size-3.5" />
              ) : (
                <PinOff className="size-3.5" />
              )}
            </Button>
          ) : null}
        </div>
      </div>

      {collapsed ? (
        <div className="space-y-2 border-t border-border/70 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2 text-2xs">
            <span className="truncate font-medium text-foreground">
              {activeStep?.title || phaseDetail || phaseLabel(phase, t)}
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-muted-foreground">
              {matrix.percent}%
            </span>
          </div>
          <AgyMatrixProgressBar steps={steps} compact hideHeader />
          <div className="flex items-center justify-between gap-2 text-3xs tabular-nums text-muted-foreground">
            <span>
              {t('agyPowertools.hud.quota', 'Quota')}{' '}
              <strong className="agy-tone-ok font-semibold">
                {quota.fiveHourRemainingPercent !== null
                  ? `${quota.fiveHourRemainingPercent}%`
                  : '—'}
              </strong>{' '}
              /{' '}
              <strong className="agy-tone-weekly font-semibold">
                {quota.weeklyRemainingPercent !== null ? `${quota.weeklyRemainingPercent}%` : '—'}
              </strong>
            </span>
            {subagents.totalCount > 0 ? (
              <span>
                {t('agyPowertools.hud.subagents', 'Subagents')} {subagents.activeCount}/
                {subagents.totalCount}
              </span>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="space-y-3 border-t border-border/70 p-3">
          <div className="flex items-center gap-3">
            {showParticleSphere ? <AgyParticleSphere phase={phase} size={46} /> : null}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-semibold text-foreground">
                  {phaseDetail ||
                    activeStep?.title ||
                    t('agyPowertools.hud.ready', 'Ready for next step')}
                </p>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
                  {matrix.percent}%
                </span>
              </div>
              <AgyMatrixProgressBar steps={steps} hideHeader />
            </div>
          </div>

          {steps.length > 0 ? (
            <ul className="max-h-60 space-y-1 overflow-y-auto scrollbar-sleek pr-1 text-xs">
              {steps.map((step) => (
                <li
                  key={`${step.status}:${step.title}`}
                  className={cn(
                    'flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors',
                    step.status === 'running' &&
                      'border border-border/80 bg-accent/70 font-medium text-foreground',
                    step.status === 'complete' && 'text-muted-foreground',
                    step.status === 'pending' && 'text-muted-foreground/75',
                    step.status === 'failed' && 'agy-pill-critical'
                  )}
                >
                  <StepIcon status={step.status} />
                  <span className="min-w-0 flex-1 leading-snug">{step.title}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <AgyBotLiveHudQuotaAndSubagents quota={quota} subagents={subagents} />
        </div>
      )}
    </section>
  )
}
