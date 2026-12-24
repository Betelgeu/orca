import type { NativeChatToolIconName } from '../../../../../../shared/native-chat/tools/native-chat-tool-icon'

export type ParallelRunBranchState =
  | 'working'
  | 'completed'
  | 'failed'
  | 'stopped'
  | 'needs-you'
  | 'queued'

export type ParallelRunStep = {
  id: string
  iconName: NativeChatToolIconName
  label: string
  state: 'running' | 'completed' | 'failed'
}

export type ParallelRunBranch = {
  id: string
  title: string
  state: ParallelRunBranchState
  startedAt: number | null
  settledAt: number | null
  /** Latest visible steps (tool calls or progress notes) capped for compact display. */
  steps: readonly ParallelRunStep[]
  /** Total steps recorded before capping so UI can indicate earlier hidden steps. */
  totalSteps: number
  /** Single-line summary shown automatically once a branch settles. */
  summary: string | null
  /** Subtle trailing metadata (role, model, tokens) shown when expanded. */
  meta: string | null
  tokens: number | null
}

export type ParallelRunSummary = {
  total: number
  workingCount: number
  completedCount: number
  failedCount: number
  needsYouCount: number
  stoppedCount: number
  totalSteps: number
  totalTokens: number | null
  clockStartedAt: number | null
  settledAt: number | null
}
