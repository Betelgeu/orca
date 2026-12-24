import { useState } from 'react'
import { ChevronDown, ChevronRight, GitBranch, GitFork } from 'lucide-react'
import { cn } from '@/lib/class-names'
import { useTranslate } from '@/i18n/use-translate'
import { formatContextTokenCount } from '../../../../../../shared/native-chat/native-chat-context-usage-summary'
import { ParallelBranchNode, ParallelElapsed } from './ParallelBranchNode'
import { ParallelRunStatusPill, type ParallelRunPillTone } from './ParallelRunStatusPill'
import type { ParallelRunBranch, ParallelRunSummary } from './parallel-run-types'

function resolveStatusPill(
  summary: ParallelRunSummary,
  t: ReturnType<typeof useTranslate>
): { tone: ParallelRunPillTone; label: string } {
  if (summary.workingCount > 0) {
    return {
      tone: 'working',
      label: t('components.native-chat.subagents.state.workingCount', '{{count}} working', {
        count: summary.workingCount
      })
    }
  }
  if (summary.needsYouCount > 0) {
    return {
      tone: 'needs-you',
      label: t('components.native-chat.subagents.needsYou', 'Needs you')
    }
  }
  if (summary.failedCount > 0) {
    return {
      tone: 'failed',
      label: t('components.native-chat.subagents.state.failedCount', '{{count}} failed', {
        count: summary.failedCount
      })
    }
  }
  if (summary.stoppedCount === summary.total && summary.total > 0) {
    return {
      tone: 'stopped',
      label: t('components.native-chat.subagents.state.stopped', 'Stopped')
    }
  }
  return {
    tone: 'done',
    label: t('components.native-chat.subagents.state.completed', 'Done')
  }
}

/** Parallel multi-agent run visualization card: live tree branches, auto-collapsing settled summaries,
 *  and compact telemetry footer (time, tools, tokens). */
export function ParallelRunTreeCard({
  branches,
  summary,
  title,
  onOpenBranch,
  onStopAll,
  stopPending = false,
  className
}: {
  branches: readonly ParallelRunBranch[]
  summary: ParallelRunSummary
  title?: string
  onOpenBranch?: (branchId: string) => void
  onStopAll?: () => void
  stopPending?: boolean
  className?: string
}): React.JSX.Element {
  const t = useTranslate()
  const [collapsed, setCollapsed] = useState(false)
  const working = summary.workingCount > 0
  const pill = resolveStatusPill(summary, t)
  const showFooter =
    summary.clockStartedAt !== null ||
    summary.totalSteps > 0 ||
    summary.totalTokens !== null ||
    Boolean(onStopAll && working)

  return (
    <section
      data-parallel-run-card=""
      data-parallel-run-state={pill.tone}
      aria-label={title ?? t('components.native-chat.subagents.parallel.title', 'Parallel run')}
      className={cn(
        'w-full overflow-hidden rounded-xl border border-border bg-card/85 text-chat-foreground',
        className
      )}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((prev) => !prev)}
          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-chat-focus-ring"
        >
          <span
            aria-hidden
            className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-muted text-chat-foreground"
          >
            <GitFork className="size-3.5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-chat-foreground">
              {title ?? t('components.native-chat.subagents.parallel.title', 'Parallel run')}
            </span>
            <span className="block truncate text-xs text-chat-foreground-faint">
              {t(
                'components.native-chat.subagents.parallel.subtitle',
                '{{count}} agents in parallel',
                {
                  count: summary.total,
                  defaultValue_one: '{{count}} agent in parallel'
                }
              )}
            </span>
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <ParallelRunStatusPill tone={pill.tone} label={pill.label} />
          <button
            type="button"
            aria-label={
              collapsed
                ? t('components.native-chat.subagents.parallel.expand', 'Expand parallel run')
                : t('components.native-chat.subagents.parallel.collapse', 'Collapse parallel run')
            }
            onClick={() => setCollapsed((prev) => !prev)}
            className="flex size-6 items-center justify-center rounded-md text-chat-foreground-faint transition-colors hover:bg-accent hover:text-chat-foreground focus-visible:ring-2 focus-visible:ring-chat-focus-ring"
          >
            {collapsed ? (
              <ChevronRight aria-hidden className="size-3.5" />
            ) : (
              <ChevronDown aria-hidden className="size-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Tree body */}
      {!collapsed ? (
        <div className="border-t border-border/70 px-3.5 pt-2.5 pb-2">
          <div className="mb-1.5 flex items-center gap-1.5 text-xs text-chat-foreground-faint">
            <GitBranch aria-hidden className="size-3.5 shrink-0" />
            <span>
              {t(
                'components.native-chat.subagents.parallel.splitInto',
                'Split into {{count}} parallel tasks',
                {
                  count: summary.total,
                  defaultValue_one: 'Split into {{count}} task'
                }
              )}
            </span>
          </div>

          <ul className="m-0 list-none p-0">
            {branches.map((branch, index) => (
              <ParallelBranchNode
                key={branch.id}
                branch={branch}
                isLast={index === branches.length - 1}
                onOpen={onOpenBranch}
              />
            ))}
          </ul>
        </div>
      ) : null}

      {/* Compact telemetry footer */}
      {showFooter ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 bg-muted/30 px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-5 text-xs tabular-nums">
            {summary.clockStartedAt !== null ? (
              <div className="flex flex-col">
                <span className="text-2xs text-chat-foreground-faint">
                  {t('components.native-chat.subagents.parallel.metricTime', 'Time')}
                </span>
                <span className="font-medium text-chat-foreground">
                  <ParallelElapsed
                    startedAt={summary.clockStartedAt}
                    settledAt={summary.settledAt}
                    counting={working}
                  />
                </span>
              </div>
            ) : null}
            {summary.totalSteps > 0 ? (
              <div className="flex flex-col">
                <span className="text-2xs text-chat-foreground-faint">
                  {t('components.native-chat.subagents.parallel.metricTools', 'Tools')}
                </span>
                <span className="font-medium text-chat-foreground">{summary.totalSteps}</span>
              </div>
            ) : null}
            {summary.totalTokens !== null ? (
              <div className="flex flex-col">
                <span className="text-2xs text-chat-foreground-faint">
                  {t('components.native-chat.subagents.parallel.metricTokens', 'Tokens')}
                </span>
                <span className="font-medium text-chat-foreground">
                  {formatContextTokenCount(summary.totalTokens)}
                </span>
              </div>
            ) : null}
          </div>

          {onStopAll && working ? (
            <button
              type="button"
              disabled={stopPending}
              onClick={onStopAll}
              className="rounded-lg bg-foreground px-3 py-1 text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-chat-focus-ring"
            >
              {t('components.native-chat.subagents.parallel.stop', 'Stop')}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
