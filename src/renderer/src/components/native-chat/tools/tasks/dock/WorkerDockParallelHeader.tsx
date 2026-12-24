import { GitFork } from 'lucide-react'
import { useTranslate } from '@/i18n/use-translate'
import {
  ParallelRunStatusPill,
  type ParallelRunPillTone
} from '../../../subagents/parallel-run/ParallelRunStatusPill'
import {
  workerDockClearNamesWorkers,
  workerDockStopAllScope,
  type WorkerDockIdentity
} from './worker-dock-groups'
import type { WorkerDockRowView } from './WorkerDockRow'
import { WorkerDockHeadActions } from './WorkerDockHeadActions'

export function WorkerDockHeader({
  items,
  agentRows,
  rows,
  parallel,
  isCommand,
  clearable,
  clearing,
  stopAll,
  onClearAll
}: {
  items: readonly WorkerDockIdentity[]
  agentRows: number
  rows: ReadonlyMap<string, WorkerDockRowView>
  parallel: boolean
  isCommand: (row: WorkerDockIdentity) => boolean
  clearable: number
  clearing: boolean
  stopAll?: { pending: boolean; onStop: () => void }
  onClearAll: () => void
}): React.JSX.Element | null {
  const actions =
    clearable >= 2 || stopAll ? (
      <WorkerDockHeadActions
        stopAll={stopAll}
        stopAllScope={workerDockStopAllScope(items, rows)}
        clearable={clearable}
        namesWorkers={workerDockClearNamesWorkers(items, isCommand)}
        clearing={clearing}
        onClearAll={onClearAll}
      />
    ) : null
  if (parallel) {
    return (
      <WorkerDockParallelHeader items={items} agentRows={agentRows} rows={rows} actions={actions} />
    )
  }
  return actions ? (
    <div className="@container/dock-header flex justify-end border-b border-border px-1.5 py-1">
      {actions}
    </div>
  ) : null
}

/** Compact parallel-run status header for the open Worker Dock card when 2+ workers/subagents run together. */
function WorkerDockParallelHeader({
  items,
  agentRows,
  rows,
  actions
}: {
  items: readonly WorkerDockIdentity[]
  agentRows: number
  rows: ReadonlyMap<string, WorkerDockRowView>
  actions: React.ReactNode
}): React.JSX.Element {
  const t = useTranslate()
  let working = 0
  let needsYou = 0
  let failed = 0
  for (let i = 0; i < agentRows && i < items.length; i += 1) {
    const id = items[i].id
    const state = rows.get(id)?.state ?? items[i].state
    if (
      state === 'running' ||
      state === 'starting' ||
      state === 'waiting' ||
      state === 'stopping'
    ) {
      working += 1
    } else if (state === 'needs-you') {
      needsYou += 1
    } else if (state === 'failed' || state === 'unexpected') {
      failed += 1
    }
  }

  let tone: ParallelRunPillTone = 'done'
  let label = t('components.native-chat.subagents.state.completed', 'Done')
  if (needsYou > 0) {
    tone = 'needs-you'
    label = t('components.native-chat.subagents.needsYou', 'Needs you')
  } else if (working > 0) {
    tone = 'working'
    label = t('components.native-chat.subagents.state.workingCount', '{{count}} working', {
      count: working
    })
  } else if (failed > 0) {
    tone = 'failed'
    label = t('components.native-chat.subagents.state.failedCount', '{{count}} failed', {
      count: failed
    })
  }

  return (
    <div
      data-worker-dock-parallel-header=""
      className="@container/dock-header flex items-center justify-between gap-2 border-b border-border px-2.5 py-1.5"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden
          className="flex size-5 shrink-0 items-center justify-center rounded-md border border-border bg-muted text-foreground"
        >
          <GitFork className="size-3" />
        </span>
        <span className="truncate text-xs font-medium text-foreground">
          {t('components.native-chat.subagents.parallel.title', 'Parallel run')}
        </span>
        <ParallelRunStatusPill tone={tone} label={label} />
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
    </div>
  )
}
