import { useMemo } from 'react'
import { buildContextBreakdownSnapshot } from '../../../../shared/antigravity-powertools/agy-context-breakdown'
import type { NativeChatContextUsageSummary } from '../../../../shared/native-chat/native-chat-context-usage-summary'
import { AgyContextBreakdownPopover } from './AgyContextBreakdownPopover'
import { AgyThroughputSparkline } from './AgyThroughputSparkline'
import { useAgyPowertoolsConfig, useAgySessionTelemetry } from './use-agy-powertools-config'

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
    (config.composerContextBreakdown || config.composerThroughputSparkline)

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

  const showContext = config.composerContextBreakdown && Boolean(contextSnapshot)
  const showThroughput = config.composerThroughputSparkline && Boolean(telemetry?.throughput)

  if (!showCluster || (!showContext && !showThroughput)) {
    return null
  }

  return (
    <div
      data-testid="agy-composer-telemetry-cluster"
      className="inline-flex items-center gap-0.5 rounded-md border border-border/60 bg-muted/30 px-1 py-0.5"
    >
      {showContext && contextSnapshot ? (
        <AgyContextBreakdownPopover snapshot={contextSnapshot} />
      ) : null}
      {showThroughput && telemetry?.throughput ? (
        <AgyThroughputSparkline summary={telemetry.throughput} />
      ) : null}
    </div>
  )
}
