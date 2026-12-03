import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import {
  buildTwentyDotMatrix,
  type MatrixDotState
} from '../../../../shared/antigravity-powertools/agy-step-matrix'
import type {
  AgyAgentLivePhase,
  AgyStepItem
} from '../../../../shared/antigravity-powertools/agy-powertools-types'

function dotClass(state: MatrixDotState): string {
  switch (state) {
    case 'complete':
      return 'agy-matrix-dot-complete'
    case 'running':
      return 'agy-matrix-dot-running animate-pulse motion-reduce:animate-none'
    case 'failed':
      return 'agy-matrix-dot-failed'
    case 'skipped':
      return 'agy-matrix-dot-skipped'
    case 'pending':
      return 'agy-matrix-dot-pending'
  }
}

export function AgyMatrixProgressBar({
  steps,
  activePhase,
  compact = false,
  hideHeader = false
}: {
  steps: readonly AgyStepItem[]
  activePhase?: AgyAgentLivePhase
  compact?: boolean
  hideHeader?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const matrix = buildTwentyDotMatrix(steps)
  const indeterminateActive =
    steps.length === 0 &&
    (activePhase === 'thinking' || activePhase === 'tool' || activePhase === 'streaming')
  const dots = indeterminateActive
    ? matrix.dots.map((state, idx) => (idx < 3 ? ('running' as const) : state))
    : matrix.dots

  return (
    <div data-testid="agy-matrix-progress-bar" className="space-y-1.5">
      {!hideHeader ? (
        <div className="flex items-center justify-between gap-2 text-2xs">
          <span className="font-medium text-muted-foreground">
            {matrix.totalCount > 0
              ? t('agyPowertools.hud.stepsProgress', '{{completed}}/{{total}} steps', {
                  completed: String(matrix.completedCount),
                  total: String(matrix.totalCount)
                })
              : t('agyPowertools.hud.noSteps', 'No active steps')}
          </span>
          <span className="font-semibold tabular-nums text-foreground">{matrix.percent}%</span>
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={matrix.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('agyPowertools.hud.matrixAria', 'Task checklist progress: {{percent}}%', {
          percent: String(matrix.percent)
        })}
        className={cn(
          'grid grid-cols-20 items-center rounded-full border border-border/70 bg-muted/45',
          compact ? 'gap-0.5 px-1.5 py-1' : 'gap-1 px-2 py-1.5'
        )}
      >
        {dots.map((state, idx) => (
          <span
            key={idx}
            data-dot-state={state}
            className={cn(
              'mx-auto block rounded-full transition-colors duration-200',
              compact ? 'size-1.5' : 'size-1.5',
              dotClass(state)
            )}
          />
        ))}
      </div>
    </div>
  )
}
