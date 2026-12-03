import { useMemo } from 'react'
import { buildContextBreakdownSnapshot } from '../../../../shared/antigravity-powertools/agy-context-breakdown'
import type { NativeChatContextUsageSummary } from '../../../../shared/native-chat/native-chat-context-usage-summary'
import { AgyContextBreakdownPopover } from './AgyContextBreakdownPopover'
import { AgyDualRingQuota } from './AgyDualRingQuota'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import {
  useAgyDualRingQuota,
  useAgyPowertoolsConfig,
  useAgySessionTelemetry
} from './use-agy-powertools-config'

export function AgyComposerTelemetryCluster({
  agent,
  conversationId,
  fallbackContextUsage
}: {
  agent?: string
  conversationId?: string | null
  fallbackContextUsage?: NativeChatContextUsageSummary | null
}): React.JSX.Element | null {
  const { config } = useAgyPowertoolsConfig()
  const isAntigravity = agent === 'antigravity'
  const showCluster =
    isAntigravity &&
    config.enabled &&
    (config.composerContextBreakdown ||
      config.composerThroughputSparkline ||
      config.composerDualRingQuota)

  const { quota, refresh } = useAgyDualRingQuota()
  const telemetry = useAgySessionTelemetry({
    conversationId,
    enabled: showCluster
  })

  const contextSnapshot = useMemo(() => {
    if (telemetry?.context) {
      return telemetry.context
    }
    if (!fallbackContextUsage) {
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

  if (!showCluster) {
    return null
  }

  return (
    <div
      data-testid="agy-composer-telemetry-cluster"
      className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/30 px-1 py-0.5"
    >
      {config.composerContextBreakdown && contextSnapshot ? (
        <AgyContextBreakdownPopover snapshot={contextSnapshot} />
      ) : null}
      {config.composerThroughputSparkline && telemetry?.throughput ? (
        <AgyThroughputSparkline summary={telemetry.throughput} />
      ) : null}
      {config.composerDualRingQuota ? <AgyDualRingQuota quota={quota} onRefresh={refresh} /> : null}
    </div>
  )
}
