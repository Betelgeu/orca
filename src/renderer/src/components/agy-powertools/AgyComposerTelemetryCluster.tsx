import { useMemo } from 'react'
import { buildContextBreakdownSnapshot } from '../../../../shared/antigravity-powertools/agy-context-breakdown'
import type { NativeChatContextUsageSummary } from '../../../../shared/native-chat/native-chat-context-usage-summary'
import { AgyContextBreakdownPopover } from './AgyContextBreakdownPopover'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import { AgyDualRingQuota } from './AgyDualRingQuota'
import { NativeChatContextUsageRing } from '../native-chat/usage/NativeChatContextUsageRing'
import {
  useAgyDualRingQuota,
  useAgyPowertoolsConfig,
  useAgySessionTelemetry
} from './use-agy-powertools-config'
import { useLocalAgyConversationId } from './use-local-agy-conversation-id'

export function AgyComposerTelemetryCluster({
  agent,
  scopeKey,
  fallbackContextUsage
}: {
  agent?: string
  scopeKey?: string
  fallbackContextUsage?: NativeChatContextUsageSummary | null
}): React.JSX.Element | null {
  const { config } = useAgyPowertoolsConfig()
  const conversationId = useLocalAgyConversationId(scopeKey)
  const { quota, refresh } = useAgyDualRingQuota()
  const isAntigravity = agent === 'antigravity'
  const showCluster =
    isAntigravity &&
    config.enabled &&
    (config.composerContextBreakdown || config.composerThroughputSparkline)

  const telemetry = useAgySessionTelemetry({
    conversationId,
    enabled: showCluster && Boolean(conversationId)
  })

  const contextSnapshot = useMemo(() => {
    if (telemetry?.context) {
      return telemetry.context
    }
    if (!fallbackContextUsage || fallbackContextUsage.usedTokens === null) {
      return null
    }
    return buildContextBreakdownSnapshot({
      usedTokens: fallbackContextUsage.usedTokens,
      maxTokens: fallbackContextUsage.windowTokens,
      rawCategories: fallbackContextUsage.rows
        .filter((r) => !r.deferred && r.tokens > 0)
        .map((r) => ({ label: r.name, tokens: r.tokens })),
      source: fallbackContextUsage.estimated ? 'estimate' : 'provider-usage'
    })
  }, [fallbackContextUsage, telemetry?.context])

  const showContext = showCluster && config.composerContextBreakdown && Boolean(contextSnapshot)
  const showThroughput = config.composerThroughputSparkline && Boolean(telemetry?.throughput)
  const showQuota =
    isAntigravity && config.enabled && config.composerDualRingQuota && Boolean(conversationId)

  if (!showContext && !showThroughput && !showQuota) {
    return fallbackContextUsage ? <NativeChatContextUsageRing usage={fallbackContextUsage} /> : null
  }

  return (
    <div
      data-testid="agy-composer-telemetry-cluster"
      className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/30 px-1 py-0.5"
    >
      {showContext && contextSnapshot ? (
        <AgyContextBreakdownPopover snapshot={contextSnapshot} />
      ) : fallbackContextUsage ? (
        <NativeChatContextUsageRing usage={fallbackContextUsage} />
      ) : null}
      {showThroughput && telemetry?.throughput ? (
        <AgyThroughputSparkline summary={telemetry.throughput} />
      ) : null}
      {showQuota ? <AgyDualRingQuota quota={quota} onRefresh={refresh} compact /> : null}
    </div>
  )
}
