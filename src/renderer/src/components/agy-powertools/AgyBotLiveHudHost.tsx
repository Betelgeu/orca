import { AgyBotLiveHud } from './AgyBotLiveHud'
import {
  useAgyDualRingQuota,
  useAgyPowertoolsConfig,
  useAgySessionTelemetry
} from './use-agy-powertools-config'

const EMPTY_SUBAGENTS = {
  activeCount: 0,
  completedCount: 0,
  totalCount: 0,
  totalTokens: 0,
  totalRequests: 0,
  totalCostUsd: null,
  entries: []
}

export function AgyBotLiveHudHost({
  conversationId,
  isWorking = false,
  className
}: {
  conversationId?: string | null
  isWorking?: boolean
  className?: string
}): React.JSX.Element | null {
  const { config, updateConfig } = useAgyPowertoolsConfig()
  const { quota } = useAgyDualRingQuota()
  const enabled = config.enabled && config.botHudEnabled
  const telemetry = useAgySessionTelemetry({
    conversationId,
    enabled,
    pollIntervalMs: isWorking ? 3_000 : 10_000
  })

  if (!enabled) {
    return null
  }

  const steps = telemetry?.steps ?? []
  const subagents = telemetry?.subagents ?? EMPTY_SUBAGENTS
  const phase =
    telemetry?.phase && telemetry.phase !== 'idle'
      ? telemetry.phase
      : isWorking
        ? 'thinking'
        : 'idle'

  if (!isWorking && steps.length === 0 && subagents.totalCount === 0 && quota.status !== 'ok') {
    return null
  }

  return (
    <AgyBotLiveHud
      phase={phase}
      phaseDetail={telemetry?.phaseDetail}
      steps={steps}
      quota={quota}
      subagents={subagents}
      showParticleSphere={config.botHudParticleSphere}
      pinnedNarrow={config.botHudPinnedNarrow}
      onTogglePinNarrow={() => updateConfig({ botHudPinnedNarrow: !config.botHudPinnedNarrow })}
      className={className}
    />
  )
}
