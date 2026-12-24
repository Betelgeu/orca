export type AntigravityUsageScope = 'orca' | 'all'
export type AntigravityUsageRange = '7d' | '30d' | '90d' | 'all'
export type AntigravityUsageBreakdownKind = 'model' | 'project'

export type AntigravityUsageScanState = {
  enabled: boolean
  isScanning: boolean
  lastScanStartedAt: number | null
  lastScanCompletedAt: number | null
  lastScanError: string | null
  hasAnyAntigravityData: boolean
}

type AntigravityUsageTokenTotals = {
  /** Total prompt tokens including cached input and cache write tokens. */
  inputTokens: number
  /** Cached input tokens (cache read + cache write), subset of `inputTokens`. */
  cachedInputTokens: number
  /** Cache write input tokens, subset of `cachedInputTokens`. */
  cacheWriteInputTokens: number
  outputTokens: number
  /** Thinking tokens, subset of `outputTokens`. */
  reasoningOutputTokens: number
  totalTokens: number
}

export type AntigravityUsageSummary = AntigravityUsageTokenTotals & {
  scope: AntigravityUsageScope
  range: AntigravityUsageRange
  rangeStartDay?: string | null
  sessions: number
  events: number
  estimatedCostUsd: number | null
  estimatedCacheSavingsUsd: number
  hasUnpricedModels: boolean
  topModel: string | null
  topProject: string | null
  hasAnyAntigravityData: boolean
}

export type AntigravityUsageDailyPoint = AntigravityUsageTokenTotals & {
  day: string
}

export type AntigravityUsageBreakdownRow = AntigravityUsageTokenTotals & {
  key: string
  label: string
  sessions: number
  events: number
  estimatedCostUsd: number | null
  hasUnpricedModels: boolean
}

export type AntigravityUsageSessionRow = AntigravityUsageTokenTotals & {
  sessionId: string
  lastActiveAt: string
  durationMinutes: number
  projectLabel: string
  model: string | null
  events: number
  estimatedCostUsd: number | null
}

export type AntigravityUsageSnapshot = {
  scanState: AntigravityUsageScanState
  summary: AntigravityUsageSummary
  daily: AntigravityUsageDailyPoint[]
  modelBreakdown: AntigravityUsageBreakdownRow[]
  projectBreakdown: AntigravityUsageBreakdownRow[]
  recentSessions: AntigravityUsageSessionRow[]
}
