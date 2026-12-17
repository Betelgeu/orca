export type CursorUsageScope = 'orca' | 'all'
export type CursorUsageRange = '7d' | '30d' | '90d' | 'all'
export type CursorUsageBreakdownKind = 'model' | 'project'

/**
 * Exact: per-turn token counts recorded in Cursor bubble telemetry.
 * Context: Cursor IDE `contextTokensUsed` / `promptTokenBreakdown` snapshots.
 * Mixed: combination of exact and context token sessions.
 * None: sessions recorded with activity/turns only (no local token count).
 */
export type CursorUsageTokenSource = 'exact' | 'context' | 'mixed' | 'none'

export type CursorUsageScanState = {
  enabled: boolean
  isScanning: boolean
  lastScanStartedAt: number | null
  lastScanCompletedAt: number | null
  lastScanError: string | null
  hasAnyCursorData: boolean
}

type CursorUsageTokenTotals = {
  inputTokens: number
  cachedInputTokens: number
  outputTokens: number
  reasoningOutputTokens: number
  totalTokens: number
}

export type CursorUsageSummary = CursorUsageTokenTotals & {
  scope: CursorUsageScope
  range: CursorUsageRange
  rangeStartDay?: string | null
  sessions: number
  events: number
  estimatedCostUsd: number | null
  hasUnpricedModels: boolean
  tokenSource: CursorUsageTokenSource
  topModel: string | null
  topProject: string | null
  hasAnyCursorData: boolean
}

export type CursorUsageDailyPoint = CursorUsageTokenTotals & {
  day: string
}

export type CursorUsageBreakdownRow = CursorUsageTokenTotals & {
  key: string
  label: string
  sessions: number
  events: number
}

export type CursorUsageSessionRow = CursorUsageTokenTotals & {
  sessionId: string
  lastActiveAt: string
  durationMinutes: number
  projectLabel: string
  model: string | null
  events: number
}

export type CursorUsageSnapshot = {
  scanState: CursorUsageScanState
  summary: CursorUsageSummary
  daily: CursorUsageDailyPoint[]
  modelBreakdown: CursorUsageBreakdownRow[]
  projectBreakdown: CursorUsageBreakdownRow[]
  recentSessions: CursorUsageSessionRow[]
}
