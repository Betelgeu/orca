import { useMemo } from 'react'
import { deriveLiveAgyTaskProgress } from '../../../../shared/antigravity-powertools/agy-live-session-progress'
import type { StructuredAgentSubagentRoster } from '../../../../shared/agent-session/view/structured-agent-session-subagent-roster'
import type { NativeChatMessage } from '../../../../shared/native-chat/native-chat-types'
import { AgyBotLiveHud } from './AgyBotLiveHud'
import { useAgyPowertoolsConfig, useAgySessionTelemetry } from './use-agy-powertools-config'
import { useLocalAgyConversationId } from './use-local-agy-conversation-id'

export function AgyBotLiveHudHost({
  conversationId,
  scopeKey,
  messages,
  turnActivity,
  subagentRoster,
  isWorking = false,
  mode = 'floating',
  className
}: {
  conversationId?: string | null
  scopeKey?: string
  messages?: readonly NativeChatMessage[] | null
  turnActivity?: string | null
  subagentRoster?: StructuredAgentSubagentRoster | null
  isWorking?: boolean
  mode?: 'floating' | 'card'
  className?: string
}): React.JSX.Element | null {
  const { config, updateConfig } = useAgyPowertoolsConfig()
  const enabled = config.enabled && config.botHudEnabled
  const nativeConversationId = useLocalAgyConversationId(scopeKey) ?? conversationId
  const telemetry = useAgySessionTelemetry({
    conversationId: nativeConversationId,
    enabled: enabled && Boolean(nativeConversationId),
    pollIntervalMs: isWorking ? 2_500 : 10_000
  })

  const progress = useMemo(
    () =>
      deriveLiveAgyTaskProgress({
        messages,
        isWorking,
        turnActivity,
        subagentRoster,
        telemetry
      }),
    [isWorking, messages, subagentRoster, telemetry, turnActivity]
  )

  if (!enabled || !progress.visible) {
    return null
  }

  return (
    <AgyBotLiveHud
      mode={mode}
      phase={progress.phase}
      phaseDetail={progress.phaseDetail}
      steps={progress.steps}
      subagents={progress.subagents}
      showParticleSphere={config.botHudParticleSphere}
      pinnedNarrow={config.botHudPinnedNarrow}
      onTogglePinNarrow={
        mode === 'card'
          ? () => updateConfig({ botHudPinnedNarrow: !config.botHudPinnedNarrow })
          : undefined
      }
      className={className}
    />
  )
}
