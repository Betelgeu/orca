import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import {
  buildTwentyDotMatrix,
  type MatrixDotState
} from '../../../../shared/antigravity-powertools/agy-step-matrix'
import type { AgyStepItem } from '../../../../shared/antigravity-powertools/agy-powertools-types'

function dotClass(state: MatrixDotState): string {
  switch (state) {
    case 'complete':
      return 'bg-chart-2'
    case 'running':
      return 'bg-chart-1 animate-pulse motion-reduce:animate-none'
    case 'failed':
      return 'bg-destructive'
    case 'skipped':
      return 'bg-muted-foreground/45'
    case 'pending':
      return 'bg-muted-foreground/20'
  }
}

export function AgyMatrixProgressBar({
  steps,
  compact = false
}: {
  steps: readonly AgyStepItem[]
  compact?: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const matrix = buildTwentyDotMatrix(steps)

  return (
    <div data-testid="agy-matrix-progress-bar" className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-2xs">
        <span className="font-medium text-foreground">
          {matrix.totalCount > 0
            ? t('agyPowertools.hud.stepsProgress', '{{completed}}/{{total}} steps', {
                completed: String(matrix.completedCount),
                total: String(matrix.totalCount)
              })
            : t('agyPowertools.hud.noSteps', 'No active steps')}
        </span>
        <span className="tabular-nums text-muted-foreground">{matrix.percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={matrix.percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={t('agyPowertools.hud.matrixAria', 'Task checklist progress: {{percent}}%', {
          percent: String(matrix.percent)
        })}
        className={cn('grid grid-cols-20', compact ? 'gap-0.5' : 'gap-1')}
      >
        {matrix.dots.map((state, idx) => (
          <span
            key={idx}
            data-dot-state={state}
            className={cn(
              'block rounded-[2px] transition-colors duration-200',
              compact ? 'h-1.5' : 'h-2',
              dotClass(state)
            )}
          />
        ))}
      </div>
    </div>
  )
}
