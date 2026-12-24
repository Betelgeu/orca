import type { Translate } from '@/i18n/use-translate'
import { firstMarkdownPlainLine } from '../../../../../../shared/markdown/markdown-plain-line'
import { clipAtWord } from '../../../../../../shared/text/surrogate-safe-text-slice'
import { formatContextTokenCount } from '../../../../../../shared/native-chat/native-chat-context-usage-summary'
import {
  isToolCallBlock,
  isToolResultBlock,
  type NativeChatSubagentEntry,
  type NativeChatToolResultBlock
} from '../../../../../../shared/native-chat/native-chat-types'
import { nativeChatToolIconName } from '../../../../../../shared/native-chat/tools/native-chat-tool-icon'
import { nativeChatToolLineLabel } from '../../../../../../shared/native-chat/tools/native-chat-tool-line-label'
import type { NativeChatSubagentRow } from '../../../../../../shared/native-chat/transcript/native-chat-transcript-projection'
import {
  subagentEntryDetail,
  subagentEntryRunsOn,
  subagentRoleLabel
} from '../../../../../../shared/native-chat/transcript/subagents/native-chat-subagent-entry-detail'
import { normalizeSubagentState } from '../../../../../../shared/native-chat/transcript/subagents/native-chat-subagent-summary'
import { nativeChatToolRowVerb } from '../../tools/lines/native-chat-tool-line-label'
import { sayNativeChatSessionOptionTranslated as sayOption } from '../../session/options/controls/native-chat-session-option-labels-text'
import { sayNativeChatSubagentGroupWith } from '../native-chat-subagent-group-words-text'
import type {
  ParallelRunBranch,
  ParallelRunBranchState,
  ParallelRunStep,
  ParallelRunSummary
} from './parallel-run-types'

/** Keep live branches scannable without turning the transcript into dozens of screens. */
export const PARALLEL_RUN_MAX_VISIBLE_STEPS = 3
const MAX_SUMMARY_CHARS = 120

function toBranchState(entry: NativeChatSubagentEntry): ParallelRunBranchState {
  switch (normalizeSubagentState(entry.state)) {
    case 'working':
      return 'working'
    case 'completed':
      return 'completed'
    case 'failed':
      return 'failed'
    case 'stopped':
      return 'stopped'
    case 'idle':
    case 'unverifiable':
      return 'queued'
  }
}

/** Extract one clean plain-text line from Markdown output for the auto-collapsed branch summary. */
export function extractParallelSingleLineSummary(raw: string | null | undefined): string | null {
  if (!raw) {
    return null
  }
  const plain = firstMarkdownPlainLine(raw)
  if (!plain) {
    return null
  }
  return clipAtWord(plain, MAX_SUMMARY_CHARS)
}

function extractStepsFromRows(
  rows: readonly NativeChatSubagentRow[] | undefined,
  agentWorking: boolean,
  t: Translate
): ParallelRunStep[] {
  if (!rows || rows.length === 0) {
    return []
  }
  const resultsByCallId = new Map<string, NativeChatToolResultBlock>()
  for (const row of rows) {
    for (const block of row.message.blocks) {
      if (isToolResultBlock(block) && block.callId) {
        resultsByCallId.set(block.callId, block)
      }
    }
  }
  const steps: ParallelRunStep[] = []
  let index = 0
  for (const row of rows) {
    for (const block of row.message.blocks) {
      if (!isToolCallBlock(block)) {
        continue
      }
      const result = block.callId ? resultsByCallId.get(block.callId) : undefined
      const line = nativeChatToolLineLabel(block, result)
      const verb = line.verb ? nativeChatToolRowVerb(line.verb, t) : null
      const label = [verb, line.target].filter(Boolean).join(' ').trim() || block.name
      const failed = block.state === 'failed' || result?.isError === true
      const running = !failed && block.state === 'running' && agentWorking
      steps.push({
        id: block.callId ?? `${row.message.id}:${index}`,
        iconName: nativeChatToolIconName(block.name, block.mcpIdentity, block.input),
        label,
        state: failed ? 'failed' : running ? 'running' : 'completed'
      })
      index += 1
    }
  }
  return steps
}

function fallbackOperationStep(
  entry: NativeChatSubagentEntry,
  working: boolean
): ParallelRunStep | null {
  if (!working || !entry.operation) {
    return null
  }
  const detail = subagentEntryDetail(entry)
  if (!detail) {
    return null
  }
  return {
    id: `op:${entry.id}:${entry.operation.toolName}`,
    iconName: nativeChatToolIconName(entry.operation.toolName, undefined, entry.operation.input),
    label: detail,
    state: 'running'
  }
}

export function extractSubagentParallelRun(
  agents: readonly NativeChatSubagentEntry[],
  subagentRows: ReadonlyMap<string, readonly NativeChatSubagentRow[]> | undefined,
  t: Translate
): { branches: ParallelRunBranch[]; summary: ParallelRunSummary } {
  const say = sayNativeChatSubagentGroupWith(t)
  let workingCount = 0
  let completedCount = 0
  let failedCount = 0
  let stoppedCount = 0
  let totalSteps = 0
  let tokenSum = 0
  let hasTokens = false
  let earliestStart: number | null = null
  let latestSettled: number | null = null
  let hasUnsettled = false

  const branches: ParallelRunBranch[] = agents.map((agent) => {
    const state = toBranchState(agent)
    const working = state === 'working'
    if (working) {
      workingCount += 1
      hasUnsettled = true
    } else if (state === 'completed') {
      completedCount += 1
    } else if (state === 'failed') {
      failedCount += 1
    } else if (state === 'stopped') {
      stoppedCount += 1
    }

    if (typeof agent.startedAt === 'number') {
      earliestStart =
        earliestStart === null ? agent.startedAt : Math.min(earliestStart, agent.startedAt)
    }
    if (!working && typeof agent.settledAt === 'number') {
      latestSettled =
        latestSettled === null ? agent.settledAt : Math.max(latestSettled, agent.settledAt)
    } else if (!working && agent.settledAt === undefined) {
      hasUnsettled = true
    }

    if (typeof agent.tokens === 'number' && agent.tokens > 0) {
      tokenSum += agent.tokens
      hasTokens = true
    }

    const rowSteps = extractStepsFromRows(subagentRows?.get(agent.id), working, t)
    const allSteps =
      rowSteps.length > 0
        ? rowSteps
        : (() => {
            const opStep = fallbackOperationStep(agent, working)
            return opStep ? [opStep] : []
          })()
    totalSteps += allSteps.length
    const visibleSteps =
      allSteps.length > PARALLEL_RUN_MAX_VISIBLE_STEPS
        ? allSteps.slice(allSteps.length - PARALLEL_RUN_MAX_VISIBLE_STEPS)
        : allSteps

    const meta =
      [
        subagentRoleLabel(agent.agentType, t),
        subagentEntryRunsOn(agent, sayOption),
        typeof agent.tokens === 'number' && agent.tokens > 0
          ? say('tokens', { value0: formatContextTokenCount(agent.tokens) })
          : null
      ]
        .filter(Boolean)
        .join(' · ') || null

    return {
      id: agent.id,
      title: agent.label,
      state,
      startedAt: agent.startedAt ?? null,
      settledAt: agent.settledAt ?? null,
      steps: visibleSteps,
      totalSteps: allSteps.length,
      summary: working ? null : extractParallelSingleLineSummary(agent.lastMessage),
      meta,
      tokens: typeof agent.tokens === 'number' && agent.tokens > 0 ? agent.tokens : null
    }
  })

  return {
    branches,
    summary: {
      total: agents.length,
      workingCount,
      completedCount,
      failedCount,
      needsYouCount: 0,
      stoppedCount,
      totalSteps,
      totalTokens: hasTokens ? tokenSum : null,
      clockStartedAt: earliestStart,
      settledAt: workingCount === 0 && !hasUnsettled ? latestSettled : null
    }
  }
}
