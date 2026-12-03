import { useEffect, useRef, useState } from 'react'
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
  AgyStepItem,
  AgySubagentSummary
} from '../../../../shared/antigravity-powertools/agy-powertools-types'
import { AgyBotLiveHudSubagentsSection } from './AgyBotLiveHudDetails'
import { AgyMatrixProgressBar } from './AgyMatrixProgressBar'
import { AgyParticleSphere } from './AgyParticleSphere'

const HOVER_CLOSE_DELAY_MS = 160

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

const PHASE_PILL_CLASSES = new Map<AgyAgentLivePhase, string>([
  ['streaming', 'agy-pill-ok'],
  ['waiting', 'agy-pill-warn'],
  ['error', 'agy-pill-critical'],
  ['thinking', 'agy-info-pill'],
  ['tool', 'agy-info-pill'],
  ['idle', 'border border-border bg-muted/60 text-muted-foreground']
])

function StepIcon({ status }: { status: AgyStepItem['status'] }): React.JSX.Element {
  return status === 'complete' ? (
    <CheckCircle2 className="agy-tone-ok size-3.5 shrink-0" />
  ) : status === 'running' ? (
    <Loader2 className="agy-ctx-messages-text size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
  ) : status === 'failed' ? (
    <CircleAlert className="agy-tone-critical size-3.5 shrink-0" />
  ) : (
    <Circle className="size-3.5 shrink-0 text-muted-foreground/45" />
  )
}

export type AgyBotLiveHudProps = {
  phase: AgyAgentLivePhase
  phaseDetail?: string
  steps: readonly AgyStepItem[]
  subagents: AgySubagentSummary
  showParticleSphere?: boolean
  mode?: 'floating' | 'card'
  defaultOpen?: boolean
  defaultCollapsed?: boolean
  pinnedNarrow?: boolean
  onTogglePinNarrow?: () => void
  className?: string
}

function TaskProgressBody({
  phase,
  phaseDetail,
  steps,
  subagents,
  showParticleSphere
}: {
  phase: AgyAgentLivePhase
  phaseDetail?: string
  steps: readonly AgyStepItem[]
  subagents: AgySubagentSummary
  showParticleSphere: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const matrix = buildTwentyDotMatrix(steps)
  const activeStep = steps.find((s) => s.status === 'running')
  const headline =
    phaseDetail?.trim() ||
    activeStep?.title ||
    (phase !== 'idle' ? phaseLabel(phase, t) : t('agyPowertools.hud.ready', 'Ready for next step'))

  return (
    <div className="space-y-3 border-t border-border/70 p-3">
      <div className="flex items-center gap-3">
        {showParticleSphere ? <AgyParticleSphere phase={phase} size={44} /> : null}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-semibold text-foreground" title={headline}>
              {headline}
            </p>
            <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
              {matrix.percent}%
            </span>
          </div>
          <AgyMatrixProgressBar steps={steps} activePhase={phase} hideHeader />
        </div>
      </div>

      {steps.length > 0 ? (
        <ul className="max-h-56 space-y-1 overflow-y-auto scrollbar-sleek pr-1 text-xs">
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

      <AgyBotLiveHudSubagentsSection subagents={subagents} />
    </div>
  )
}

export function AgyBotLiveHud({
  phase,
  phaseDetail,
  steps,
  subagents,
  showParticleSphere = true,
  mode = 'floating',
  defaultOpen = false,
  defaultCollapsed = false,
  pinnedNarrow = false,
  onTogglePinNarrow,
  className
}: AgyBotLiveHudProps): React.JSX.Element {
  const t = useTranslate()
  const [collapsed, setCollapsed] = useState(defaultCollapsed)
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(defaultOpen)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const matrix = buildTwentyDotMatrix(steps)
  const activeStep = steps.find((s) => s.status === 'running')

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const openPopover = (): void => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setHovered(true)
  }

  const scheduleClosePopover = (): void => {
    if (closeTimerRef.current !== null) {
      clearTimeout(closeTimerRef.current)
    }
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null
      setHovered(false)
    }, HOVER_CLOSE_DELAY_MS)
  }

  if (mode === 'floating') {
    const isOpen = hovered || pinned
    const isLive = phase !== 'idle'
    const compactDetail = phaseDetail?.trim() || activeStep?.title || phaseLabel(phase, t)

    return (
      <div
        data-testid="agy-bot-live-hud-floating"
        data-open={isOpen ? 'true' : 'false'}
        data-pinned={pinned ? 'true' : 'false'}
        className={cn('relative inline-flex flex-col items-start', className)}
        onMouseEnter={openPopover}
        onMouseLeave={scheduleClosePopover}
      >
        {isOpen ? (
          <section
            data-testid="agy-bot-live-hud"
            aria-label={t('agyPowertools.hud.aria', 'AGY Live HUD')}
            className="agy-surface-card @container/agy-hud absolute bottom-full left-0 z-30 mb-2 w-96 max-w-[calc(100vw-2rem)] rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
          >
            <div className="flex items-center justify-between gap-2 px-3 py-2">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0 whitespace-nowrap text-xs font-semibold text-foreground">
                  {t('agyPowertools.hud.title', 'Task Progress')}
                </span>
                {steps.length > 0 ? (
                  <span className="agy-info-pill shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-semibold tabular-nums leading-none">
                    {matrix.completedCount}/{matrix.totalCount}
                  </span>
                ) : null}
                <span
                  className={cn(
                    'shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-3xs font-medium leading-none',
                    PHASE_PILL_CLASSES.get(phase)
                  )}
                >
                  {phaseLabel(phase, t)}
                </span>
              </div>
              <Button
                type="button"
                variant={pinned ? 'secondary' : 'ghost-muted'}
                size="icon-xs"
                data-testid="agy-bot-hud-pin-toggle"
                aria-label={
                  pinned
                    ? t('agyPowertools.hud.unpinPopover', 'Unpin task progress')
                    : t('agyPowertools.hud.pinPopover', 'Pin task progress open')
                }
                aria-pressed={pinned}
                onClick={() => setPinned((prev) => !prev)}
              >
                {pinned ? (
                  <Pin className="agy-ctx-messages-text size-3.5" />
                ) : (
                  <PinOff className="size-3.5" />
                )}
              </Button>
            </div>
            <TaskProgressBody
              phase={phase}
              phaseDetail={phaseDetail}
              steps={steps}
              subagents={subagents}
              showParticleSphere={showParticleSphere}
            />
          </section>
        ) : null}

        <button
          type="button"
          data-testid="agy-bot-hud-floating-trigger"
          aria-expanded={isOpen}
          aria-label={t('agyPowertools.hud.aria', 'AGY Live HUD')}
          onClick={() => setPinned((prev) => !prev)}
          onFocus={openPopover}
          onBlur={scheduleClosePopover}
          className={cn(
            'agy-surface-card inline-flex h-7 max-w-[290px] items-center gap-1.5 rounded-full border border-border/80 bg-card/95 px-2.5 text-2xs font-medium text-foreground shadow-sm backdrop-blur-sm transition-colors hover:border-border hover:bg-accent/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isOpen && 'border-border bg-accent/80'
          )}
        >
          {showParticleSphere ? (
            <span className="shrink-0">
              <AgyParticleSphere phase={phase} size={18} />
            </span>
          ) : isLive ? (
            <Loader2 className="agy-ctx-messages-text size-3.5 shrink-0 animate-spin motion-reduce:animate-none" />
          ) : (
            <CheckCircle2 className="agy-tone-ok size-3.5 shrink-0" />
          )}
          {steps.length > 0 ? (
            <>
              <span className="shrink-0 font-semibold">
                {t('agyPowertools.hud.title', 'Task Progress')}
              </span>
              <span className="agy-info-pill shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-semibold tabular-nums leading-none">
                {matrix.completedCount}/{matrix.totalCount}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                · {matrix.percent}%
              </span>
            </>
          ) : (
            <>
              <span className="shrink-0 font-semibold">{phaseLabel(phase, t)}</span>
              {compactDetail && compactDetail !== phaseLabel(phase, t) ? (
                <span className="truncate text-muted-foreground">· {compactDetail}</span>
              ) : null}
            </>
          )}
          {subagents.activeCount > 0 ? (
            <span className="agy-pill-ok shrink-0 rounded-full px-1.5 py-0.5 text-3xs font-semibold tabular-nums leading-none">
              +{subagents.activeCount}
            </span>
          ) : null}
        </button>
      </div>
    )
  }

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
                PHASE_PILL_CLASSES.get(phase)
              )}
            >
              {phaseLabel(phase, t)}
            </span>
          ) : null}
        </button>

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
          <AgyMatrixProgressBar steps={steps} activePhase={phase} compact hideHeader />
          {subagents.totalCount > 0 ? (
            <div className="flex items-center justify-end text-3xs tabular-nums text-muted-foreground">
              <span>
                {t('agyPowertools.hud.subagents', 'Subagents')} {subagents.activeCount}/
                {subagents.totalCount}
              </span>
            </div>
          ) : null}
        </div>
      ) : (
        <TaskProgressBody
          phase={phase}
          phaseDetail={phaseDetail}
          steps={steps}
          subagents={subagents}
          showParticleSphere={showParticleSphere}
        />
      )}
    </section>
  )
}
