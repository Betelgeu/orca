import type {
  UsageDailyAggregate,
  UsageLocationBreakdown,
  UsageLocationModelBreakdown,
  UsageModelBreakdown,
  UsageSession
} from '../usage/rollups/usage-rollup-records'

export type CursorUsageMetric = {
  /** Number of user/assistant turn events represented by aggregated sessions. */
  turnCount: number
  exactTokenEvents: number
  contextTokenEvents: number
}

export type CursorUsageLocationBreakdown = UsageLocationBreakdown<CursorUsageMetric>
export type CursorUsageModelBreakdown = UsageModelBreakdown<CursorUsageMetric>
export type CursorUsageLocationModelBreakdown = UsageLocationModelBreakdown<CursorUsageMetric>
export type CursorUsageSession = UsageSession<CursorUsageMetric>
export type CursorUsageDailyAggregate = UsageDailyAggregate<CursorUsageMetric>

export type CursorUsageSourceKind = 'state-db' | 'acp-session' | 'transcript'

export type CursorUsageProcessedSource = {
  path: string
  kind: CursorUsageSourceKind
  mtimeMs: number
  size: number
  walStamp: string
}

export type CursorUsagePersistedSource = CursorUsageProcessedSource & {
  sessions: CursorUsageSession[]
  dailyAggregates: CursorUsageDailyAggregate[]
  /** Session IDs claimed by this source so overlapping logs never double-count. */
  ownedSessionIds: string[]
  hasDeferredClaims: boolean
}

export type CursorUsagePersistedState = {
  schemaVersion: number
  worktreeFingerprint: string | null
  processedSources: CursorUsagePersistedSource[]
  sessions: CursorUsageSession[]
  dailyAggregates: CursorUsageDailyAggregate[]
  scanState: {
    enabled: boolean
    lastScanStartedAt: number | null
    lastScanCompletedAt: number | null
    lastScanError: string | null
  }
}

export type CursorUsageAttributedEvent = {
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
  outputTokens: number
  reasoningOutputTokens: number
  totalTokens: number
  turnCount: number
  exactTokenEvents: number
  contextTokenEvents: number
}
