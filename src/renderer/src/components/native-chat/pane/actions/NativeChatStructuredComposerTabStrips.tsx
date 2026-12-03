import { NativeChatThreadGoalBanner } from '../../session/goals/NativeChatThreadGoalBanner'
import type { StructuredAgentSessionThreadGoal } from '../../session/goals/use-structured-agent-session-thread-goal'
import type { NativeChatImageRuntimeContext } from '../../media/images/native-chat-image-runtime-context'
import { NativeChatTextAttachments } from '../../media/text/NativeChatTextAttachments'
import type { NativeChatStructuredComposerTransport } from '../../composer/submit/native-chat-structured-composer-transport'
import { NativeChatMcpTray } from '../../mcp/NativeChatMcpTray'
import { AgyBotLiveHudHost } from '@/components/agy-powertools/AgyBotLiveHudHost'
import type { NativeChatTurnActivity } from '../../../../../../shared/native-chat/transcript/turns/native-chat-turn-activity'
import type { StructuredAgentSubagentRoster } from '../../../../../../shared/agent-session/view/structured-agent-session-subagent-roster'
import type { NativeChatMessage } from '../../../../../../shared/native-chat/native-chat-types'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'

type TabStripsControllerSlice = {
  threadGoal: StructuredAgentSessionThreadGoal | null | undefined
  isWorking: boolean
  turnId: string | null
  workingStartedAt: number | null | undefined
  turnActivity: NativeChatTurnActivity | null
  subagentRoster: StructuredAgentSubagentRoster
}

/** The strips on the composer's top edge: the floating AGY task badge, the thread goal, then `/mcp`'s tray. */
export function NativeChatStructuredComposerTabStrips(props: {
  agent?: string
  messages?: readonly NativeChatMessage[]
  controller: TabStripsControllerSlice
  target: RuntimeClientTarget
  focusComposer: () => void
  runtimeContext: NativeChatImageRuntimeContext
  transport: NativeChatStructuredComposerTransport
  isVisible: boolean
}): React.JSX.Element {
  const mcpPanel = props.transport.mcpPanel
  const { controller } = props
  return (
    <>
      {props.agent === 'antigravity' ? (
        <div className="pointer-events-none relative z-20 mx-auto h-0 w-full max-w-(--chat-content-max-width) overflow-visible px-4">
          <div className="pointer-events-auto absolute bottom-1.5 left-4">
            <AgyBotLiveHudHost
              mode="floating"
              conversationId={props.transport.sessionId}
              messages={props.messages}
              turnActivity={controller.turnActivity?.text}
              subagentRoster={controller.subagentRoster}
              isWorking={controller.isWorking}
            />
          </div>
        </div>
      ) : null}
      <NativeChatStructuredGoalStrip
        sessionId={props.transport.sessionId}
        runtimeContext={props.runtimeContext}
        threadGoal={controller.threadGoal}
        transport={props.transport}
        isWorking={controller.isWorking}
        isVisible={props.isVisible}
        turnId={controller.turnId}
        workingStartedAt={controller.workingStartedAt}
      />
      {mcpPanel?.isOpen && !props.transport.sessionPending ? (
        <NativeChatMcpTray
          sessionId={props.transport.sessionId}
          target={props.target}
          agent={mcpPanel.agent}
          agentLabel={mcpPanel.agentLabel}
          opens={mcpPanel.opens}
          onClose={() => {
            mcpPanel.close()
            props.focusComposer()
          }}
        />
      ) : null}
    </>
  )
}

function NativeChatStructuredGoalStrip(props: {
  sessionId: string
  runtimeContext: NativeChatImageRuntimeContext
  threadGoal: StructuredAgentSessionThreadGoal | null | undefined
  transport: NativeChatStructuredComposerTransport
  isWorking: boolean
  isVisible: boolean
  turnId: string | null
  workingStartedAt: number | null | undefined
}): React.JSX.Element | null {
  const { threadGoal, transport } = props
  if (!threadGoal?.goal) {
    return null
  }
  // A host held for its permission mode takes no turn, and resuming or clearing a goal starts one.
  const startsHeld = transport.sendBlockedReason !== undefined
  return (
    <NativeChatThreadGoalBanner
      key={props.sessionId}
      goal={threadGoal.goal}
      objectiveContent={
        <NativeChatTextAttachments
          content={threadGoal.goal.objective}
          structured
          runtimeContext={props.runtimeContext}
          renderText={(text) => text}
        />
      }
      pending={threadGoal.pending}
      hostChanges={threadGoal.hostChanges}
      agentResumes={threadGoal.agentResumes}
      sendUnavailable={transport.sendOut === true || props.isWorking}
      startsHeld={startsHeld}
      isVisible={props.isVisible}
      runningTurn={props.turnId === null ? null : { startedAt: props.workingStartedAt ?? null }}
      onChange={(change) => {
        const startsTurn =
          change.kind === 'set' ||
          (change.kind === 'status' && change.status === 'active') ||
          (change.kind === 'clear' && !threadGoal.hostChanges)
        if (startsHeld && startsTurn) {
          return
        }
        if (!threadGoal.hostChanges) {
          transport.onSubmitted?.()
        }
        void threadGoal.change(change)
      }}
    />
  )
}
