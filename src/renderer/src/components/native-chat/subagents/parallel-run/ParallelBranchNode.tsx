import { useState } from 'react'
import { AlertCircle, Check, ChevronRight, HelpCircle, Square } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { useNow } from '@/lib/window-activity/use-now'
import { formatNativeChatDuration } from '../../../../../../shared/native-chat/transcript/turns/native-chat-turn-status'
import { NativeChatToolRunIcon } from '../../tools/lines/NativeChatToolIcon'
import type { ParallelRunBranch } from './parallel-run-types'

/** Leaf 1s timer so only the digits re-render while a branch or group runs. */
export function ParallelElapsed({
  startedAt,
  settledAt,
  counting
}: {
  startedAt: number
  settledAt: number | null
  counting: boolean
}): React.JSX.Element {
  const t = useTranslate()
  const now = useNow(1_000, counting)
  const end = counting ? now : (settledAt ?? now)
  return <>{formatNativeChatDuration(Math.max(0, (end - startedAt) / 1000), t)}</>
}

function BranchStateGlyph({ state }: { state: ParallelRunBranch['state'] }): React.JSX.Element {
  if (state === 'working') {
    return (
      <span
        aria-hidden
        className="flex size-4 shrink-0 items-center justify-center rounded-full border border-border bg-muted/60"
      >
        <span className="size-1.5 rounded-full bg-agent-working" />
      </span>
    )
  }
  if (state === 'completed') {
    return (
      <span
        aria-hidden
        className="flex size-4 shrink-0 items-center justify-center rounded-full bg-status-success-background text-status-success"
      >
        <Check className="size-2.5 stroke-[2.5]" />
      </span>
    )
  }
  if (state === 'failed') {
    return (
      <span
        aria-hidden
        className="flex size-4 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive"
      >
        <AlertCircle className="size-3" />
      </span>
    )
  }
  if (state === 'needs-you') {
    return (
      <span
        aria-hidden
        className="flex size-4 shrink-0 items-center justify-center rounded-full bg-status-warning-background text-status-warning"
      >
        <HelpCircle className="size-3" />
      </span>
    )
  }
  return (
    <span
      aria-hidden
      className="flex size-4 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
    >
      <Square className="size-2 fill-current" />
    </span>
  )
}

export function ParallelBranchNode({
  branch,
  isLast,
  onOpen
}: {
  branch: ParallelRunBranch
  isLast: boolean
  onOpen?: (branchId: string) => void
}): React.JSX.Element {
  const t = useTranslate()
  const isWorking = branch.state === 'working' || branch.state === 'needs-you'
  const [manualOpen, setManualOpen] = useState<boolean | null>(null)
  // Running branches auto-expand to stream live steps; settled branches auto-collapse to one summary line.
  const stepsExpanded = manualOpen ?? isWorking
  const hiddenSteps = Math.max(0, branch.totalSteps - branch.steps.length)
  const canToggleSteps = branch.steps.length > 0 || Boolean(branch.meta)

  return (
    <li data-parallel-run-branch={branch.id} data-state={branch.state} className="relative pl-5">
      {/* Vertical tree trunk extending through sibling branches; stops at the elbow on the last branch. */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute top-0 left-1.5 w-px bg-border',
          isLast ? 'h-3' : 'bottom-0'
        )}
      />
      {/* Curved horizontal elbow into this branch row. */}
      <span
        aria-hidden
        className="pointer-events-none absolute top-0 left-1.5 h-3 w-3 rounded-bl-md border-b border-l border-border"
      />

      <div className="min-w-0 pb-2.5 last:pb-0">
        <div className="group/branch flex items-center gap-2 rounded-md py-0.5 pr-0.5">
          {canToggleSteps ? (
            <button
              type="button"
              aria-expanded={stepsExpanded}
              onClick={() => setManualOpen(!stepsExpanded)}
              className="flex min-w-0 flex-1 items-center gap-2 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-chat-focus-ring"
            >
              <BranchStateGlyph state={branch.state} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-chat-foreground">
                {branch.title}
              </span>
            </button>
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <BranchStateGlyph state={branch.state} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-chat-foreground">
                {branch.title}
              </span>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1.5 text-xs text-chat-foreground-faint tabular-nums">
            {branch.startedAt !== null ? (
              <span>
                <ParallelElapsed
                  startedAt={branch.startedAt}
                  settledAt={branch.settledAt}
                  counting={branch.state === 'working'}
                />
              </span>
            ) : null}
            {onOpen ? (
              <button
                type="button"
                aria-label={t(
                  'components.native-chat.backgroundTasks.openAgent',
                  'Open {{value0}}',
                  {
                    value0: branch.title
                  }
                )}
                onClick={() => onOpen(branch.id)}
                className="flex size-5 items-center justify-center rounded text-chat-foreground-faint transition-colors hover:bg-accent hover:text-chat-foreground focus-visible:ring-2 focus-visible:ring-chat-focus-ring"
              >
                <ChevronRight aria-hidden className="size-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Expanded step trail (automatic while working, or manually expanded after settling). */}
        {stepsExpanded && branch.steps.length > 0 ? (
          <div className="mt-1 ml-2 border-l border-border/70 pl-3.5">
            {hiddenSteps > 0 ? (
              <p className="mb-1 text-xs text-chat-foreground-faint tabular-nums">
                {t(
                  'components.native-chat.subagents.parallel.earlierSteps',
                  '+{{count}} earlier steps',
                  {
                    count: hiddenSteps,
                    defaultValue_one: '+{{count}} earlier step'
                  }
                )}
              </p>
            ) : null}
            <ul className="flex flex-col gap-1">
              {branch.steps.map((step) => (
                <li
                  key={step.id}
                  data-parallel-run-step={step.state}
                  className={cn(
                    'flex min-w-0 items-center gap-1.5 text-xs',
                    step.state === 'failed'
                      ? 'text-destructive'
                      : step.state === 'running'
                        ? 'text-chat-foreground'
                        : 'text-chat-foreground-faint'
                  )}
                >
                  {step.state === 'failed' ? (
                    <AlertCircle aria-hidden className="size-3.5 shrink-0 text-destructive" />
                  ) : (
                    <NativeChatToolRunIcon
                      iconName={step.iconName}
                      className={
                        step.state === 'running'
                          ? 'text-agent-working-text'
                          : 'text-chat-foreground-faint'
                      }
                    />
                  )}
                  <span
                    className={cn(
                      'min-w-0 truncate',
                      step.state === 'running' && 'shimmer shimmer-duration-2000 shimmer-steps-24'
                    )}
                  >
                    {step.label}
                  </span>
                </li>
              ))}
            </ul>
            {branch.meta ? (
              <p className="mt-1 truncate text-xs text-chat-foreground-faint">{branch.meta}</p>
            ) : null}
          </div>
        ) : null}

        {/* Settled single-line summary shown right beneath the branch title once finished. */}
        {!isWorking && branch.summary ? (
          <div
            data-parallel-run-summary={branch.id}
            className={cn(
              'mt-1 ml-2 flex min-w-0 items-center gap-1.5 border-l border-border/60 pl-3.5 text-xs',
              branch.state === 'failed'
                ? 'text-destructive'
                : branch.state === 'completed'
                  ? 'text-status-success'
                  : 'text-chat-foreground-faint'
            )}
          >
            {branch.state === 'completed' ? (
              <Check aria-hidden className="size-3 shrink-0" />
            ) : branch.state === 'failed' ? (
              <AlertCircle aria-hidden className="size-3 shrink-0" />
            ) : null}
            <span className="min-w-0 truncate">{branch.summary}</span>
          </div>
        ) : null}
      </div>
    </li>
  )
}
