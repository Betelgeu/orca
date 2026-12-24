import type {
  UsageDailyAggregate,
  UsageLocationBreakdown,
  UsageLocationModelBreakdown,
  UsageModelBreakdown,
  UsageSession
} from '../usage/rollups/usage-rollup-records'

export type AntigravityUsageMetric = {
  cacheWriteInputTokens: number
  estimatedCostUsd: number | null
  estimatedCacheSavingsUsd: number
  hasUnpricedModels: boolean
}

export type AntigravityUsageLocationBreakdown = UsageLocationBreakdown<AntigravityUsageMetric>
export type AntigravityUsageModelBreakdown = UsageModelBreakdown<AntigravityUsageMetric>
export type AntigravityUsageLocationModelBreakdown =
  UsageLocationModelBreakdown<AntigravityUsageMetric>
export type AntigravityUsageSession = UsageSession<AntigravityUsageMetric>
export type AntigravityUsageDailyAggregate = UsageDailyAggregate<AntigravityUsageMetric>

export type AntigravityUsageProcessedDatabase = {
  path: string
  mtimeMs: number
  size: number
  walStamp: string
  resolvedCwd: string | null
}

export type AntigravityUsagePersistedDatabase = AntigravityUsageProcessedDatabase & {
  sessions: AntigravityUsageSession[]
  dailyAggregates: AntigravityUsageDailyAggregate[]
  /** Request IDs owned by this database to avoid double-counting across data dirs. */
  ownedRequestIds: string[]
  hasDeferredClaims: boolean
}

export type AntigravityUsagePersistedState = {
  schemaVersion: number
  worktreeFingerprint: string | null
  processedDatabases: AntigravityUsagePersistedDatabase[]
  sessions: AntigravityUsageSession[]
  dailyAggregates: AntigravityUsageDailyAggregate[]
  scanState: {
    enabled: boolean
    lastScanStartedAt: number | null
    lastScanCompletedAt: number | null
    lastScanError: string | null
  }
}

export type AntigravityUsageAttributedEvent = {
  sessionId: string
  timestamp: string
  day: string
  model: string | null
  projectKey: string
  projectLabel: string
  repoId: string | null
  worktreeId: string | null
  inputTokens: number
  cachedInputTokens: number
  cacheWriteInputTokens: number
  outputTokens: number
  reasoningOutputTokens: number
  totalTokens: number
  estimatedCostUsd: number | null
  estimatedCacheSavingsUsd: number
  hasUnpricedModels: boolean
}
