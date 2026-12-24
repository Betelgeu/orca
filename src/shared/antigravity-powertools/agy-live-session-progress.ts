import type {
  NativeChatBlock,
  NativeChatMessage,
  NativeChatSubagentEntry,
  NativeChatToolCallBlock
} from '../native-chat/native-chat-types'
import type { StructuredAgentSubagentRoster } from '../agent-session/view/structured-agent-session-subagent-roster'
import { describeLatestToolCall } from '../native-chat/tools/native-chat-tool-activity'
import type {
  AgyAgentLivePhase,
  AgySessionTelemetrySnapshot,
  AgyStepItem,
  AgyStepStatus,
  AgySubagentEntry,
  AgySubagentSummary
} from './agy-powertools-types'
import { parseAgyUpdateStepsToolCalls, type RawUpdateStepsCall } from './agy-step-matrix'

const STEP_TOOL_NAME_RE = /(?:^|[:.])(?:update_steps|todo_write|todowrite)$/i
const MAX_SYNTHETIC_TOOL_STEPS = 12

export type LiveAgyTaskProgress = {
  visible: boolean
  phase: AgyAgentLivePhase
  phaseDetail: string
  steps: AgyStepItem[]
  stepsSource: 'live-update-steps' | 'live-tools' | 'native-db' | 'none'
  subagents: AgySubagentSummary
}

const isStepChecklistTool = (name: string): boolean => STEP_TOOL_NAME_RE.test(name.trim())

function extractChecklistCalls(messages: readonly NativeChatMessage[]): RawUpdateStepsCall[] {
  const calls: RawUpdateStepsCall[] = []
  for (const msg of messages) {
    for (const block of msg.blocks) {
      if (block.type === 'tool-call' && isStepChecklistTool(block.name)) {
        calls.push({ name: 'update_steps', args: block.input })
      }
    }
  }
  return calls
}

function currentTurnMessages(messages: readonly NativeChatMessage[]): readonly NativeChatMessage[] {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === 'user') {
      return messages.slice(i + 1)
    }
  }
  return messages
}

function resolveToolCallStatus(
  call: NativeChatToolCallBlock,
  matchedResult: { isError?: boolean } | null,
  isWorking: boolean
): AgyStepStatus {
  if (call.endedAs === 'interrupted' || matchedResult?.isError) {
    return 'failed'
  }
  if (matchedResult !== null || call.state === 'completed') {
    return 'complete'
  }
  if (call.state === 'running') {
    return 'running'
  }
  return isWorking ? 'running' : 'complete'
}

function formatToolStepTitle(call: NativeChatToolCallBlock): string {
  const { label, command } = describeLatestToolCall(call)
  const summary = (command ?? label).replace(/\s+/g, ' ').trim()
  return summary.length <= 72 ? summary : `${summary.slice(0, 69).trimEnd()}…`
}

function extractCurrentTurnToolActivity(
  turnMessages: readonly NativeChatMessage[],
  isWorking: boolean
): { toolSteps: AgyStepItem[]; runningToolTitle: string | null; hasFailedTool: boolean } {
  const resultsByCallId = new Map<string, { isError?: boolean }>()
  let positionalResultCount = 0
  let totalToolCalls = 0
  for (const msg of turnMessages) {
    for (const block of msg.blocks) {
      if (block.type === 'tool-result') {
        if (block.callId) {
          resultsByCallId.set(block.callId, { isError: block.isError })
        } else {
          positionalResultCount += 1
        }
      } else if (block.type === 'tool-call' && !isStepChecklistTool(block.name)) {
        totalToolCalls += 1
      }
    }
  }
  const toolSteps: AgyStepItem[] = []
  let runningToolTitle: string | null = null
  let hasFailedTool = false
  let nonChecklistIdx = 0
  for (const msg of turnMessages) {
    for (const block of msg.blocks) {
      if (block.type !== 'tool-call' || isStepChecklistTool(block.name)) {
        continue
      }
      const matched = block.callId
        ? (resultsByCallId.get(block.callId) ?? null)
        : nonChecklistIdx < positionalResultCount
          ? { isError: false }
          : null
      nonChecklistIdx += 1
      const status = resolveToolCallStatus(block, matched, isWorking)
      const title = formatToolStepTitle(block)
      if (status === 'running') {
        runningToolTitle = title
      }
      if (status === 'failed') {
        hasFailedTool = true
      }
      toolSteps.push({ title, status })
    }
  }
  const bounded =
    totalToolCalls > MAX_SYNTHETIC_TOOL_STEPS
      ? toolSteps.slice(toolSteps.length - MAX_SYNTHETIC_TOOL_STEPS)
      : toolSteps
  return { toolSteps: bounded, runningToolTitle, hasFailedTool }
}

function extractLiveSubagents(
  messages: readonly NativeChatMessage[],
  subagentRoster?: StructuredAgentSubagentRoster | null,
  fallback?: AgySubagentSummary | null
): AgySubagentSummary {
  const byId = new Map<string, AgySubagentEntry>()
  for (const entry of fallback?.entries ?? []) {
    byId.set(entry.conversationId, entry)
  }
  const upsert = (child: NativeChatSubagentEntry): void => {
    const status: AgySubagentEntry['status'] =
      child.state === 'working' ? 'running' : child.state === 'failed' ? 'error' : 'complete'
    const prev = byId.get(child.id)
    byId.set(child.id, {
      conversationId: child.id,
      label: child.label || child.agentType || child.id,
      role: child.agentType || 'subagent',
      modelName: child.model || '',
      status,
      requestCount: prev?.requestCount ?? 0,
      totalTokens: child.tokens ?? prev?.totalTokens ?? 0,
      costUsd: prev?.costUsd ?? null
    })
  }
  const upsertBlock = (block: NativeChatBlock): void => {
    if (block.type === 'subagent-group') {
      for (const child of block.agents) {
        upsert(child)
      }
    } else if (block.type === 'subagent') {
      upsert(block)
    }
  }
  for (const msg of messages) {
    for (const block of msg.blocks) {
      upsertBlock(block)
    }
  }
  if (subagentRoster) {
    for (const item of subagentRoster.values()) {
      upsert(item.entry)
    }
  }
  const entries = [...byId.values()]
  const activeCount = entries.filter((e) => e.status === 'running').length
  const totalCostValues = entries
    .map((e) => e.costUsd)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v))
  return {
    activeCount,
    completedCount: entries.length - activeCount,
    totalCount: entries.length,
    totalTokens: entries.reduce((sum, e) => sum + e.totalTokens, 0),
    totalRequests: entries.reduce((sum, e) => sum + e.requestCount, 0),
    totalCostUsd:
      totalCostValues.length > 0
        ? Number(totalCostValues.reduce((sum, v) => sum + v, 0).toFixed(4))
        : (fallback?.totalCostUsd ?? null),
    entries
  }
}

function latestStreamingTextPreview(turnMessages: readonly NativeChatMessage[]): {
  isStreamingAssistant: boolean
  isReasoning: boolean
  reasoningHeading: string | null
} {
  for (let i = turnMessages.length - 1; i >= 0; i -= 1) {
    const msg = turnMessages[i]
    if (
      msg.role === 'assistant' &&
      msg.blocks.some((b) => b.type === 'text' && b.text.trim().length > 0)
    ) {
      return { isStreamingAssistant: true, isReasoning: false, reasoningHeading: null }
    }
    if (msg.role === 'reasoning') {
      const firstText = msg.blocks.find((b) => b.type === 'text' && b.text.trim().length > 0)
      const heading =
        firstText && firstText.type === 'text'
          ? (firstText.text
              .split(/\r?\n/)
              .map((line) => line.replace(/^[*#\s]+|[*#\s]+$/g, '').trim())
              .find((line) => line.length > 0) ?? null)
          : null
      return {
        isStreamingAssistant: false,
        isReasoning: true,
        reasoningHeading: heading ? heading.slice(0, 68) : null
      }
    }
  }
  return { isStreamingAssistant: false, isReasoning: false, reasoningHeading: null }
}

/** Combine real-time structured chat messages with native DB telemetry so the Task HUD never freezes at 0%. */
export function deriveLiveAgyTaskProgress(params: {
  messages?: readonly NativeChatMessage[] | null
  isWorking?: boolean
  turnActivity?: string | null
  subagentRoster?: StructuredAgentSubagentRoster | null
  telemetry?: AgySessionTelemetrySnapshot | null
}): LiveAgyTaskProgress {
  const messages = params.messages ?? []
  const isWorking = params.isWorking === true
  const turnActivity = params.turnActivity?.trim() || ''
  const turnMessages = currentTurnMessages(messages)
  const liveChecklist = parseAgyUpdateStepsToolCalls(extractChecklistCalls(messages))
  const { toolSteps, runningToolTitle, hasFailedTool } = extractCurrentTurnToolActivity(
    turnMessages,
    isWorking
  )
  const dbSteps = params.telemetry?.steps ?? []
  let steps: AgyStepItem[] = []
  let stepsSource: LiveAgyTaskProgress['stepsSource'] = 'none'
  if (liveChecklist.length > 0) {
    steps = liveChecklist
    stepsSource = 'live-update-steps'
  } else if (dbSteps.length > 0) {
    steps = dbSteps
    stepsSource = 'native-db'
  } else if (toolSteps.length > 0) {
    steps = toolSteps
    stepsSource = 'live-tools'
  }
  const subagents = extractLiveSubagents(
    messages,
    params.subagentRoster,
    params.telemetry?.subagents
  )
  const activeStep = steps.find((s) => s.status === 'running')
  const hasFailedStep = hasFailedTool || steps.some((s) => s.status === 'failed')
  const { isStreamingAssistant, isReasoning, reasoningHeading } =
    latestStreamingTextPreview(turnMessages)

  let phase: AgyAgentLivePhase = 'idle'
  let phaseDetail = params.telemetry?.phaseDetail || ''
  if (runningToolTitle) {
    phase = 'tool'
    phaseDetail = runningToolTitle
  } else if (isWorking && isStreamingAssistant) {
    phase = 'streaming'
    phaseDetail = activeStep?.title || turnActivity || ''
  } else if (isWorking && activeStep) {
    phase = 'tool'
    phaseDetail = activeStep.title
  } else if (isWorking && turnActivity) {
    phase = 'tool'
    phaseDetail = turnActivity
  } else if (isWorking && isReasoning) {
    phase = 'thinking'
    phaseDetail = reasoningHeading || ''
  } else if (isWorking) {
    phase =
      params.telemetry?.phase && params.telemetry.phase !== 'idle'
        ? params.telemetry.phase
        : 'thinking'
  } else if (hasFailedStep) {
    phase = 'error'
    phaseDetail = steps.find((s) => s.status === 'failed')?.title || ''
  } else if (activeStep) {
    phase = 'tool'
    phaseDetail = activeStep.title
  }

  return {
    visible: isWorking || steps.length > 0 || subagents.activeCount > 0,
    phase,
    phaseDetail,
    steps,
    stepsSource,
    subagents
  }
}
