import { NativeChatThreadGoalBanner } from '../../session/goals/NativeChatThreadGoalBanner'
import type { StructuredAgentSessionThreadGoal } from '../../session/goals/use-structured-agent-session-thread-goal'
import type { NativeChatImageRuntimeContext } from '../../media/images/native-chat-image-runtime-context'
import { NativeChatTextAttachments } from '../../media/text/NativeChatTextAttachments'
import type { NativeChatStructuredComposerTransport } from '../../composer/submit/native-chat-structured-composer-transport'
import { NativeChatMcpTray } from '../../mcp/NativeChatMcpTray'
import { NativeChatComposerTrayStack } from '../../composer/tray/NativeChatComposerTrayStack'
import { NativeChatQueuedMessageList } from '../../queue/NativeChatQueuedMessageList'
import { AgyBotLiveHudHost } from '@/components/agy-powertools/AgyBotLiveHudHost'
import { useLocalAgyConversationId } from '@/components/agy-powertools/use-local-agy-conversation-id'
import type { NativeChatTurnActivity } from '../../../../../../shared/native-chat/transcript/turns/native-chat-turn-activity'
import type { StructuredAgentSubagentRoster } from '../../../../../../shared/agent-session/view/structured-agent-session-subagent-roster'
import type { NativeChatSession } from '../../../../../../shared/native-chat/native-chat-types'
import type { RuntimeClientTarget } from '../../../../../../shared/remote-runtime/host-catalog/runtime-client-target'
import type { NativeChatStructuredViewProps } from '../../native-chat-view-types'

type QueuedMessagesProps = Parameters<typeof NativeChatQueuedMessageList>[0]

/** The structured chat's unified composer tray stack: Tasks slot, Goal, MCP, and Queue. */
export function NativeChatStructuredComposerTrayStack(props: {
  hideTabStrips: boolean
  runtimeContext: NativeChatImageRuntimeContext
  controller: Pick<
    Parameters<typeof NativeChatStructuredComposerTabStrips>[0],
    'threadGoal' | 'isWorking' | 'turnId' | 'workingStartedAt'
  >
  pane: Pick<Parameters<typeof NativeChatStructuredComposerTabStrips>[0], 'isVisible' | 'target'>
  transport: NativeChatStructuredComposerTransport
  focusComposer: () => void
  queue: QueuedMessagesProps
}): React.JSX.Element {
  return (
    <NativeChatComposerTrayStack>
      {props.hideTabStrips ? null : (
        <NativeChatStructuredComposerTabStrips
          runtimeContext={props.runtimeContext}
          threadGoal={props.controller.threadGoal}
          transport={props.transport}
          isWorking={props.controller.isWorking}
          isVisible={props.pane.isVisible}
          turnId={props.controller.turnId}
          workingStartedAt={props.controller.workingStartedAt}
          target={props.pane.target}
          focusComposer={props.focusComposer}
        />
      )}
      <NativeChatQueuedMessageList {...props.queue} />
    </NativeChatComposerTrayStack>
  )
}

export function NativeChatAgyFloatingTaskHud({
  activeProps,
  paneKey,
  session,
  controller
}: {
  activeProps: Pick<NativeChatStructuredViewProps, 'agent' | 'target'>
  paneKey: string
  session: Pick<NativeChatSession, 'messages'>
  controller: {
    isWorking: boolean
    turnActivity: NativeChatTurnActivity | null
    subagentRoster: StructuredAgentSubagentRoster
  }
}): React.JSX.Element | null {
  const { agent, target } = activeProps
  const nativeConversationId = useLocalAgyConversationId(
    agent === 'antigravity' && target.kind === 'local' ? paneKey : undefined
  )
  if (agent !== 'antigravity') {
    return null
  }
  return (
    <div className="pointer-events-none relative z-20 mx-auto h-0 w-full max-w-(--chat-content-max-width) overflow-visible px-4">
      <div className="pointer-events-auto absolute bottom-1.5 left-4">
        <AgyBotLiveHudHost
          mode="floating"
          conversationId={nativeConversationId}
          messages={session.messages}
          turnActivity={controller.turnActivity?.text}
          subagentRoster={controller.subagentRoster}
          isWorking={controller.isWorking}
        />
      </div>
    </div>
  )
}

/** The strips on the composer's top edge: the thread goal, then `/mcp`'s tray. */
export function NativeChatStructuredComposerTabStrips(props: {
  target: RuntimeClientTarget
  focusComposer: () => void
  runtimeContext: NativeChatImageRuntimeContext
  threadGoal: StructuredAgentSessionThreadGoal | null | undefined
  transport: NativeChatStructuredComposerTransport
  isWorking: boolean
  isVisible: boolean
  turnId: string | null
  workingStartedAt: number | null | undefined
}): React.JSX.Element {
  const mcpPanel = props.transport.mcpPanel
  return (
    <>
      <NativeChatStructuredGoalStrip {...props} sessionId={props.transport.sessionId} />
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
